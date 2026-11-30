-- Fatih Bey istekleri (30 Kas 2026, WhatsApp):
--  1) Ölçü birimi olarak metre ('m').
--  2) Üretimde yalnız son ürün miktarı girilip kaydedilebilsin: malzemeler reçetedeki orana göre Üretim
--     deposundan otomatik düşsün, ürün Mamül deposuna girsin. Tartım girilmişse tartılanlar geçerli,
--     girilmemişse reçeteden hesaplanır.
-- Mevcut veriye dokunmaz: eski partiler ve tartımlar aynı kalır.

-- 1) Metre. Kısıt adları otomatik verildiği için birim listesini içeren kısıtı bulup değiştiriyoruz.
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tablo, c.conname
      from pg_constraint c
     where c.contype = 'c'
       and c.conrelid in ('public.stok_kartlari'::regclass, 'public.birim_donusumleri'::regclass)
       and pg_get_constraintdef(c.oid) like '%koli%'
  loop
    execute format('alter table %s drop constraint %I', r.tablo, r.conname);
  end loop;
end $$;
alter table public.stok_kartlari add constraint stok_kartlari_birim_check
  check (birim in ('kg', 'g', 'lt', 'm', 'adet', 'paket', 'koli'));
alter table public.birim_donusumleri add constraint birim_donusumleri_birim_check
  check (birim in ('kg', 'g', 'lt', 'm', 'adet', 'paket', 'koli'));

-- 2) Reçeteden hesaplanan girdiyi tartımdan ayırmak için işaret.
alter table public.parti_girdileri add column receteden boolean not null default false;

create or replace function public.parti_tamamla(p_id uuid, p jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v public.uretim_partileri; v_urun public.stok_kartlari; g record;
  v_bm numeric; v_tahmini boolean; v_toplam numeric(14,2); v_uretilen numeric := (p->>'uretilen')::numeric;
  v_bozuk numeric := coalesce((p->>'bozuk')::numeric, 0);
  v_recete public.receteler; v_lot text; v_satirlar jsonb;
begin
  if not public.yazabilir() then raise exception 'Bu işlem için yetkiniz yok'; end if;
  select * into v from public.uretim_partileri where id = p_id for update;
  if not found or v.durum <> 'acik' then raise exception 'Parti bulunamadı veya kapanmış'; end if;
  if coalesce(v_uretilen, 0) <= 0 then raise exception 'Paketlenen miktar sıfırdan büyük olmalı'; end if;
  if v_bozuk < 0 then raise exception 'Bozuk miktar eksi olamaz'; end if;
  select * into v_urun from public.stok_kartlari where id = v.urun_karti_id;

  perform set_config('imece.parti_kapanis', 'evet', true);

  -- Tartım yoksa reçeteden: reçetedeki miktar × (paketlenen + bozuk) / reçetenin çıktı miktarı.
  -- Bozuk ürün de malzeme harcadığı için toplam çıktı esas alınır (parti ekranındaki karşılaştırmayla aynı).
  if not exists (select 1 from public.parti_girdileri where parti_id = p_id) then
    select * into v_recete from public.receteler where urun_karti_id = v.urun_karti_id;
    if not found or not exists (select 1 from public.recete_kalemleri where recete_id = v_recete.id) then
      raise exception 'Malzeme tartılmadı ve bu ürünün reçetesi yok. Ya malzemeleri girin ya da önce reçete ekleyin';
    end if;
    insert into public.parti_girdileri (parti_id, stok_karti_id, miktar, receteden)
    select p_id, coalesce(s.birlestirildigi_kart, s.id),
           round(rk.miktar * (v_uretilen + v_bozuk) / v_recete.cikti_miktari, 3), true
      from public.recete_kalemleri rk join public.stok_kartlari s on s.id = rk.stok_karti_id
     where rk.recete_id = v_recete.id
       and round(rk.miktar * (v_uretilen + v_bozuk) / v_recete.cikti_miktari, 3) > 0
     order by rk.id;
  end if;

  -- Her girdi sırayla stoktan düşer; aynı malzeme iki kez tartıldıysa ikincisi güncel ortalamayı kullanır.
  for g in select * from public.parti_girdileri where parti_id = p_id order by id loop
    select maliyet, tahmini into v_bm, v_tahmini from public.guncel_birim_maliyet(g.stok_karti_id, g.miktar);
    update public.parti_girdileri
       set birim_maliyet = v_bm, maliyet = round(v_bm * g.miktar, 2), maliyet_tahmini = v_tahmini
     where id = g.id;
    insert into public.stok_hareketleri (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id)
    values (v.tarih, g.stok_karti_id, -g.miktar, v_bm, -round(v_bm * g.miktar, 2), 'uretim_girdi', p_id);
  end loop;
  perform set_config('imece.parti_kapanis', '', true);

  select coalesce(sum(maliyet), 0) into v_toplam from public.parti_girdileri where parti_id = p_id;
  v_lot := coalesce(nullif(trim(p->>'lot_no'), ''), to_char(v.tarih, 'YYMMDD') || '-' || v.parti_no);

  insert into public.stok_hareketleri (tarih, stok_karti_id, miktar, birim_maliyet, tutar, kaynak_tur, kaynak_id, lot_no, skt)
  values (v.tarih, v.urun_karti_id, v_uretilen, round(v_toplam / v_uretilen, 4), v_toplam, 'uretim_cikti', p_id,
          v_lot, (p->>'skt')::date);

  if v_toplam > 0 then
    with tuketim as (
      select s.kod, sum(pg.maliyet) as tutar
        from public.parti_girdileri pg join public.stok_kartlari s on s.id = pg.stok_karti_id
       where pg.parti_id = p_id and pg.maliyet > 0 group by s.kod
    )
    select jsonb_build_array(jsonb_build_object('hesap_kodu', '710', 'borc', v_toplam))
           || (select jsonb_agg(jsonb_build_object('hesap_kodu', kod, 'alacak', tutar) order by kod) from tuketim)
           || jsonb_build_array(jsonb_build_object('hesap_kodu', v_urun.kod, 'borc', v_toplam),
                                jsonb_build_object('hesap_kodu', '711', 'alacak', v_toplam))
      into v_satirlar;
    update public.uretim_partileri
       set fis_id = public.fis_olustur(v.tarih, 'Üretim partisi #' || v.parti_no || ' · ' || v_urun.ad, 'uretim', p_id, v_satirlar)
     where id = p_id;
  end if;

  update public.uretim_partileri
     set durum = 'tamamlandi',
         bitis = coalesce((p->>'bitis')::timestamptz, now()),
         uretilen_miktar = v_uretilen,
         bozuk_miktar = v_bozuk,
         bozuk_neden = nullif(trim(p->>'bozuk_neden'), ''),
         skt = (p->>'skt')::date,
         lot_no = v_lot,
         malzeme_maliyeti = v_toplam,
         birim_maliyet = round(v_toplam / v_uretilen, 4)
   where id = p_id;
end;
$$;

-- Tek adımda üretim: parti açılır ve aynı anda kapanır (tartım yok → reçeteden). Hata olursa hiçbir şey kalmaz.
-- p: {"urun_karti_id","sorumlu","aciklama","tarih","uretilen","bozuk","bozuk_neden","skt","lot_no"}
create or replace function public.uretim_kaydet(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  v_id := public.parti_baslat(p);
  perform public.parti_tamamla(v_id, p);
  return v_id;
end;
$$;
revoke execute on function public.uretim_kaydet(jsonb) from public, anon;
grant execute on function public.uretim_kaydet(jsonb) to authenticated;
