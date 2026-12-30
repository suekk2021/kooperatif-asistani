-- Kişi bazlı günlük üretim takibi (30 Ara 2026, Canan Hanım isteği).
--
-- Kim, hangi gün, nerede (merkez/şube), hangi üründen ne kadar ve kaç saatte yaptı. Yalnız verim takibi içindir:
-- maaşı ETKİLEMEZ, stoğa ve muhasebeye YAZMAZ (stoğa giriş üretim partisinden olur; buradan da yazılsa iki kez sayılırdı).
-- Mevcut kayıtlar değişmez; yalnız yeni sütun/tablo/fonksiyon eklenir.

-- Kişinin asıl yeri. Desteğe gidince değişmez; o günün yeri günlük kayıtta tutulur.
alter table public.personeller add column yer text check (yer in ('merkez', 'sube'));
-- Yönetim Kurulu Başkanı, Merkez şef, Gıda mühendisi gibi; yalnız bilgi, yetki vermez.
alter table public.personeller add column unvan text;

-- Personel ekranını görmeyen ama kendi yerinin üretimini giren kişiler (ör. gıda mühendisi, şube sorumlusu).
create table public.uretim_sorumlulari (
  profil_id uuid primary key references public.profiller(id) on delete cascade,
  yer text not null check (yer in ('merkez', 'sube')),
  olusturan uuid references public.profiller(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create or replace function public.kisi_uretim_yetki(p_yer text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.maas_gorur()
      or (public.yazabilir() and exists (select 1 from public.uretim_sorumlulari where profil_id = auth.uid() and yer = p_yer));
$$;
revoke execute on function public.kisi_uretim_yetki(text) from public, anon;
grant execute on function public.kisi_uretim_yetki(text) to authenticated;

create table public.personel_uretim (
  id uuid primary key default gen_random_uuid(),
  personel_id uuid not null references public.personeller(id),
  tarih date not null,
  yer text not null check (yer in ('merkez', 'sube')),
  urun_karti_id uuid not null references public.stok_kartlari(id),
  birim text not null check (birim in ('kg', 'adet', 'tepsi')),
  miktar numeric(12, 3) not null check (miktar > 0),
  saat numeric(4, 2) check (saat > 0 and saat <= 24),
  olusturan uuid references public.profiller(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (personel_id, tarih, yer, urun_karti_id, birim)
);
create index personel_uretim_tarih_idx on public.personel_uretim (tarih, yer);
create trigger personel_uretim_kayit after insert or update or delete on public.personel_uretim
  for each row execute function public.maas_degisiklik_kaydet();

-- O gün o yerden istenen miktar (isteğe bağlı). Haftalık ve aylık hedef ayrıca tutulmaz, günlerin toplamıdır:
-- eksik personel, tatil gibi nedenle düşürülen gün toplamlara kendiliğinden yansır (kooperatifin kararı, 30 Ara 2026).
create table public.uretim_hedefleri (
  id uuid primary key default gen_random_uuid(),
  tarih date not null,
  yer text not null check (yer in ('merkez', 'sube')),
  urun_karti_id uuid not null references public.stok_kartlari(id),
  birim text not null check (birim in ('kg', 'adet', 'tepsi')),
  miktar numeric(12, 3) not null check (miktar > 0),
  olusturan uuid references public.profiller(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (tarih, yer, urun_karti_id, birim)
);

-- Okuma yetkiye göre; yazma yalnız aşağıdaki fonksiyonlarla.
alter table public.uretim_sorumlulari enable row level security;
alter table public.personel_uretim enable row level security;
alter table public.uretim_hedefleri enable row level security;
create policy "Kendi atamasi ya da maas yetkilisi okur" on public.uretim_sorumlulari for select
  using (profil_id = auth.uid() or public.maas_gorur());
create policy "Maas yetkilisi ekler" on public.uretim_sorumlulari for insert with check (public.maas_gorur());
create policy "Maas yetkilisi duzenler" on public.uretim_sorumlulari for update using (public.maas_gorur()) with check (public.maas_gorur());
create policy "Maas yetkilisi kaldirir" on public.uretim_sorumlulari for delete using (public.maas_gorur());
create policy "Yetkili okur" on public.personel_uretim for select using (public.kisi_uretim_yetki(yer));
create policy "Yetkili okur" on public.uretim_hedefleri for select using (public.kisi_uretim_yetki(yer));

-- Sorumlu personeller tablosunu okuyamaz (işe giriş, not vb.); yalnız ad ve yer döner.
create or replace function public.kisi_uretim_kisileri(p_tarih date)
returns table (id uuid, ad_soyad text, yer text, calisiyor boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.kisi_uretim_yetki('merkez') or public.kisi_uretim_yetki('sube')) then
    raise exception 'Bu bilgiyi görme yetkiniz yok';
  end if;
  return query
    select p.id, p.ad_soyad, p.yer,
           p.durum <> 'giris_bekliyor' and coalesce(p.ise_baslama, p_tarih) <= p_tarih
             and (p.durum <> 'ayrildi' or p.ayrilis >= p_tarih)
      from public.personeller p order by p.ad_soyad;
end;
$$;
revoke execute on function public.kisi_uretim_kisileri(date) from public, anon;
grant execute on function public.kisi_uretim_kisileri(date) to authenticated;

-- p_satirlar: [{"urun_karti_id","birim","miktar","saat"}] — kişinin o gün o yerdeki işlerinin TAMAMI; listede olmayan satır silinir
-- (eski hali maas_degisiklik_kaydi'nda kalır).
create or replace function public.kisi_uretim_kaydet(p_personel uuid, p_tarih date, p_yer text, p_satirlar jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_saat numeric; v_adet integer := jsonb_array_length(p_satirlar);
begin
  if not public.kisi_uretim_yetki(p_yer) then raise exception 'Bu yerin üretimini girme yetkiniz yok'; end if;
  if p_tarih is null or p_tarih > (now() at time zone 'Europe/Istanbul')::date then
    raise exception 'İleri tarihli üretim girilemez';
  end if;
  -- Aynı kişinin iki yerden aynı anda girilmesi 24 saat sınırını atlatmasın.
  perform 1 from public.personeller where id = p_personel for update;
  if not found then raise exception 'Personel bulunamadı'; end if;
  if v_adet > 0 and not exists (select 1 from public.kisi_uretim_kisileri(p_tarih) k where k.id = p_personel and k.calisiyor) then
    raise exception 'Bu kişi o tarihte çalışan listesinde değil';
  end if;
  if (select count(*) <> count(distinct (s->>'urun_karti_id', s->>'birim')) from jsonb_array_elements(p_satirlar) s) then
    raise exception 'Aynı ürün iki kez yazılmış; tek satırda toplayın';
  end if;
  -- Ürün değilse yeni satır yazılmaz; eskiden yazılmış satırın kartı sonradan pasif olduysa düzeltilebilir.
  if exists (
    select 1 from jsonb_array_elements(p_satirlar) s
     where not exists (select 1 from public.stok_kartlari k
                        where k.id = (s->>'urun_karti_id')::uuid and k.tur::text in ('mamul', 'yari_mamul'))
  ) then
    raise exception 'Seçilen ürün bulunamadı';
  end if;

  delete from public.personel_uretim u
   where u.personel_id = p_personel and u.tarih = p_tarih and u.yer = p_yer
     and not exists (select 1 from jsonb_array_elements(p_satirlar) s
                      where (s->>'urun_karti_id')::uuid = u.urun_karti_id and s->>'birim' = u.birim);
  insert into public.personel_uretim as u (personel_id, tarih, yer, urun_karti_id, birim, miktar, saat)
  select p_personel, p_tarih, p_yer, (s->>'urun_karti_id')::uuid, s->>'birim', (s->>'miktar')::numeric, (s->>'saat')::numeric
    from jsonb_array_elements(p_satirlar) s
  on conflict (personel_id, tarih, yer, urun_karti_id, birim) do update set miktar = excluded.miktar, saat = excluded.saat
   where (u.miktar, u.saat) is distinct from (excluded.miktar, excluded.saat);

  select coalesce(sum(u.saat), 0) into v_saat from public.personel_uretim u where u.personel_id = p_personel and u.tarih = p_tarih;
  if v_saat > 24 then raise exception 'Bir günde toplam 24 saatten fazla çalışma yazılamaz'; end if;
  return v_adet;
end;
$$;
revoke execute on function public.kisi_uretim_kaydet(uuid, date, text, jsonb) from public, anon;
grant execute on function public.kisi_uretim_kaydet(uuid, date, text, jsonb) to authenticated;

-- p_satirlar: [{"urun_karti_id","birim","miktar"}] — p_tarih'ten p_son'a kadar her günün hedefinin tamamı (o günlerde yazılı olanın yerine geçer).
-- Pazar çalışılmadığı için aralıkta atlanır; yalnız p_tarih'in kendisi pazarsa yazılır.
create or replace function public.uretim_hedefi_kaydet(p_tarih date, p_son date, p_yer text, p_satirlar jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare v_gunler date[];
begin
  if not public.kisi_uretim_yetki(p_yer) then raise exception 'Bu yerin hedefini girme yetkiniz yok'; end if;
  if p_tarih is null or p_son is null or p_son < p_tarih or p_son > p_tarih + 31 then raise exception 'Hedef tarihi geçersiz'; end if;
  if (select count(*) <> count(distinct (s->>'urun_karti_id', s->>'birim')) from jsonb_array_elements(p_satirlar) s) then
    raise exception 'Aynı ürün iki kez yazılmış; tek satırda toplayın';
  end if;
  select array_agg(g::date) into v_gunler from generate_series(p_tarih::timestamp, p_son::timestamp, interval '1 day') g
   where g::date = p_tarih or extract(isodow from g) <> 7;

  delete from public.uretim_hedefleri h
   where h.tarih = any (v_gunler) and h.yer = p_yer
     and not exists (select 1 from jsonb_array_elements(p_satirlar) s
                      where (s->>'urun_karti_id')::uuid = h.urun_karti_id and s->>'birim' = h.birim);
  insert into public.uretim_hedefleri (tarih, yer, urun_karti_id, birim, miktar)
  select g, p_yer, (s->>'urun_karti_id')::uuid, s->>'birim', (s->>'miktar')::numeric
    from unnest(v_gunler) g cross join jsonb_array_elements(p_satirlar) s
  on conflict (tarih, yer, urun_karti_id, birim) do update set miktar = excluded.miktar;
  return cardinality(v_gunler);
end;
$$;
revoke execute on function public.uretim_hedefi_kaydet(date, date, text, jsonb) from public, anon;
grant execute on function public.uretim_hedefi_kaydet(date, date, text, jsonb) to authenticated;
