-- ============================================================
-- GıdaPay — 004: Faz 0 güvenlik düzeltmeleri + Faz 1 temel akış
--
-- Supabase Dashboard → SQL Editor → tamamını yapıştır → Run.
-- 001–003 ve storage.sql'den SONRA çalıştırın. Tekrar çalıştırmak güvenlidir
-- (if not exists / drop ... if exists / create or replace kullanıldı).
--
-- Bu dosya MEVCUT VERİYİ SİLMEZ. Yaptıkları:
--   1. listings: yeni alanlar (açıklama, miktar, birim, saklama koşulu) ve
--      genişletilmiş durum listesi.
--   2. listings: konum gizliliği (koordinatlar ~100 m'ye yuvarlanır).
--   3. listings: durum geçişlerini ve korunan alanları veritabanında denetleyen
--      tetikleyici. 003'teki gevşek UPDATE politikası kaldırılır.
--   4. reservations tablosu + "bir ilan için tek aktif rezervasyon" garantisi.
--   5. Rezervasyon / teslimat işlemleri için atomik RPC fonksiyonları.
--   6. profiles: puan (score) artık istemciden değiştirilemez; kayıtta profil
--      otomatik oluşturulur.
--   7. Storage: kullanıcılar yalnızca kendi klasörlerindeki fotoğrafları
--      yükleyip silebilir.
--   8. Herkese açık istatistikler için tek sorguluk RPC.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 0. Yönetici listesi
-- Eski sürümde yönetici kontrolü yalnızca frontend'deki
-- NEXT_PUBLIC_ADMIN_EMAILS ile yapılıyordu; veritabanı bunu bilmediği için
-- yönetici silme işlemi RLS'e takılıp sessizce başarısız oluyordu.
-- Yönetici eklemek için (SQL Editor):
--   insert into public.app_admins(user_id)
--   select id from auth.users where email = 'yonetici@ornek.com';
-- ------------------------------------------------------------
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
-- Politika yok = istemciden okunamaz/yazılamaz. Yalnızca SQL Editor (postgres)
-- ve aşağıdaki security definer fonksiyonu erişir.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.app_admins where user_id = auth.uid());
$$;

-- ------------------------------------------------------------
-- 1. LISTINGS — yeni alanlar
-- ------------------------------------------------------------
alter table public.listings
  add column if not exists description text,
  add column if not exists quantity numeric,
  add column if not exists unit text,
  add column if not exists storage_conditions text,
  add column if not exists updated_at timestamptz default now(),
  add column if not exists delivered_at timestamptz;

-- Durumlar:
--   available  → aktif, rezerve edilebilir
--   reserved   → aktif bir rezervasyonu var (beklemede veya onaylı)
--   delivered  → teslim edildi (son durum, geri alınamaz)
--   cancelled  → ilan sahibi yayından kaldırdı (tekrar yayınlanabilir)
--   expired    → son tüketim tarihi geçti
alter table public.listings drop constraint if exists listings_status_check;
alter table public.listings add constraint listings_status_check
  check (status in ('available', 'reserved', 'delivered', 'cancelled', 'expired'));

-- Yeni kısıtlar NOT VALID: mevcut satırlar kontrol edilmez (eski veri bozulmaz),
-- yeni eklenen/güncellenen satırlar kontrol edilir.
alter table public.listings drop constraint if exists listings_unit_check;
alter table public.listings add constraint listings_unit_check
  check (unit is null or unit in ('kg', 'g', 'l', 'ml', 'piece', 'portion', 'pack')) not valid;

alter table public.listings drop constraint if exists listings_storage_check;
alter table public.listings add constraint listings_storage_check
  check (storage_conditions is null or storage_conditions in ('room', 'fridge', 'freezer')) not valid;

alter table public.listings drop constraint if exists listings_quantity_check;
alter table public.listings add constraint listings_quantity_check
  check (quantity is null or (quantity > 0 and quantity <= 10000)) not valid;

alter table public.listings drop constraint if exists listings_text_length_check;
alter table public.listings add constraint listings_text_length_check
  check (char_length(name) between 1 and 120
         and (description is null or char_length(description) <= 1000)) not valid;

create index if not exists idx_listings_status_expiry on public.listings(status, expiry_date);
create index if not exists idx_listings_created on public.listings(created_at desc);
create index if not exists idx_listings_category on public.listings(category);
create index if not exists idx_listings_city on public.listings(city);

-- ------------------------------------------------------------
-- 2. Konum gizliliği
-- Koordinatlar 3 ondalığa (~110 m) yuvarlanarak saklanır. Böylece haritada
-- kullanıcının ev adresi birebir görünmez; kesin adres rezervasyondan sonra
-- mesajlaşma ile paylaşılır.
-- ------------------------------------------------------------
create or replace function public.listings_round_location()
returns trigger
language plpgsql
as $$
begin
  if new.lat is not null then
    if new.lat < -90 or new.lat > 90 then
      raise exception 'GP_INVALID_LOCATION';
    end if;
    new.lat := round(new.lat::numeric, 3)::double precision;
  end if;
  if new.lng is not null then
    if new.lng < -180 or new.lng > 180 then
      raise exception 'GP_INVALID_LOCATION';
    end if;
    new.lng := round(new.lng::numeric, 3)::double precision;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_listings_round_location on public.listings;
create trigger trg_listings_round_location
  before insert or update of lat, lng on public.listings
  for each row execute function public.listings_round_location();

-- Mevcut ilanların kesin konumlarını da yuvarla (veri silinmez, yalnızca hassasiyet düşer).
update public.listings set lat = lat, lng = lng where lat is not null or lng is not null;

-- ------------------------------------------------------------
-- 3. Durum geçişi ve alan koruması
--
-- Bu tetikleyici yalnızca istemciden gelen isteklerde (rol: authenticated/anon)
-- kural uygular. Aşağıdaki RPC fonksiyonları "security definer" olduğu için
-- tablo sahibi (postgres) rolüyle çalışır; tetikleyici onları engellemez.
-- Böylece rezervasyon/teslim gibi kritik geçişler YALNIZCA RPC ile yapılabilir.
--
-- İstemcinin (ilan sahibinin) yapabileceği geçişler:
--   available → cancelled          (ilanı yayından kaldır)
--   cancelled/expired → available  (yeniden yayınla; tarih geçmemiş olmalı)
-- Rezerve veya teslim edilmiş ilan istemciden düzenlenemez.
-- ------------------------------------------------------------
create or replace function public.listings_guard()
returns trigger
language plpgsql
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- İstemci bu alanları kendisi belirleyemez.
    new.status := 'available';
    new.reserved_by_id := null;
    new.reserved_at := null;
    new.delivered_at := null;
    new.created_at := now();
    new.updated_at := now();
    -- Görünen kullanıcı adı profilden alınır (başkası adına ilan açılamaz).
    select username into new.owner_username from public.profiles where id = new.owner_id;
    if new.expiry_date < current_date then
      raise exception 'GP_EXPIRED';
    end if;
    return new;
  end if;

  -- UPDATE
  if new.owner_id is distinct from old.owner_id
     or new.reserved_by_id is distinct from old.reserved_by_id
     or new.reserved_at is distinct from old.reserved_at
     or new.delivered_at is distinct from old.delivered_at
     or new.created_at is distinct from old.created_at
     or new.owner_username is distinct from old.owner_username then
    raise exception 'GP_FORBIDDEN_FIELD';
  end if;

  if old.status in ('reserved', 'delivered') then
    raise exception 'GP_LISTING_LOCKED';
  end if;

  if new.status is distinct from old.status then
    if not (
      (old.status = 'available' and new.status = 'cancelled')
      or (old.status in ('cancelled', 'expired') and new.status = 'available'
          and new.expiry_date >= current_date)
    ) then
      raise exception 'GP_INVALID_STATUS_TRANSITION';
    end if;
  end if;

  if new.status = 'available' and new.expiry_date < current_date then
    raise exception 'GP_EXPIRED';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_listings_guard on public.listings;
create trigger trg_listings_guard
  before insert or update on public.listings
  for each row execute function public.listings_guard();

-- LISTINGS RLS
-- 003'teki politika, "available" durumundaki HERHANGİ bir ilanı herkesin
-- güncellemesine izin veriyordu (başlık, fotoğraf vb. dahil). Kaldırıldı.
drop policy if exists "Users can reserve available listings" on public.listings;

drop policy if exists "Owners can update own listings" on public.listings;
create policy "Owners can update own listings"
  on public.listings for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Aktif rezervasyonu olan veya teslim edilmiş ilan silinemez (geçmiş korunur).
drop policy if exists "Users can delete own listings" on public.listings;
create policy "Users can delete own listings"
  on public.listings for delete
  using (auth.uid() = owner_id and status not in ('reserved', 'delivered'));

drop policy if exists "Admins can delete any listing" on public.listings;
create policy "Admins can delete any listing"
  on public.listings for delete
  using (public.is_admin());

-- ------------------------------------------------------------
-- 4. RESERVATIONS
--
-- Bir rezervasyon, bir alıcının (requester) bir ilan için yaptığı talebi temsil eder.
--   pending   → alıcı talep etti, ilan sahibinin onayı bekleniyor
--   confirmed → ilan sahibi onayladı, teslimat bekleniyor
--   cancelled → taraflardan biri iptal etti / sahibi reddetti
--   completed → iki taraf da teslimatı onayladı (son durum)
--
-- owner_id ilan sahibinin kopyasıdır: RLS'te join yapmadan "bu kayıt kimin"
-- sorusunu cevaplamak için tutulur.
-- ------------------------------------------------------------
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  requester_id uuid not null references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  note text check (note is null or char_length(note) <= 300),
  owner_confirmed_at timestamptz,
  requester_confirmed_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint reservations_not_self check (requester_id <> owner_id)
);

-- ÇİFT REZERVASYON KORUMASI (ikinci savunma hattı):
-- Bir ilan için aynı anda en fazla BİR beklemede/onaylı rezervasyon olabilir.
-- RPC zaten satır kilidi ile kontrol ediyor; bu indeks, herhangi bir hata
-- durumunda bile veritabanının ikinci kaydı reddetmesini garanti eder.
create unique index if not exists uniq_active_reservation_per_listing
  on public.reservations(listing_id)
  where status in ('pending', 'confirmed');

create index if not exists idx_reservations_requester on public.reservations(requester_id, created_at desc);
create index if not exists idx_reservations_owner on public.reservations(owner_id, created_at desc);

alter table public.reservations enable row level security;

-- Yalnızca işlemin iki tarafı görebilir.
drop policy if exists "Parties can view reservations" on public.reservations;
create policy "Parties can view reservations"
  on public.reservations for select
  using (auth.uid() = requester_id or auth.uid() = owner_id);

-- INSERT/UPDATE/DELETE politikası YOK: istemci tabloya doğrudan yazamaz.
-- Tüm değişiklikler aşağıdaki RPC fonksiyonlarıyla yapılır.
revoke insert, update, delete on public.reservations from anon, authenticated;

-- Eski sistemde "reserved" olan ve rezerve edeni bilinen ilanlar için
-- onaylanmış rezervasyon kaydı oluştur; böylece teslimat akışı devam edebilir.
insert into public.reservations (listing_id, requester_id, owner_id, status, created_at)
select l.id, l.reserved_by_id, l.owner_id, 'confirmed', coalesce(l.reserved_at, now())
from public.listings l
where l.status = 'reserved'
  and l.reserved_by_id is not null
  and l.reserved_by_id <> l.owner_id
  and not exists (
    select 1 from public.reservations r
    where r.listing_id = l.id and r.status in ('pending', 'confirmed')
  );

-- Rezerve edeni bilinmeyen eski "reserved" ilanlar hiçbir akışa bağlanamaz.
-- Bunları tekrar yayına almak isterseniz şu satırı ayrıca çalıştırabilirsiniz:
--   update public.listings set status = 'available' where status = 'reserved' and reserved_by_id is null;

-- ------------------------------------------------------------
-- 5. RPC FONKSİYONLARI
-- Hepsi "security definer": RLS'i atlayarak çalışır, bu yüzden her biri
-- yetkiyi kendi içinde auth.uid() ile kontrol eder.
-- Hata kodları 'GP_' ile başlar; frontend bunları kullanıcı mesajına çevirir.
-- ------------------------------------------------------------

-- 5.1 Rezervasyon oluştur.
-- Eşzamanlılık: "select ... for update" ilan satırını kilitler. Aynı ilanı
-- aynı anda rezerve etmeye çalışan ikinci istek, birincinin işlemi bitene kadar
-- bekler; sonra durumu 'reserved' olarak görür ve GP_NOT_AVAILABLE alır.
create or replace function public.reserve_listing(p_listing_id text, p_note text default null)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_listing public.listings%rowtype;
  v_res public.reservations%rowtype;
begin
  if v_uid is null then
    raise exception 'GP_AUTH_REQUIRED';
  end if;

  select * into v_listing from public.listings where id = p_listing_id for update;
  if not found then
    raise exception 'GP_NOT_FOUND';
  end if;
  if v_listing.owner_id = v_uid then
    raise exception 'GP_OWN_LISTING';
  end if;
  if v_listing.expiry_date < current_date then
    raise exception 'GP_EXPIRED';
  end if;
  if v_listing.status <> 'available' then
    raise exception 'GP_NOT_AVAILABLE';
  end if;

  insert into public.reservations (listing_id, requester_id, owner_id, status, note)
  values (p_listing_id, v_uid, v_listing.owner_id, 'pending', nullif(trim(p_note), ''))
  returning * into v_res;

  update public.listings
     set status = 'reserved', reserved_by_id = v_uid, reserved_at = now(), updated_at = now()
   where id = p_listing_id;

  return v_res;
end;
$$;

-- 5.2 İlan sahibi bekleyen talebi onaylar.
create or replace function public.confirm_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.reservations%rowtype;
begin
  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found or v_uid is null or v_uid not in (v_res.owner_id, v_res.requester_id) then
    raise exception 'GP_NOT_FOUND';
  end if;
  if v_uid <> v_res.owner_id then
    raise exception 'GP_FORBIDDEN';
  end if;
  if v_res.status <> 'pending' then
    raise exception 'GP_INVALID_STATUS_TRANSITION';
  end if;

  update public.reservations
     set status = 'confirmed', updated_at = now()
   where id = p_reservation_id
  returning * into v_res;
  return v_res;
end;
$$;

-- 5.3 İptal / ret. Taraflardan biri, beklemede veya onaylı (teslimat onayı
-- henüz başlamamış) rezervasyonu iptal
-- edebilir. İlan tekrar 'available' olur (tarihi geçtiyse 'expired').
create or replace function public.cancel_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.reservations%rowtype;
begin
  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found or v_uid is null or v_uid not in (v_res.owner_id, v_res.requester_id) then
    raise exception 'GP_NOT_FOUND';
  end if;
  if v_res.status not in ('pending', 'confirmed') then
    raise exception 'GP_INVALID_STATUS_TRANSITION';
  end if;
  -- Teslimat onayı başladıysa (taraflardan biri "teslim ettim/aldım" dediyse)
  -- iptal edilemez; aksi hâlde ürünü alan taraf sonradan iptal ederek
  -- işlemi geçmişten silebilirdi.
  if v_res.owner_confirmed_at is not null or v_res.requester_confirmed_at is not null then
    raise exception 'GP_HANDOVER_STARTED';
  end if;

  update public.reservations
     set status = 'cancelled', cancelled_by = v_uid, updated_at = now()
   where id = p_reservation_id
  returning * into v_res;

  update public.listings
     set status = case when expiry_date < current_date then 'expired' else 'available' end,
         reserved_by_id = null,
         reserved_at = null,
         updated_at = now()
   where id = v_res.listing_id and status = 'reserved';

  return v_res;
end;
$$;

-- 5.4 Teslimat onayı (iki taraflı).
-- Her taraf yalnızca KENDİ onay alanını doldurabilir: hangi alanın
-- güncelleneceği auth.uid()'ye göre seçilir, istemci bunu belirleyemez.
-- İki onay da tamamlanınca rezervasyon 'completed', ilan 'delivered' olur
-- ve puanlar verilir (ilan sahibi +10, alıcı +5).
create or replace function public.confirm_handover(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.reservations%rowtype;
begin
  select * into v_res from public.reservations where id = p_reservation_id for update;
  if not found or v_uid is null or v_uid not in (v_res.owner_id, v_res.requester_id) then
    raise exception 'GP_NOT_FOUND';
  end if;
  if v_res.status <> 'confirmed' then
    raise exception 'GP_INVALID_STATUS_TRANSITION';
  end if;

  if v_uid = v_res.owner_id then
    update public.reservations
       set owner_confirmed_at = coalesce(owner_confirmed_at, now()), updated_at = now()
     where id = p_reservation_id
    returning * into v_res;
  else
    update public.reservations
       set requester_confirmed_at = coalesce(requester_confirmed_at, now()), updated_at = now()
     where id = p_reservation_id
    returning * into v_res;
  end if;

  if v_res.owner_confirmed_at is not null and v_res.requester_confirmed_at is not null then
    update public.reservations
       set status = 'completed', completed_at = now(), updated_at = now()
     where id = p_reservation_id
    returning * into v_res;

    update public.listings
       set status = 'delivered', delivered_at = now(), updated_at = now()
     where id = v_res.listing_id;

    update public.profiles set score = score + 10 where id = v_res.owner_id;
    update public.profiles set score = score + 5 where id = v_res.requester_id;
  end if;

  return v_res;
end;
$$;

-- 5.5 Süresi geçen müsait ilanları 'expired' yap.
-- Uygulama sorguları tarihi zaten filtrelediği için bu fonksiyon zorunlu
-- değildir; durum alanını temiz tutmak için periyodik çalıştırılabilir.
-- (İsteğe bağlı, pg_cron etkinse):
--   select cron.schedule('gidapay-expire', '15 0 * * *', 'select public.mark_expired_listings()');
create or replace function public.mark_expired_listings()
returns integer
language sql
security definer
set search_path = public
as $$
  with updated as (
    update public.listings
       set status = 'expired', updated_at = now()
     where status = 'available' and expiry_date < current_date
    returning 1
  )
  select count(*)::integer from updated;
$$;

-- 5.6 Herkese açık istatistikler (ana sayfa).
-- Önceden tüm ilanlar tarayıcıya indirilip orada sayılıyordu. Artık sayım
-- veritabanında yapılır ve yalnızca küçük bir JSON döner.
-- "Kurtarılan" = rezerve edilmiş + teslim edilmiş ilanlar.
create or replace function public.get_public_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with base as (
    select status, category, city, country, coalesce(carbon_value, 0) as carbon_value
    from public.listings
    where status in ('reserved', 'delivered')
       or (status = 'available' and expiry_date >= current_date)
  ),
  cities as (
    select city, country, count(*) as total,
           count(*) filter (where status = 'available') as active
    from base where coalesce(city, '') <> ''
    group by city, country
    order by total desc
    limit 8
  ),
  top_category as (
    select category, count(*) as c from base group by category order by c desc limit 1
  )
  select json_build_object(
    'total', (select count(*) from base),
    'active', (select count(*) from base where status = 'available'),
    'rescued', (select count(*) from base where status in ('reserved', 'delivered')),
    'delivered', (select count(*) from base where status = 'delivered'),
    'co2_kg', (select coalesce(sum(carbon_value), 0) from base where status in ('reserved', 'delivered')),
    'top_category', (select json_build_object('key', category, 'count', c) from top_category),
    'cities', coalesce((select json_agg(json_build_object(
                 'city', city, 'country', country, 'total', total, 'active', active))
               from cities), '[]'::json)
  );
$$;

-- Fonksiyon yetkileri. Supabase, public şemasındaki yeni fonksiyonlara
-- varsayılan olarak anon ve authenticated rollerine de EXECUTE verir; bu yüzden
-- "public" ile birlikte bu roller de açıkça kaldırılır, sonra gerekenlere verilir.
revoke execute on function public.reserve_listing(text, text) from public, anon, authenticated;
revoke execute on function public.confirm_reservation(uuid) from public, anon, authenticated;
revoke execute on function public.cancel_reservation(uuid) from public, anon, authenticated;
revoke execute on function public.confirm_handover(uuid) from public, anon, authenticated;
revoke execute on function public.mark_expired_listings() from public, anon, authenticated;
revoke execute on function public.get_public_stats() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon, authenticated;

grant execute on function public.reserve_listing(text, text) to authenticated;
grant execute on function public.confirm_reservation(uuid) to authenticated;
grant execute on function public.cancel_reservation(uuid) to authenticated;
grant execute on function public.confirm_handover(uuid) to authenticated;
grant execute on function public.get_public_stats() to anon, authenticated;
grant execute on function public.is_admin() to authenticated;

-- ------------------------------------------------------------
-- 6. PROFILES
-- Eski sürümde puan istemcide hesaplanıp "update profiles set score = ..."
-- ile yazılıyordu; herkes kendi puanını istediği değere çekebiliyordu.
-- Artık istemci yalnızca id ve username yazabilir (sütun düzeyinde yetki).
-- Puan yalnızca confirm_handover içinde artırılır.
-- ------------------------------------------------------------
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, username) on public.profiles to authenticated;
-- upsert (insert ... on conflict do update) id sütununu da SET listesine
-- koyduğu için id'ye update yetkisi gerekir. RLS (auth.uid() = id) başkasının
-- satırına dokunmayı zaten engeller.
grant update (id, username) on public.profiles to authenticated;

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check
  check (char_length(username) between 3 and 30) not valid;

-- Kayıt olunca profil otomatik oluşturulur. Kullanıcı adı signUp sırasında
-- options.data.username ile gönderilir; yoksa e-postanın @ öncesi kullanılır.
-- E-posta doğrulaması açıkken istemci henüz oturum açamadığı için eski
-- yöntemde profil oluşturulamıyordu; tetikleyici bu sorunu çözer.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'user_' || substr(new.id::text, 1, 6)
  );
  if char_length(v_name) < 3 then
    v_name := v_name || '_' || substr(new.id::text, 1, 4);
  end if;
  insert into public.profiles (id, username)
  values (new.id, left(v_name, 30))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------
-- 7. STORAGE
-- Eski politika: giriş yapan HERKES herhangi bir fotoğrafı silebiliyor /
-- üzerine yazabiliyordu. Yeni kural: dosyalar "<kullanıcı-id>/<ilan-id>.<uzantı>"
-- yolunda saklanır ve yalnızca o klasörün sahibi yazabilir/silebilir.
-- Eski (klasörsüz) fotoğraflar okunmaya devam eder; yükleyen kişi
-- (storage.objects.owner) onları silebilir.
-- ------------------------------------------------------------
update storage.buckets
   set file_size_limit = 1048576,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
 where id = 'listing-photos';

drop policy if exists "Authenticated upload listing photos" on storage.objects;
create policy "Authenticated upload listing photos"
  on storage.objects for insert
  with check (
    bucket_id = 'listing-photos'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated update listing photos" on storage.objects;
create policy "Authenticated update listing photos"
  on storage.objects for update
  using (
    bucket_id = 'listing-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or owner = auth.uid())
  );

drop policy if exists "Authenticated delete listing photos" on storage.objects;
create policy "Authenticated delete listing photos"
  on storage.objects for delete
  using (
    bucket_id = 'listing-photos'
    and ((storage.foldername(name))[1] = auth.uid()::text or owner = auth.uid())
  );

commit;
