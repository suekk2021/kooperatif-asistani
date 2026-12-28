-- Personel: deneme süresi, izin türleri + izin hakkı, kişisel bilgiler, aylık performans (28 Ara 2026, Canan Hanım isteği).
--
-- Mevcut kayıtlar değişmez; yalnız yeni sütun/tablo ve yeni gün türleri eklenir. Eski 'izinli' günler "İzinli" kalır,
-- yıllık izinden DÜŞMEZ (türü bilinmiyor).
-- Kişisel bilgiler ve performans: yalnız başkan, operasyon, ön muhasebe (kullanıcı kararı 28 Ara). Bilgi işlem puantaj/ücreti
-- görür ama bu iki tabloyu ve bunların değişiklik kaydını görmez. TC kimlik no bilerek tutulmuyor (KVKK).

-- 1) Deneme süresi: ay olarak; bitiş tarihi işe başlamadan hesaplanır. Boş = belirtilmedi.
alter table public.personeller
  add column deneme_suresi_ay smallint check (deneme_suresi_ay between 0 and 12);

-- 2) İzin türleri. Raporlu zaten vardı. Ücretsiz izin maaştan kesilir; yıllık ve mazeret kesilmez.
alter table public.puantaj drop constraint puantaj_gun_turu_check;
alter table public.puantaj add constraint puantaj_gun_turu_check check (gun_turu in
  ('calisti', 'eksik', 'izinli', 'yillik_izin', 'mazeret_izni', 'ucretsiz_izin', 'raporlu', 'resmi_tatil', 'hafta_tatili'));

-- 3) Yıllık izin hakkı: her hak ediş bir satır (devreden izin ilk satır). Kalan = toplam hak − puantajdaki yıllık izin.
-- Silme yok; yanlış giriş eksi satırla düzeltilir.
create table public.personel_izin_haklari (
  id uuid primary key default gen_random_uuid(),
  personel_id uuid not null references public.personeller(id),
  tarih date not null,
  gun numeric(5, 2) not null check (gun <> 0 and gun between -365 and 365),
  aciklama text not null check (length(trim(aciklama)) > 0),
  olusturan uuid references public.profiller(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index personel_izin_haklari_personel_idx on public.personel_izin_haklari (personel_id);
create trigger personel_izin_haklari_kayit after insert or update or delete on public.personel_izin_haklari
  for each row execute function public.maas_degisiklik_kaydet();
alter table public.personel_izin_haklari enable row level security;
create policy "Maas yetkilisi okur" on public.personel_izin_haklari for select using (public.maas_gorur());
create policy "Maas yetkilisi ekler" on public.personel_izin_haklari for insert with check (public.maas_gorur());

-- 4) Kişisel bilgiler ve performans yetkisi
create or replace function public.personel_ozel_gorur()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiller where id = auth.uid() and rol::text in ('baskan', 'operasyon', 'on_muhasebe'));
$$;
revoke execute on function public.personel_ozel_gorur() from public, anon;
grant execute on function public.personel_ozel_gorur() to authenticated;

create table public.personel_bilgileri (
  personel_id uuid primary key references public.personeller(id),
  dogum_tarihi date,
  telefon text,
  adres text,
  acil_kisi text,
  acil_telefon text,
  olusturan uuid references public.profiller(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create trigger personel_bilgileri_kayit after insert or update or delete on public.personel_bilgileri
  for each row execute function public.maas_degisiklik_kaydet();

-- Ayda bir, 1-5 puan. Kişiye uymayan başlık boş kalır (örn. ofis çalışanında üretim miktarı).
create table public.personel_degerlendirmeleri (
  id uuid primary key default gen_random_uuid(),
  personel_id uuid not null references public.personeller(id),
  donem date not null check (extract(day from donem) = 1),
  devam smallint check (devam between 1 and 5),
  kalite smallint check (kalite between 1 and 5),
  duzen smallint check (duzen between 1 and 5),
  uyum smallint check (uyum between 1 and 5),
  uretim smallint check (uretim between 1 and 5),
  notu text,
  olusturan uuid references public.profiller(id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (personel_id, donem)
);
create trigger personel_degerlendirmeleri_kayit after insert or update or delete on public.personel_degerlendirmeleri
  for each row execute function public.maas_degisiklik_kaydet();

alter table public.personel_bilgileri enable row level security;
alter table public.personel_degerlendirmeleri enable row level security;
create policy "Ozel yetkili okur" on public.personel_bilgileri for select using (public.personel_ozel_gorur());
create policy "Ozel yetkili ekler" on public.personel_bilgileri for insert with check (public.personel_ozel_gorur());
create policy "Ozel yetkili duzenler" on public.personel_bilgileri for update using (public.personel_ozel_gorur());
create policy "Ozel yetkili okur" on public.personel_degerlendirmeleri for select using (public.personel_ozel_gorur());
create policy "Ozel yetkili ekler" on public.personel_degerlendirmeleri for insert with check (public.personel_ozel_gorur());
create policy "Ozel yetkili duzenler" on public.personel_degerlendirmeleri for update using (public.personel_ozel_gorur());

-- Değişiklik kaydı satırın içeriğini de taşır; özel tabloların kaydı da aynı yetkiye bağlanır.
drop policy "Maas yetkilisi okur" on public.maas_degisiklik_kaydi;
create policy "Maas yetkilisi okur" on public.maas_degisiklik_kaydi for select using (
  public.maas_gorur()
  and (tablo not in ('personel_bilgileri', 'personel_degerlendirmeleri') or public.personel_ozel_gorur()));

-- 5) Aylık özet: 20261126100000_aylik_ucret.sql'deki son sürümün aynısı; yalnız sayımlar ve kesinti yeni izin türlerini tanır
-- (izinli = izinli + yıllık + mazeret; eksik = eksik + ücretsiz izin).
create or replace function public.maas_ay_ozeti(p_donem date)
returns table (
  personel_id uuid,
  ad_soyad text,
  durum text,
  ucret_tipi text,
  calisilan_gun integer,
  fazla_gun numeric,
  toplam_miktar numeric,
  eksik_gun integer,
  izinli_gun integer,
  raporlu_gun integer,
  resmi_tatil integer,
  hafta_tatili integer,
  ucretsiz_gun integer,
  hak_edis numeric,
  ek_odeme numeric,
  duzeltme numeric,
  duzeltme_aciklama text,
  toplam numeric,
  odendi_tarihi date
)
language plpgsql stable security definer set search_path = public as $$
declare
  v_bas date := date_trunc('month', p_donem)::date;
  v_son date := (date_trunc('month', p_donem) + interval '1 month - 1 day')::date;
begin
  if not public.maas_gorur() then raise exception 'Bu bilgiyi görme yetkiniz yok'; end if;

  return query
  with kisi as (
    -- Ayın ücret tipi ay sonunda geçerli olan satırdan gelir; aylıkta ay ortası zam desteklenmez
    -- (zam ay başından geçerli olacak şekilde girilir).
    select p.id,
           (select x.ucret_tipi from public.personel_ucretleri x
             where x.personel_id = p.id and x.baslangic <= v_son order by x.baslangic desc limit 1) as tip,
           (select x.tutar from public.personel_ucretleri x
             where x.personel_id = p.id and x.baslangic <= v_son order by x.baslangic desc limit 1) as tutar,
           greatest(v_bas, coalesce(p.ise_baslama, v_bas)) as bas,
           least(v_son, case when p.durum = 'ayrildi' then coalesce(p.ayrilis, v_son) else v_son end) as bit
      from public.personeller p
  ),
  gunler as (
    select pu.*, u.ucret_tipi, u.tutar as ucret
      from public.puantaj pu
      left join lateral (
        select x.ucret_tipi, x.tutar from public.personel_ucretleri x
         where x.personel_id = pu.personel_id and x.baslangic <= pu.tarih
         order by x.baslangic desc limit 1) u on true
     where pu.tarih between v_bas and v_son
  ),
  ozet as (
    select g.personel_id,
           count(*) filter (where g.miktar > 0)::int as gelinen,
           sum(case when g.ucret_tipi = 'gunluk' then greatest(g.miktar - 1, 0) else 0 end) as fazla,
           coalesce(sum(g.miktar), 0) as miktar,
           count(*) filter (where g.gun_turu in ('eksik', 'ucretsiz_izin'))::int as eksik,
           count(*) filter (where g.gun_turu in ('izinli', 'yillik_izin', 'mazeret_izni'))::int as izinli,
           count(*) filter (where g.gun_turu = 'raporlu')::int as raporlu,
           count(*) filter (where g.gun_turu = 'resmi_tatil')::int as resmi,
           count(*) filter (where g.gun_turu = 'hafta_tatili')::int as hafta,
           count(*) filter (where g.miktar > 0 and g.ucret is null and g.elle_tutar is null)::int as ucretsiz,
           coalesce(sum(case when g.ucret_tipi = 'aylik' then 0
                             else coalesce(g.elle_tutar, round(g.miktar * coalesce(g.ucret, 0), 2)) end), 0) as hak,
           coalesce(sum(case when g.gun_turu in ('calisti', 'eksik', 'raporlu', 'ucretsiz_izin') then greatest(8 - g.miktar, 0) else 0 end), 0) as kesilen_saat
      from gunler g group by g.personel_id
  ),
  ek as (
    select e.personel_id,
           sum(case e.birim
                 when 'aylik' then e.tutar
                 else e.tutar * (select count(*) from public.puantaj p2
                                  where p2.personel_id = e.personel_id and p2.miktar > 0
                                    and p2.tarih between greatest(v_bas, e.baslangic) and least(v_son, coalesce(e.bitis, v_son)))
               end) as tutar
      from public.personel_ek_odemeleri e
     where e.baslangic <= v_son and (e.bitis is null or e.bitis >= v_bas)
     group by e.personel_id
  ),
  -- Aylık ücretli: tam ay çalıştıysa 30 gün, kısmi ayda takvim günü (en çok 30); kesinti ücret/30 × kesilen gün.
  aylik as (
    select k.id,
           round(k.tutar / 30 * (
             case when k.bas = v_bas and k.bit = v_son then 30 else least(30, greatest(k.bit - k.bas + 1, 0)) end
             - coalesce(o.kesilen_saat, 0) / 8), 2) as hak
      from kisi k left join ozet o on o.personel_id = k.id
     where k.tip = 'aylik'
  )
  select p.id, p.ad_soyad, p.durum, k.tip,
         coalesce(o.gelinen, 0), coalesce(o.fazla, 0), coalesce(o.miktar, 0),
         coalesce(o.eksik, 0), coalesce(o.izinli, 0), coalesce(o.raporlu, 0),
         coalesce(o.resmi, 0), coalesce(o.hafta, 0),
         case when k.tip = 'aylik' then 0 else coalesce(o.ucretsiz, 0) end,
         coalesce(a.hak, o.hak, 0), coalesce(ek.tutar, 0), coalesce(m.duzeltme, 0), m.duzeltme_aciklama,
         coalesce(a.hak, o.hak, 0) + coalesce(ek.tutar, 0) + coalesce(m.duzeltme, 0),
         m.odendi_tarihi
    from public.personeller p
    join kisi k on k.id = p.id
    left join ozet o on o.personel_id = p.id
    left join aylik a on a.id = p.id
    left join ek on ek.personel_id = p.id
    left join public.maas_aylik m on m.personel_id = p.id and m.donem = v_bas
   where o.personel_id is not null
      or (p.durum = 'calisiyor' and (p.ise_baslama is null or p.ise_baslama <= v_son))
      or (p.durum = 'ayrildi' and p.ayrilis between v_bas and v_son)
   order by p.ad_soyad;
end;
$$;

revoke execute on function public.maas_ay_ozeti(date) from public, anon;
grant execute on function public.maas_ay_ozeti(date) to authenticated;
