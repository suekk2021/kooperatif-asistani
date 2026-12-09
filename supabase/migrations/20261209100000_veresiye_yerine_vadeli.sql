-- Fatih Bey isteği (9 Ara): programda "veresiye" yerine "vadeli" ifadesi.
update public.hesap_plani set aciklama = 'Vadeli satış yapılan müşteriler' where kod = '120' and aciklama = 'Veresiye satılan müşteriler';
update public.hesap_plani set aciklama = 'Vadeli alım yapılan tedarikçiler' where kod = '320' and aciklama = 'Veresiye alınan tedarikçiler';
