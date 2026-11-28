-- 28 Kas 2026: 13 Kas'ta Fatih Bey'in grup düzenine geçilince kapanan eski 150.01 Hammaddeler / 150.02 Ambalaj Malzemeleri
-- grupları hesap planında aktif kalmış, listelerde 15010 yerine 15001 görünüp kafa karıştırıyordu.
-- Yalnız kartı, alt hesabı ve muhasebe hareketi olmayanlar pasife alınır; silinmez.
update public.hesap_plani h set aktif = false
 where h.kod in ('150.01', '150.02')
   and h.aktif
   and not exists (select 1 from public.hesap_plani c where c.ust_kod = h.kod)
   and not exists (select 1 from public.yevmiye_satirlari y where y.hesap_kodu = h.kod)
   and not exists (
     select 1 from public.stok_gruplari g
      where g.ana_kod || '.' || g.grup_kodu = h.kod
        and (g.aktif or exists (select 1 from public.stok_kartlari k where k.grup_id = g.id))
   );
