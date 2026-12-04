-- Müşteri şubeleri / teslim yerleri (4 Ara 2026, Fatih Bey):
--   Migros gibi müşterilerin çok sayıda teslim yeri var. Şube "Yeni şube ekle" ile tek tek açılır
--   (liste yoksa yeri geldikçe). Üç alan zorunlu: kısa tanım (kod), açık tanım (adres), il.
--   İl elle yazılmaz, 81 il listesinden seçilir (rapor filtresi ve nakliye planlaması için).
--   Satışta şube zorunlu; müşterinin tek açık şubesi varsa kendiliğinden o seçilir.
-- Mevcut veriye dokunulmaz: eski satışların şubesi boş kalır. Şube silinmez, kapatılır.

-- 1) İller (plaka kodu = kimlik)
create table public.iller (
  kod smallint primary key check (kod between 1 and 81),
  ad text not null unique
);
insert into public.iller (kod, ad) values
  (1, 'Adana'),
  (2, 'Adıyaman'),
  (3, 'Afyonkarahisar'),
  (4, 'Ağrı'),
  (5, 'Amasya'),
  (6, 'Ankara'),
  (7, 'Antalya'),
  (8, 'Artvin'),
  (9, 'Aydın'),
  (10, 'Balıkesir'),
  (11, 'Bilecik'),
  (12, 'Bingöl'),
  (13, 'Bitlis'),
  (14, 'Bolu'),
  (15, 'Burdur'),
  (16, 'Bursa'),
  (17, 'Çanakkale'),
  (18, 'Çankırı'),
  (19, 'Çorum'),
  (20, 'Denizli'),
  (21, 'Diyarbakır'),
  (22, 'Edirne'),
  (23, 'Elazığ'),
  (24, 'Erzincan'),
  (25, 'Erzurum'),
  (26, 'Eskişehir'),
  (27, 'Gaziantep'),
  (28, 'Giresun'),
  (29, 'Gümüşhane'),
  (30, 'Hakkâri'),
  (31, 'Hatay'),
  (32, 'Isparta'),
  (33, 'Mersin'),
  (34, 'İstanbul'),
  (35, 'İzmir'),
  (36, 'Kars'),
  (37, 'Kastamonu'),
  (38, 'Kayseri'),
  (39, 'Kırklareli'),
  (40, 'Kırşehir'),
  (41, 'Kocaeli'),
  (42, 'Konya'),
  (43, 'Kütahya'),
  (44, 'Malatya'),
  (45, 'Manisa'),
  (46, 'Kahramanmaraş'),
  (47, 'Mardin'),
  (48, 'Muğla'),
  (49, 'Muş'),
  (50, 'Nevşehir'),
  (51, 'Niğde'),
  (52, 'Ordu'),
  (53, 'Rize'),
  (54, 'Sakarya'),
  (55, 'Samsun'),
  (56, 'Siirt'),
  (57, 'Sinop'),
  (58, 'Sivas'),
  (59, 'Tekirdağ'),
  (60, 'Tokat'),
  (61, 'Trabzon'),
  (62, 'Tunceli'),
  (63, 'Şanlıurfa'),
  (64, 'Uşak'),
  (65, 'Van'),
  (66, 'Yozgat'),
  (67, 'Zonguldak'),
  (68, 'Aksaray'),
  (69, 'Bayburt'),
  (70, 'Karaman'),
  (71, 'Kırıkkale'),
  (72, 'Batman'),
  (73, 'Şırnak'),
  (74, 'Bartın'),
  (75, 'Ardahan'),
  (76, 'Iğdır'),
  (77, 'Yalova'),
  (78, 'Karabük'),
  (79, 'Kilis'),
  (80, 'Osmaniye'),
  (81, 'Düzce');
alter table public.iller enable row level security;
create policy "Giris yapan okur" on public.iller for select using (auth.uid() is not null);

-- 2) Şubeler
create table public.cari_subeleri (
  id uuid primary key default gen_random_uuid(),
  cari_id uuid not null references public.cariler(id),
  kod text not null check (btrim(kod) <> '' and length(kod) <= 60),
  adres text not null check (btrim(adres) <> '' and length(adres) <= 500),
  il_kodu smallint not null references public.iller(kod),
  aktif boolean not null default true,
  olusturan uuid references public.profiller(id) default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Aynı müşteride aynı kısa tanım iki kez olmaz (büyük/küçük harf ve baştaki/sondaki boşluk fark etmez).
create unique index cari_subeleri_kod_tek on public.cari_subeleri (cari_id, lower(btrim(kod)));
create index cari_subeleri_il_idx on public.cari_subeleri (il_kodu);

-- Şube yalnız müşteri kartına açılır; sonradan başka müşteriye taşınmaz (eski satışların anlamı değişir).
create or replace function public.cari_subesi_kontrol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.kod := btrim(new.kod);
  new.adres := btrim(new.adres);
  if tg_op = 'UPDATE' and new.cari_id <> old.cari_id then
    raise exception 'Şube başka bir müşteriye taşınamaz';
  end if;
  if not exists (select 1 from public.cariler where id = new.cari_id and tur = 'musteri') then
    raise exception 'Şube yalnız müşteri kartına eklenir';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger cari_subeleri_kontrol before insert or update on public.cari_subeleri
  for each row execute function public.cari_subesi_kontrol();
create trigger cari_subeleri_kayit after insert or update or delete on public.cari_subeleri
  for each row execute function public.degisiklik_kaydet();

alter table public.cari_subeleri enable row level security;
create policy "Giris yapan okur" on public.cari_subeleri for select using (auth.uid() is not null);
create policy "Izleyici disi ekler" on public.cari_subeleri for insert with check (public.yazabilir());
create policy "Izleyici disi duzenler" on public.cari_subeleri for update using (public.yazabilir());

-- 3) Satışın şubesi (boş = 4 Ara 2026 öncesi satış)
alter table public.satis_faturalari add column sube_id uuid references public.cari_subeleri(id);
create index satis_faturalari_sube_idx on public.satis_faturalari (sube_id);

-- 4) satis_kaydet: gövde 20261202100000_satis_ve_gider_depolari.sql'deki sürümün aynısı + şube.
create or replace function public.satis_kaydet(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_cari public.cariler; v_tarih date := coalesce((p->>'tarih')::date, current_date);
  v_odeme uuid; v_hareket uuid; v_ara numeric(14,2); v_kdv numeric(14,2); v_maliyet numeric(14,2); v_isk numeric(14,2);
  v_satirlar jsonb; k jsonb; v_sira int := 0; v_kart public.stok_kartlari;
  v_brut numeric(14,2); v_tutar numeric(14,2); v_kdv_t numeric(14,2); v_bm numeric; v_tahmini boolean; v_no bigint;
  v_genel numeric := coalesce(nullif(p->>'genel_iskonto_orani', '')::numeric, 0); v_satir_isk numeric;
  v_liste public.fiyat_listeleri; v_birim text; v_girilen numeric; v_katsayi numeric; v_miktar numeric;
  v_fiyat numeric; v_kdv_oran numeric; v_depo smallint; v_sube uuid;
begin
  perform public.islem_izni_kontrol('satis');
  v_depo := coalesce(nullif(p->>'depo_id', '')::smallint, public.depo_kimligi('mamul'));
  if not exists (select 1 from public.depolar where id = v_depo and aktif and gorev in ('mamul', 'satis')) then
    raise exception 'Satış deposu geçersiz (Mamül depo ya da bir satış deposu seçin)';
  end if;
  if v_genel < 0 or v_genel >= 100 then raise exception 'Genel iskonto 0 ile 100 arasında olmalı'; end if;

  select * into v_cari from public.cariler where id = (p->>'cari_id')::uuid and aktif;
  if not found then raise exception 'Müşteri seçilmedi'; end if;
  if v_cari.tur <> 'musteri' then raise exception '% bir tedarikçi kartı; satış müşteriye yapılır', v_cari.unvan; end if;
  select * into v_liste from public.fiyat_listeleri where id = v_cari.fiyat_listesi_id and aktif;
  if not found then
    raise exception '% için fiyat listesi tanımlı değil. Müşteri kartından bir fiyat listesi seçin.', v_cari.unvan;
  end if;
  -- Şube zorunlu. Gönderilmezse ve müşterinin tek açık şubesi varsa o kullanılır.
  v_sube := nullif(p->>'sube_id', '')::uuid;
  if v_sube is null then
    if (select count(*) from public.cari_subeleri where cari_id = v_cari.id and aktif) = 1 then
      select id into v_sube from public.cari_subeleri where cari_id = v_cari.id and aktif;
    elsif exists (select 1 from public.cari_subeleri where cari_id = v_cari.id and aktif) then
      raise exception 'Teslim şubesini seçin';
    else
      raise exception '% için şube tanımlı değil. Önce "Yeni şube ekle" ile teslim şubesini açın.', v_cari.unvan;
    end if;
  elsif not exists (select 1 from public.cari_subeleri where id = v_sube and cari_id = v_cari.id and aktif) then
    raise exception 'Seçilen şube bu müşteriye ait değil ya da kapalı';
  end if;
  if jsonb_typeof(p->'kalemler') <> 'array' or jsonb_array_length(p->'kalemler') = 0 then
    raise exception 'Satışta en az bir kalem olmalı';
  end if;

  v_odeme := nullif(p->>'odeme_hesap_id', '')::uuid;
  if v_odeme is not null and not exists (select 1 from public.kasa_banka_hesaplari
                                          where id = v_odeme and aktif and tur <> 'kredi_karti') then
    raise exception 'Tahsilat hesabı geçersiz (kasa, banka veya POS olmalı)';
  end if;

  insert into public.satis_faturalari
    (cari_id, belge_no, tarih, vade_tarihi, aciklama, ara_toplam, kdv_toplam, genel_toplam, odeme_hesap_id, genel_iskonto_orani, depo_id, sube_id)
  values (v_cari.id, nullif(trim(p->>'belge_no'), ''), v_tarih,
          coalesce((p->>'vade_tarihi')::date, case when v_odeme is null then v_tarih + v_cari.vade_gun end),
          -- Toplamlar kalemler yazıldıktan sonra güncellenir; buradaki 1/0/1 geçici.
          nullif(trim(p->>'aciklama'), ''), 1, 0, 1, v_odeme, v_genel, v_depo, v_sube)
  returning id, satis_no into v_id, v_no;

  for k in select * from jsonb_array_elements(p->'kalemler') loop
    v_sira := v_sira + 1;
    select * into v_kart from public.stok_kartlari
     where id = (k->>'stok_karti_id')::uuid and aktif and birlestirildigi_kart is null;
    if not found then raise exception '%. kalem: ürün bulunamadı', v_sira; end if;
    if v_kart.tur not in ('mamul', 'ticari_mal') then
      raise exception '%. kalem: % bir %; satışta ürün veya ticari mal olmalı', v_sira, v_kart.ad, v_kart.tur;
    end if;

    v_birim := coalesce(nullif(trim(k->>'birim'), ''), v_kart.birim);
    v_girilen := coalesce(nullif(k->>'girilen_miktar', '')::numeric, nullif(k->>'miktar', '')::numeric, 0);
    if v_girilen <= 0 then raise exception '%. kalem: miktar sıfırdan büyük olmalı', v_sira; end if;
    if v_birim = v_kart.birim then
      v_miktar := v_girilen;
    else
      select katsayi into v_katsayi from public.birim_donusumleri
       where stok_karti_id = v_kart.id and birim = v_birim and aktif;
      if not found then
        raise exception '%. kalem: % için "%" birimi tanımlı değil (stok kartından birim dönüşümü ekleyin)', v_sira, v_kart.ad, v_birim;
      end if;
      v_miktar := round(v_girilen * v_katsayi, 3);
      if v_miktar <= 0 then raise exception '%. kalem: miktar çok küçük', v_sira; end if;
    end if;

    select fiyat into v_fiyat from public.fiyat_listesi_kalemleri
     where liste_id = v_liste.id and stok_karti_id = v_kart.id;
    if not found then
      raise exception '%. kalem: % müşterinin fiyat listesinde (%) bulunamadı', v_sira, v_kart.ad, v_liste.ad;
    end if;
    v_kdv_oran := v_kart.kdv_orani;

    v_satir_isk := coalesce(nullif(k->>'iskonto_orani', '')::numeric, 0);
    if v_satir_isk < 0 or v_satir_isk >= 100 then raise exception '%. kalem: iskonto 0 ile 100 arasında olmalı', v_sira; end if;

    v_brut := round(v_miktar * v_fiyat, 2);
    v_tutar := round(v_miktar * v_fiyat * (1 - v_satir_isk / 100) * (1 - v_genel / 100), 2);
    v_kdv_t := round(v_tutar * v_kdv_oran / 100, 2);
    select maliyet, tahmini into v_bm, v_tahmini from public.guncel_birim_maliyet(v_kart.id, v_miktar);

    insert into public.satis_kalemleri
      (fatura_id, sira, stok_karti_id, lot_no, miktar, birim_fiyat, kdv_orani, tutar, kdv_tutari,
       birim_maliyet, maliyet_tutari, maliyet_tahmini, iskonto_orani, iskonto_tutari, girilen_birim, girilen_miktar)
    values (v_id, v_sira, v_kart.id, nullif(trim(k->>'lot_no'), ''), v_miktar,
            v_fiyat, v_kdv_oran, v_tutar, v_kdv_t,
            v_bm, round(v_bm * v_miktar, 2), v_tahmini, v_satir_isk, v_brut - v_tutar, v_birim, v_girilen);

    -- Aynı faturada aynı ürün iki satırda olabilir; her satır anında stoktan düşer ki
    -- ikinci satırın maliyeti güncel stoktan hesaplansın.
    insert into public.stok_hareketleri (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id, lot_no, depo_id)
    values (v_tarih, v_kart.id, -v_miktar, v_bm, -round(v_bm * v_miktar, 2),
            'satis', v_id, nullif(trim(k->>'lot_no'), ''), v_depo);
  end loop;

  select sum(tutar), sum(kdv_tutari), sum(maliyet_tutari), sum(iskonto_tutari) into v_ara, v_kdv, v_maliyet, v_isk
    from public.satis_kalemleri where fatura_id = v_id;
  if v_ara + v_kdv <= 0 then raise exception 'Satış toplamı sıfır olamaz'; end if;
  update public.satis_faturalari
     set ara_toplam = v_ara, kdv_toplam = v_kdv, genel_toplam = v_ara + v_kdv, maliyet_toplam = v_maliyet, iskonto_toplam = v_isk
   where id = v_id;

  -- Fiş: B müşteri + B 611 (iskonto) / A 600.01 (brüt) + A 391.xx ; B 620.01|621 / A 152.xx|153.xx (maliyet)
  with k as (select sk.*, s.kod as stok_kod, s.tur as stok_tur
               from public.satis_kalemleri sk join public.stok_kartlari s on s.id = sk.stok_karti_id
              where sk.fatura_id = v_id),
  satirlar as (
    select 1 as grup, v_cari.kod as hesap, v_ara + v_kdv as borc, 0::numeric as alacak
    union all
    select 2, '611', sum(iskonto_tutari), 0 from k having sum(iskonto_tutari) > 0
    union all
    select 3, '600.01', 0, sum(tutar + iskonto_tutari) from k having sum(tutar + iskonto_tutari) > 0
    union all
    select 4, o.hesaplanan_kod, 0, sum(k.kdv_tutari) from k join public.kdv_oranlari o on o.oran = k.kdv_orani
     where k.kdv_tutari > 0 group by o.hesaplanan_kod
    union all
    select 5, case when stok_tur = 'mamul' then '620.01' else '621' end, sum(maliyet_tutari), 0
      from k where maliyet_tutari > 0 group by 2
    union all
    select 6, stok_kod, 0, sum(maliyet_tutari) from k where maliyet_tutari > 0 group by stok_kod
  )
  select jsonb_agg(jsonb_build_object('hesap_kodu', hesap, 'borc', borc, 'alacak', alacak) order by grup, hesap)
    into v_satirlar from satirlar;

  update public.satis_faturalari
     set fis_id = public.fis_olustur(v_tarih,
                    'Satış ' || coalesce(nullif(trim(p->>'belge_no'), ''), 'SAT-' || v_no) || ' · ' || v_cari.unvan,
                    'satis', v_id, v_satirlar)
   where id = v_id;

  if v_odeme is not null then
    insert into public.para_hareketleri (tarih, tur, hesap_id, cari_id, tutar, belge_no, satis_fatura_id, aciklama)
    values (v_tarih, 'tahsilat', v_odeme, v_cari.id, v_ara + v_kdv,
            coalesce(nullif(trim(p->>'belge_no'), ''), 'SAT-' || v_no), v_id,
            'Satış ' || coalesce(nullif(trim(p->>'belge_no'), ''), 'SAT-' || v_no))
    returning id into v_hareket;
    perform public.para_hareketi_fisle(v_hareket);
  end if;

  return v_id;
end;
$$;
