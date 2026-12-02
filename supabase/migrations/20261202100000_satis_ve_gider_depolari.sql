-- Yeni depolar: satış deposu ve gider deposu (2 Ara 2026, Fatih Bey):
--   Ofis satış deposu: Mamül'den transferle beslenir, gelen vatandaşa tek paket satış buradan çıkar.
--   Yemek deposu (gider deposu): kendi ürünlerimiz transferle gelir; ikram edilen tüketim kaydıyla
--   maliyet bedeliyle stoktan düşer ve gider hesabına (varsayılan 770 Genel Yönetim Giderleri) yazılır.
-- Hammadde/Üretim/Mamül sabit kalır (her birinden yalnız bir tane); yönetim yeni satış/gider deposu açabilir.
-- Mevcut veriye dokunulmaz: yeni sütunlar boş başlar, boş satış deposu = Mamül.

-- 1) Depo türleri
alter table public.depolar drop constraint depolar_gorev_key;
alter table public.depolar drop constraint depolar_gorev_check;
alter table public.depolar add constraint depolar_gorev_check
  check (gorev in ('hammadde', 'uretim', 'mamul', 'satis', 'gider'));
create unique index depolar_ana_gorev_tek on public.depolar (gorev) where gorev in ('hammadde', 'uretim', 'mamul');

-- Ekrandan açılan depo yalnız satış ya da gider deposu olur; türü sonradan değişmez (hareketlerin anlamı değişir);
-- ana depolar kapatılamaz; içinde mal olan depo kapatılamaz.
-- auth.uid() boşsa (migration / yönetim paneli) kontrol yapılmaz.
create or replace function public.depo_kontrol()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.gorev is null or new.gorev not in ('satis', 'gider') then
      raise exception 'Yeni depo satış deposu ya da gider deposu olmalı';
    end if;
    return new;
  end if;
  if new.gorev is distinct from old.gorev then raise exception 'Deponun türü değiştirilemez'; end if;
  if old.aktif and not new.aktif then
    if old.gorev in ('hammadde', 'uretim', 'mamul') then raise exception '% kapatılamaz', old.ad; end if;
    if exists (select 1 from public.stok_depo_durumu where depo_id = old.id and miktar <> 0) then
      raise exception '% içinde kayıtlı mal var; önce transferle boşaltın', old.ad;
    end if;
  end if;
  return new;
end;
$$;
create trigger depolar_kontrol before insert or update on public.depolar
  for each row execute function public.depo_kontrol();

-- 2) Satışın deposu (boş = Mamül; eski satışlar)
alter table public.satis_faturalari add column depo_id smallint references public.depolar(id);

-- Hareketin deposu yazılmazsa: iptal → asıl hareketin deposu; üretim girdisi → Üretim;
-- satış → faturanın deposu; satış iadesi → iade edilen faturanın deposu; diğerleri → kartın ev deposu.
create or replace function public.stok_hareketi_depo_ata()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.depo_id is null then
    if new.iptal_edilen_hareket is not null then
      select depo_id into new.depo_id from public.stok_hareketleri where id = new.iptal_edilen_hareket;
    elsif new.kaynak_tur = 'uretim_girdi' then
      new.depo_id := public.depo_kimligi('uretim');
    elsif new.kaynak_tur = 'satis' then
      select depo_id into new.depo_id from public.satis_faturalari where id = new.kaynak_id;
    elsif new.kaynak_tur = 'iade' then
      select f.depo_id into new.depo_id
        from public.iadeler i join public.satis_faturalari f on f.id = i.satis_fatura_id
       where i.id = new.kaynak_id;
    end if;
    if new.depo_id is null then
      new.depo_id := public.kart_ev_deposu(new.stok_karti_id);
    end if;
  end if;
  return new;
end;
$$;

-- 3) Tüketim (gidere çıkış)
alter table public.stok_hareketleri drop constraint stok_hareketleri_kaynak_tur_check;
alter table public.stok_hareketleri add constraint stok_hareketleri_kaynak_tur_check check (kaynak_tur in
  ('alis', 'satis', 'uretim_girdi', 'uretim_cikti', 'sayim', 'acilis', 'iptal', 'iade', 'transfer', 'tuketim'));
alter table public.yevmiye_fisleri drop constraint yevmiye_fisleri_kaynak_tur_check;
alter table public.yevmiye_fisleri add constraint yevmiye_fisleri_kaynak_tur_check check (kaynak_tur in
  ('acilis', 'alis', 'satis', 'uretim', 'tahsilat', 'odeme', 'virman', 'sayim', 'manuel', 'iptal', 'iade', 'evrak', 'tuketim'));

-- Gövde 20261124100000_depo_bazli_stok.sql'deki son sürümün aynısı + 'tuketim' (transferle aynı kişiler).
create or replace function public.islem_izni(p_islem text)
returns boolean
language sql
stable security definer
set search_path to 'public'
as $function$
  select public.yonetici_mi() or exists (
    select 1 from public.profiller
     where id = auth.uid()
       and case p_islem
             when 'alis'     then rol::text in ('on_muhasebe', 'depo')
             when 'uretim'   then rol::text in ('on_muhasebe', 'depo')
             when 'sayim'    then rol::text in ('on_muhasebe', 'depo')
             when 'transfer' then rol::text in ('on_muhasebe', 'depo')
             when 'tuketim'  then rol::text in ('on_muhasebe', 'depo')
             when 'satis'    then rol::text = 'on_muhasebe'
             when 'kasa'     then rol::text = 'on_muhasebe'
             when 'acilis'   then rol::text = 'on_muhasebe'
             else false
           end);
$function$;

-- Gövde 20261124100000_depo_bazli_stok.sql'deki son sürümün aynısı + 'depo_tuketimleri'.
create or replace function public.iptal_izni_kontrol(p_tablo text, p_id uuid)
returns void
language plpgsql
stable security definer
set search_path to 'public'
as $function$
declare v_olusturan uuid; v_zaman timestamptz;
begin
  if p_tablo not in ('para_hareketleri', 'alis_faturalari', 'satis_faturalari', 'uretim_partileri', 'sayimlar',
                     'yevmiye_fisleri', 'iadeler', 'evrak_hareketleri', 'depo_transferleri', 'depo_tuketimleri') then
    raise exception 'Bilinmeyen kayıt türü: %', p_tablo;
  end if;
  execute format('select olusturan, created_at from public.%I where id = $1', p_tablo)
    into v_olusturan, v_zaman using p_id;
  if v_zaman is null then raise exception 'Kayıt bulunamadı'; end if;
  if not public.iptal_izni(v_olusturan, v_zaman) then
    raise exception 'Bu kaydı iptal edemezsiniz: ön muhasebe yalnızca kendi girdiği kaydı aynı gün iptal edebilir. Kooperatif yönetimine (Başkan ya da Operasyon yöneticisi) başvurun.';
  end if;
end;
$function$;

create table public.depo_tuketimleri (
  id uuid primary key default gen_random_uuid(),
  tuketim_no bigint generated always as identity unique,
  tarih date not null default current_date,
  depo_id smallint not null references public.depolar(id),
  gider_hesabi text not null references public.hesap_plani(kod),
  aciklama text,
  durum text not null default 'kayitli' check (durum in ('kayitli', 'iptal')),
  iptal_nedeni text,
  fis_id uuid references public.yevmiye_fisleri(id),
  olusturan uuid references public.profiller(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create trigger depo_tuketimleri_kayit after insert or update on public.depo_tuketimleri
  for each row execute function public.degisiklik_kaydet();

create table public.depo_tuketim_kalemleri (
  id bigint generated always as identity primary key,
  tuketim_id uuid not null references public.depo_tuketimleri(id),
  stok_karti_id uuid not null references public.stok_kartlari(id),
  miktar numeric(14,3) not null check (miktar > 0),
  birim_maliyet numeric(14,4) not null default 0,
  tutar numeric(14,2) not null default 0
);
create index depo_tuketim_kalemleri_tuketim_idx on public.depo_tuketim_kalemleri (tuketim_id);
create trigger depo_tuketim_kalemleri_kilit before update or delete on public.depo_tuketim_kalemleri
  for each row execute function public.degistirilemez();

alter table public.depo_tuketimleri enable row level security;
alter table public.depo_tuketim_kalemleri enable row level security;
create policy "Giris yapan okur" on public.depo_tuketimleri for select using (auth.uid() is not null);
create policy "Giris yapan okur" on public.depo_tuketim_kalemleri for select using (auth.uid() is not null);

-- p: {"tarih","depo_id","gider_hesabi","aciklama","kalemler":[{"stok_karti_id","miktar"}]}
-- Mal ortalama maliyetle düşer; fiş: B gider hesabı / A stok kartlarının hesabı. KDV satırı yok.
-- Depoda yeterli mal olmasa da kaydeder (transferle aynı kural: eksiye düşer); ekran uyarır.
create or replace function public.tuketim_kaydet(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_no bigint; v_tarih date := coalesce((p->>'tarih')::date, current_date);
  v_depo public.depolar; v_hesap text := coalesce(nullif(trim(p->>'gider_hesabi'), ''), '770');
  k jsonb; v_kart public.stok_kartlari; v_miktar numeric; v_bm numeric; v_tahmini boolean; v_tutar numeric(14,2);
  v_satirlar jsonb;
begin
  perform public.islem_izni_kontrol('tuketim');
  select * into v_depo from public.depolar where id = (p->>'depo_id')::smallint and aktif and gorev is not null;
  if not found then raise exception 'Depo seçilmedi'; end if;
  if v_hesap !~ '^7[0-9]0' then raise exception 'Gider hesabı 7 ile başlayan bir gider hesabı olmalı'; end if;
  if not exists (select 1 from public.hesap_plani where kod = v_hesap and aktif) then
    raise exception 'Gider hesabı % bulunamadı', v_hesap;
  end if;
  if jsonb_typeof(p->'kalemler') <> 'array' or jsonb_array_length(p->'kalemler') = 0 then
    raise exception 'Hiçbir ürün girilmedi';
  end if;

  insert into public.depo_tuketimleri (tarih, depo_id, gider_hesabi, aciklama)
  values (v_tarih, v_depo.id, v_hesap, nullif(trim(p->>'aciklama'), ''))
  returning id, tuketim_no into v_id, v_no;

  for k in select * from jsonb_array_elements(p->'kalemler') loop
    select * into v_kart from public.stok_kartlari
     where id = (k->>'stok_karti_id')::uuid and aktif and birlestirildigi_kart is null;
    if not found then raise exception 'Stok kartı bulunamadı'; end if;
    v_miktar := (k->>'miktar')::numeric;
    if v_miktar is null or v_miktar <= 0 then raise exception '%: miktar sıfırdan büyük olmalı', v_kart.ad; end if;

    select maliyet, tahmini into v_bm, v_tahmini from public.guncel_birim_maliyet(v_kart.id, v_miktar);
    v_tutar := round(v_bm * v_miktar, 2);
    insert into public.depo_tuketim_kalemleri (tuketim_id, stok_karti_id, miktar, birim_maliyet, tutar)
    values (v_id, v_kart.id, v_miktar, v_bm, v_tutar);
    insert into public.stok_hareketleri (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id, depo_id, aciklama)
    values (v_tarih, v_kart.id, -v_miktar, v_bm, -v_tutar, 'tuketim', v_id, v_depo.id, 'Tüketim #' || v_no);
  end loop;

  with k as (select tk.tutar, s.kod from public.depo_tuketim_kalemleri tk
               join public.stok_kartlari s on s.id = tk.stok_karti_id
              where tk.tuketim_id = v_id and tk.tutar > 0),
  satirlar as (
    select 1 as grup, v_hesap as hesap, sum(tutar) as borc, 0::numeric as alacak from k having count(*) > 0
    union all
    select 2, kod, 0, sum(tutar) from k group by kod
  )
  select jsonb_agg(jsonb_build_object('hesap_kodu', hesap, 'borc', borc, 'alacak', alacak) order by grup, hesap)
    into v_satirlar from satirlar;

  if v_satirlar is not null and jsonb_array_length(v_satirlar) >= 2 then
    update public.depo_tuketimleri
       set fis_id = public.fis_olustur(v_tarih, 'Tüketim #' || v_no || ' · ' || v_depo.ad, 'tuketim', v_id, v_satirlar)
     where id = v_id;
  end if;

  return v_id;
end;
$$;

create or replace function public.tuketim_iptal(p_id uuid, p_neden text)
returns void language plpgsql security definer set search_path = public as $$
declare v public.depo_tuketimleri;
begin
  perform public.islem_izni_kontrol('tuketim'); perform public.iptal_izni_kontrol('depo_tuketimleri', p_id);
  if nullif(trim(p_neden), '') is null then raise exception 'İptal nedeni yazılmalı'; end if;
  select * into v from public.depo_tuketimleri where id = p_id for update;
  if not found or v.durum <> 'kayitli' then raise exception 'Tüketim kaydı bulunamadı veya zaten iptal'; end if;

  insert into public.stok_hareketleri
    (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id, iptal_edilen_hareket, aciklama)
  select current_date, stok_karti_id, -miktar, birim_maliyet, -tutar, 'iptal', p_id, id, 'Tüketim iptali: ' || p_neden
    from public.stok_hareketleri where kaynak_tur = 'tuketim' and kaynak_id = p_id;
  if v.fis_id is not null then
    perform public.fis_iptal(v.fis_id, 'Tüketim #' || v.tuketim_no || ' iptali: ' || p_neden);
  end if;
  update public.depo_tuketimleri set durum = 'iptal', iptal_nedeni = p_neden where id = p_id;
end;
$$;

revoke execute on function public.tuketim_kaydet(jsonb) from public, anon;
revoke execute on function public.tuketim_iptal(uuid, text) from public, anon;
grant execute on function public.tuketim_kaydet(jsonb) to authenticated;
grant execute on function public.tuketim_iptal(uuid, text) to authenticated;

-- 4) Satış kaydı: 20261128100000_fiyat_listesi_birim_donusumu.sql'deki son sürümün aynısı + depo seçimi
--    (p->>'depo_id'; gelmezse Mamül; yalnız Mamül ya da aktif satış deposu).
create or replace function public.satis_kaydet(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_cari public.cariler; v_tarih date := coalesce((p->>'tarih')::date, current_date);
  v_odeme uuid; v_hareket uuid; v_ara numeric(14,2); v_kdv numeric(14,2); v_maliyet numeric(14,2); v_isk numeric(14,2);
  v_satirlar jsonb; k jsonb; v_sira int := 0; v_kart public.stok_kartlari;
  v_brut numeric(14,2); v_tutar numeric(14,2); v_kdv_t numeric(14,2); v_bm numeric; v_tahmini boolean; v_no bigint;
  v_genel numeric := coalesce(nullif(p->>'genel_iskonto_orani', '')::numeric, 0); v_satir_isk numeric;
  v_liste public.fiyat_listeleri; v_birim text; v_girilen numeric; v_katsayi numeric; v_miktar numeric;
  v_fiyat numeric; v_kdv_oran numeric; v_depo smallint;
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
  if jsonb_typeof(p->'kalemler') <> 'array' or jsonb_array_length(p->'kalemler') = 0 then
    raise exception 'Satışta en az bir kalem olmalı';
  end if;

  v_odeme := nullif(p->>'odeme_hesap_id', '')::uuid;
  if v_odeme is not null and not exists (select 1 from public.kasa_banka_hesaplari
                                          where id = v_odeme and aktif and tur <> 'kredi_karti') then
    raise exception 'Tahsilat hesabı geçersiz (kasa, banka veya POS olmalı)';
  end if;

  insert into public.satis_faturalari
    (cari_id, belge_no, tarih, vade_tarihi, aciklama, ara_toplam, kdv_toplam, genel_toplam, odeme_hesap_id, genel_iskonto_orani, depo_id)
  values (v_cari.id, nullif(trim(p->>'belge_no'), ''), v_tarih,
          coalesce((p->>'vade_tarihi')::date, case when v_odeme is null then v_tarih + v_cari.vade_gun end),
          -- Toplamlar kalemler yazıldıktan sonra güncellenir; buradaki 1/0/1 geçici.
          nullif(trim(p->>'aciklama'), ''), 1, 0, 1, v_odeme, v_genel, v_depo)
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
