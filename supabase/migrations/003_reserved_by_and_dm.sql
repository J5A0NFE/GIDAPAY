-- ============================================================
-- GıdaPay — Rezerve eden kullanıcı (DM: satıcı kiminle konuşacağını bilir)
-- Supabase SQL Editor'da 001'den SONRA çalıştırın.
-- ============================================================

-- Kim bu ilanı rezerve etti? (null = henüz kimse almadı)
alter table public.listings
  add column if not exists reserved_by_id uuid references public.profiles(id) on delete set null;

-- Hızlı sorgu: satıcının rezerve ilanları
create index if not exists idx_listings_reserved_by on public.listings(reserved_by_id);

-- Mevcut rezerve ilanlarda reserved_by_id boş kalabilir; yeni rezervasyonlar uygulama ile dolar.

-- Rezerve eden kullanıcı ilanı güncelleyebilsin (sadece sahip değil)
drop policy if exists "Users can reserve available listings" on public.listings;
create policy "Users can reserve available listings"
  on public.listings for update
  using (status = 'available' or auth.uid() = owner_id)
  with check (
    auth.uid() = owner_id
    or (status = 'reserved' and auth.uid() = reserved_by_id)
  );
