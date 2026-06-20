-- ============================================================
-- GıdaPay — Temel şema (profiles + listings)
-- Supabase Dashboard → SQL Editor → Yapıştır → Run
-- Sonra sırayla: migrations/001, 002 (gerekirse), 003, storage.sql
-- ============================================================

-- Profiller: auth.users ile bire bir (kayıt sonrası uygulama oluşturur)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  username text not null,
  score integer not null default 0,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Profiles are viewable by everyone" on public.profiles;
create policy "Profiles are viewable by everyone"
  on public.profiles for select using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- İlanlar: fazla gıda paylaşımı
create table if not exists public.listings (
  id text primary key,
  name text not null,
  category text not null,
  country text not null,
  city text not null,
  expiry_date date not null,
  status text not null default 'available' check (status in ('available', 'reserved')),
  created_at timestamptz default now(),
  reserved_at timestamptz,
  reserved_by_id uuid references public.profiles(id) on delete set null,
  carbon_value numeric default 0,
  owner_id uuid references public.profiles(id) on delete cascade not null,
  owner_username text,
  lat double precision,
  lng double precision,
  photo_url text
);

create index if not exists idx_listings_expiry on public.listings(expiry_date);
create index if not exists idx_listings_owner on public.listings(owner_id);

alter table public.listings enable row level security;

drop policy if exists "Listings are viewable by everyone" on public.listings;
create policy "Listings are viewable by everyone"
  on public.listings for select using (true);

drop policy if exists "Authenticated users can insert listings" on public.listings;
create policy "Authenticated users can insert listings"
  on public.listings for insert
  with check (auth.role() = 'authenticated' and auth.uid() = owner_id);

drop policy if exists "Owners can update own listings" on public.listings;
create policy "Owners can update own listings"
  on public.listings for update
  using (auth.uid() = owner_id);

drop policy if exists "Users can delete own listings" on public.listings;
create policy "Users can delete own listings"
  on public.listings for delete
  using (auth.uid() = owner_id);
