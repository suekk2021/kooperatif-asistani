-- Kayıtlı alış faturasını düzenleme (31 Ara 2026, Fatih Bey isteği: iptal edip baştan girmek yerine "düzenle, kaydet").
-- Fişler, stok hareketleri ve fatura kalemleri değiştirilemez kuralı aynen sürer. Düzenleme tek işlemde:
-- eski hali ters kayıtla kapatır + yeni halini alis_kaydet ile yazar. Biri olmazsa hiçbiri olmaz.
-- alis_iptal'den farkı: ters kayıtlar bugünün değil kaydın KENDİ tarihine yazılır; yoksa geçen ayın faturası
-- düzeltilince geçen ayda iki kez, bu ayda eksi görünürdü. Kapatılmış aya dönem kilidi yine izin vermez.

alter table public.alis_faturalari add column yerine_gecen uuid unique references public.alis_faturalari(id);
comment on column public.alis_faturalari.yerine_gecen is 'Fatura düzenlendiyse yeni halinin kimliği (bu satır durum=iptal kalır)';

create or replace function public.alis_duzenle(p_id uuid, p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v public.alis_faturalari; v_iptal uuid; v_yeni uuid; r record;
begin
  perform public.islem_izni_kontrol('alis');
  perform public.iptal_izni_kontrol('alis_faturalari', p_id);
  select * into v from public.alis_faturalari where id = p_id for update;
  if not found or v.durum <> 'kayitli' then
    raise exception 'Bu fatura az önce düzenlenmiş ya da iptal edilmiş; alış listesinden son halini açın';
  end if;

  insert into public.stok_hareketleri
    (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id, iptal_edilen_hareket, aciklama)
  select tarih, stok_karti_id, -miktar, birim_maliyet, -tutar, 'iptal', p_id, id, 'Alış düzenlendi'
    from public.stok_hareketleri where kaynak_tur = 'alis' and kaynak_id = p_id;

  v_iptal := public.fis_iptal(v.fis_id, 'Alış düzenlendi ' || v.belge_no || ' (eski hali)', v.tarih);

  for r in select id, fis_id, tarih from public.para_hareketleri where alis_fatura_id = p_id and durum = 'kayitli' for update loop
    update public.para_hareketleri
       set durum = 'iptal', iptal_nedeni = 'Fatura düzenlendi',
           iptal_fis_id = public.fis_iptal(r.fis_id, 'Alış düzenlendi ' || v.belge_no || ' (eski ödeme)', r.tarih)
     where id = r.id;
  end loop;

  -- Aynı fatura numarası yeniden kullanılabilsin diye önce eskisi kapanır; iadesi varsa tetikleyici burada durdurur.
  update public.alis_faturalari
     set durum = 'iptal', iptal_nedeni = 'Düzenlendi', iptal_fis_id = v_iptal where id = p_id;

  v_yeni := public.alis_kaydet(p);
  update public.alis_faturalari set yerine_gecen = v_yeni where id = p_id;
  if v.gorsel_yolu is not null then
    update public.alis_faturalari set gorsel_yolu = v.gorsel_yolu where id = v_yeni;
  end if;
  return v_yeni;
end;
$$;

revoke execute on function public.alis_duzenle(uuid, jsonb) from public, anon;
grant execute on function public.alis_duzenle(uuid, jsonb) to authenticated;
