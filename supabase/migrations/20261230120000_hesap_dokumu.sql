-- Hesap Dökümü (30 Ara 2026, Fatih Bey isteği): banka ve kasa için iki ayrı bilgi tablosu.
-- Muhasebeye, kasa/banka hesaplarına ve raporlara BAĞLI DEĞİLDİR; hesap kodları gelince aktarma ayrıca konuşulacak.
-- Bakiye tutulmaz, satırlardan hesaplanır. Yalnız yeni tablo eklenir.
create table public.hesap_dokumu (
  id uuid primary key default gen_random_uuid(),
  hesap text not null check (hesap in ('banka', 'kasa')),
  tarih date not null,
  sira bigint generated always as identity,
  aciklama text not null check (length(trim(aciklama)) > 0),
  gelen numeric(14, 2) not null default 0 check (gelen >= 0),
  giden numeric(14, 2) not null default 0 check (giden >= 0),
  -- Silinen satır listeden ve bakiyeden çıkar ama kayıtta kalır.
  silindi boolean not null default false,
  olusturan uuid references public.profiller(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  guncelleyen uuid references public.profiller(id) on delete set null,
  updated_at timestamptz,
  check (gelen > 0 or giden > 0)
);
create index hesap_dokumu_sira_idx on public.hesap_dokumu (hesap, tarih, sira);

create or replace function public.hesap_dokumu_izi()
returns trigger language plpgsql set search_path = public as $$
begin
  new.guncelleyen := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;
create trigger hesap_dokumu_izi before update on public.hesap_dokumu for each row execute function public.hesap_dokumu_izi();

-- Görenler ve yazanlar: başkan, operasyon, ön muhasebe, bilgi işlem (Fatih Bey onayı) = maas_gorur().
alter table public.hesap_dokumu enable row level security;
create policy "Yetkili okur" on public.hesap_dokumu for select using (public.maas_gorur());
create policy "Yetkili ekler" on public.hesap_dokumu for insert with check (public.maas_gorur());
create policy "Yetkili duzeltir" on public.hesap_dokumu for update using (public.maas_gorur()) with check (public.maas_gorur());
revoke all on public.hesap_dokumu from anon, authenticated;
grant select on public.hesap_dokumu to authenticated;
grant insert (hesap, tarih, aciklama, gelen, giden) on public.hesap_dokumu to authenticated;
grant update (tarih, aciklama, gelen, giden, silindi) on public.hesap_dokumu to authenticated;
