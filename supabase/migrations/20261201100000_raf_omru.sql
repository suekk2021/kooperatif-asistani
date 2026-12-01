-- Fatih Bey (1 Ara 2026): stok kartında raf ömrü; üretim tarihi girilince SKT = üretim tarihi + raf ömrü
-- (ekranda hesaplanır, kullanıcı değiştirebilir). Üretim tarihi için yeni sütun yok: uretim_partileri.tarih
-- zaten var ve uretim_kaydet → parti_baslat onu p->>'tarih' ile alıyor. Mevcut veriye dokunmaz.
alter table public.stok_kartlari
  add column raf_omru_gun integer check (raf_omru_gun is null or raf_omru_gun between 1 and 3650);

comment on column public.stok_kartlari.raf_omru_gun is 'Raf ömrü (gün). Üretimde SKT önerisi = üretim tarihi + bu süre.';
