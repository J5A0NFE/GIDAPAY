-- ============================================================
-- GıdaPay — Reviews + private messaging + RLS + Realtime
-- (Based on FoodShare patch; safe to re-run policy drops)
-- ============================================================

-- 1. REVIEWS
create table if not exists public.reviews (
  id uuid default gen_random_uuid() primary key,
  listing_id text references public.listings(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz default now(),
  unique(listing_id, user_id)
);

-- 2. MESSAGES — add receiver_id if table already exists
-- ("if exists": sıfırdan kurulumda tablo henüz yokken hata vermesin)
alter table if exists public.messages add column if not exists receiver_id uuid references public.profiles(id) on delete cascade;

create table if not exists public.messages (
  id uuid default gen_random_uuid() primary key,
  listing_id text references public.listings(id) on delete cascade not null,
  sender_id uuid references public.profiles(id) on delete cascade not null,
  receiver_id uuid references public.profiles(id) on delete cascade not null,
  sender_username text,
  content text not null,
  created_at timestamptz default now()
);

create index if not exists idx_messages_listing_users
  on public.messages(listing_id, sender_id, receiver_id);

-- RLS
alter table public.reviews enable row level security;
alter table public.messages enable row level security;

-- REVIEWS POLICIES
drop policy if exists "Reviews are viewable by everyone" on public.reviews;
create policy "Reviews are viewable by everyone"
  on public.reviews for select using (true);

drop policy if exists "Authenticated users can insert reviews" on public.reviews;
create policy "Authenticated users can insert reviews"
  on public.reviews for insert
  with check (auth.role() = 'authenticated' and auth.uid() = user_id);

drop policy if exists "Users can update own reviews" on public.reviews;
create policy "Users can update own reviews"
  on public.reviews for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own reviews" on public.reviews;
create policy "Users can delete own reviews"
  on public.reviews for delete
  using (auth.uid() = user_id);

-- MESSAGES — private DM (drop old public read policy if present)
drop policy if exists "Messages are viewable by everyone" on public.messages;

drop policy if exists "Users can view own messages" on public.messages;
create policy "Users can view own messages"
  on public.messages for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "Authenticated users can insert messages" on public.messages;
create policy "Authenticated users can insert messages"
  on public.messages for insert
  with check (auth.role() = 'authenticated' and auth.uid() = sender_id);

-- LISTINGS (ensure delete + select exist)
drop policy if exists "Users can delete own listings" on public.listings;
create policy "Users can delete own listings"
  on public.listings for delete
  using (auth.uid() = owner_id);

drop policy if exists "Listings are viewable by everyone" on public.listings;
create policy "Listings are viewable by everyone"
  on public.listings for select
  using (true);

-- REALTIME — tablo zaten yayındaysa tekrar ekleme (dosya güvenle tekrar çalıştırılabilir)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
