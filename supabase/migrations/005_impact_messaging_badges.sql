-- ============================================================
-- GıdaPay — 005: Konum, mesajlaşma, etki istatistikleri, puan/unvan,
--                 mahalle bazlı listeleme ve toplu talep
--
-- 004'ten SONRA çalıştırın. Tekrar çalıştırmak güvenlidir.
-- MEVCUT VERİ SİLİNMEZ. Eski tablolar (reviews dahil) yerinde kalır.
-- ============================================================

begin;

-- ------------------------------------------------------------
-- 1. KONUM: mahalle alanı
-- Haritadan seçilen noktadan (OpenStreetMap) otomatik doldurulur, ilan
-- sahibi düzeltebilir. Mahalle bazlı listeleme bu alanı kullanır.
-- ------------------------------------------------------------
alter table public.listings add column if not exists neighborhood text;

alter table public.listings drop constraint if exists listings_neighborhood_check;
alter table public.listings add constraint listings_neighborhood_check
  check (neighborhood is null or char_length(neighborhood) <= 80) not valid;

create index if not exists idx_listings_city_neighborhood on public.listings(city, neighborhood);

-- ------------------------------------------------------------
-- 2. MESAJLAŞMA
--
-- Eski sorunlar:
--  - Herkes herkese, herhangi bir ilan hakkında mesaj atabiliyordu.
--  - sender_username istemciden geliyordu (başkasının adıyla yazılabiliyordu).
--  - Okundu bilgisi yoktu; yeni mesaj fark edilmiyordu.
--  - Sohbet listesi için tüm mesajlar indiriliyordu.
-- ------------------------------------------------------------
alter table public.messages add column if not exists read_at timestamptz;

alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check
  check (char_length(btrim(content)) between 1 and 2000) not valid;

create index if not exists idx_messages_receiver_unread
  on public.messages(receiver_id) where read_at is null;
create index if not exists idx_messages_pair_time
  on public.messages(listing_id, sender_id, receiver_id, created_at desc);

-- Kim kiminle, hangi ilan hakkında yazışabilir?
--  - Herkes bir ilanın SAHİBİNE o ilan hakkında yazabilir (soru sorma).
--  - İlan sahibi yalnızca o ilan hakkında kendisine daha önce yazmış ya da
--    ilanı rezerve etmiş kişiye yazabilir.
--  - İki yabancı (ikisi de ilan sahibi değil) birbirine yazamaz.
create or replace function public.can_message(p_listing_id text, p_sender uuid, p_receiver uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select p_sender is not null and p_receiver is not null and p_sender <> p_receiver
    and exists (
      select 1 from public.listings l
      where l.id = p_listing_id
        and (
          l.owner_id = p_receiver
          or (
            l.owner_id = p_sender
            and (
              exists (select 1 from public.messages m
                      where m.listing_id = p_listing_id and m.sender_id = p_receiver and m.receiver_id = p_sender)
              or exists (select 1 from public.reservations r
                         where r.listing_id = p_listing_id and r.requester_id = p_receiver)
            )
          )
        )
    );
$$;
revoke execute on function public.can_message(text, uuid, uuid) from public, anon;
grant execute on function public.can_message(text, uuid, uuid) to authenticated;

drop policy if exists "Authenticated users can insert messages" on public.messages;
create policy "Authenticated users can insert messages"
  on public.messages for insert
  with check (
    auth.role() = 'authenticated'
    and auth.uid() = sender_id
    and public.can_message(listing_id, sender_id, receiver_id)
  );

-- Mesajlar istemciden değiştirilemez / silinemez (geçmiş korunur).
-- Okundu bilgisi yalnızca mark_conversation_read ile yazılır.
revoke update, delete on public.messages from anon, authenticated;

-- Gönderen adı ve zaman damgası sunucuda atanır; okundu alanı boş başlar.
create or replace function public.messages_before_insert()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    select username into new.sender_username from public.profiles where id = new.sender_id;
    new.created_at := now();
    new.read_at := null;
    new.content := btrim(new.content);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_messages_before_insert on public.messages;
create trigger trg_messages_before_insert
  before insert on public.messages
  for each row execute function public.messages_before_insert();

-- Bir sohbetteki (ilan + karşı taraf) bana gelen mesajları okundu yap.
create or replace function public.mark_conversation_read(p_listing_id text, p_other uuid)
returns integer
language sql
security definer
set search_path = public
as $$
  with updated as (
    update public.messages
       set read_at = now()
     where receiver_id = auth.uid()
       and sender_id = p_other
       and listing_id = p_listing_id
       and read_at is null
    returning 1
  )
  select count(*)::integer from updated;
$$;
revoke execute on function public.mark_conversation_read(text, uuid) from public, anon;
grant execute on function public.mark_conversation_read(text, uuid) to authenticated;

-- Sohbet listesi: her (ilan, karşı taraf) çifti için son mesaj, okunmamış sayısı
-- ve ikisi arasındaki son rezervasyonun durumu. Tek sorguda, yalnızca
-- çağıran kullanıcının sohbetleri.
create or replace function public.my_conversations()
returns table (
  listing_id text,
  other_id uuid,
  other_username text,
  listing_name text,
  listing_photo text,
  listing_status text,
  listing_owner_id uuid,
  last_content text,
  last_sender_id uuid,
  last_at timestamptz,
  unread_count integer,
  reservation_id uuid,
  reservation_status text
)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select m.listing_id, m.content, m.sender_id, m.created_at,
           case when m.sender_id = auth.uid() then m.receiver_id else m.sender_id end as other_id
    from public.messages m
    where auth.uid() in (m.sender_id, m.receiver_id)
  ),
  last_msg as (
    select distinct on (listing_id, other_id) listing_id, other_id, content, sender_id, created_at
    from mine
    order by listing_id, other_id, created_at desc
  ),
  unread as (
    select m.listing_id, m.sender_id as other_id, count(*)::integer as n
    from public.messages m
    where m.receiver_id = auth.uid() and m.read_at is null
    group by 1, 2
  )
  select lm.listing_id, lm.other_id, p.username, l.name, l.photo_url, l.status, l.owner_id,
         lm.content, lm.sender_id, lm.created_at, coalesce(u.n, 0),
         rs.id, rs.status
  from last_msg lm
  left join public.listings l on l.id = lm.listing_id
  left join public.profiles p on p.id = lm.other_id
  left join unread u on u.listing_id = lm.listing_id and u.other_id = lm.other_id
  left join lateral (
    select r.id, r.status from public.reservations r
    where r.listing_id = lm.listing_id
      and ((r.requester_id = lm.other_id and r.owner_id = auth.uid())
        or (r.requester_id = auth.uid() and r.owner_id = lm.other_id))
    order by r.created_at desc
    limit 1
  ) rs on true
  order by lm.created_at desc
  limit 300;
$$;
revoke execute on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

-- ------------------------------------------------------------
-- 3. CO₂e HESAPLAMA YÖNTEMİ (yiyecek türüne göre)
--
-- Kaynak: Poore, J. & Nemecek, T. (2018). Reducing food's environmental
-- impacts through producers and consumers. Science 360(6392), 987-992.
-- Değerler Our World in Data'nın yayımladığı "kg ürün başına sera gazı
-- emisyonu (kg CO₂e/kg)" verisidir (küresel ortalama, tedarik zinciri boyunca,
-- arazi kullanımı değişimi dahil, 2010 referans yılı):
--   https://ourworldindata.org/grapher/ghg-per-kg-poore
-- Carbon in Context (carbonincontext.org) da gıdalar için aynı kaynağı kullanır.
--
-- Varsayımlar (README'de de yazılı):
--  - Kurtarılan gıda, üretimi tekrar gerektirmeyen gıdadır; önlenen emisyon
--    = kurtarılan kg × o gıdanın üretim emisyonu. Çöp/metan etkisi EKLENMEZ
--    (muhafazakâr tahmin).
--  - Değerler küreseldir; Türkiye'ye özel kapsamlı bir veri seti yoktur.
--  - Sığır eti için Türkiye'de yaygın olan süt/kombine sürü değeri
--    (beef_dairy_herd) önerilir; besi sürüsü değeri ayrıca seçilebilir.
--  - Kaynağı olmayan türler (ör. "karışık / hazır yemek") için değer
--    girilmez (NULL); bu türler CO₂ toplamına katılmaz, kg toplamına katılır.
--  - Sıvılarda 1 L ≈ 1 kg kabul edilir.
-- ------------------------------------------------------------
create table if not exists public.emission_factors (
  food_type text primary key,
  category text not null,
  kg_co2e_per_kg numeric,
  source text,
  method_version text not null default 'poore-nemecek-2018-owid-v1'
);
alter table public.emission_factors enable row level security;
drop policy if exists "Emission factors are public" on public.emission_factors;
create policy "Emission factors are public" on public.emission_factors for select using (true);
revoke insert, update, delete on public.emission_factors from anon, authenticated;

insert into public.emission_factors (food_type, category, kg_co2e_per_kg, source) values
  ('tomatoes', 'Fruits & Vegetables', 2.09, 'Poore & Nemecek (2018), OWID: Tomatoes'),
  ('onions_leeks', 'Fruits & Vegetables', 0.50, 'Poore & Nemecek (2018), OWID: Onions & Leeks'),
  ('root_vegetables', 'Fruits & Vegetables', 0.43, 'Poore & Nemecek (2018), OWID: Root Vegetables'),
  ('potatoes', 'Fruits & Vegetables', 0.46, 'Poore & Nemecek (2018), OWID: Potatoes'),
  ('brassicas', 'Fruits & Vegetables', 0.51, 'Poore & Nemecek (2018), OWID: Brassicas'),
  ('other_vegetables', 'Fruits & Vegetables', 0.53, 'Poore & Nemecek (2018), OWID: Other Vegetables'),
  ('citrus', 'Fruits & Vegetables', 0.39, 'Poore & Nemecek (2018), OWID: Citrus Fruit'),
  ('bananas', 'Fruits & Vegetables', 0.86, 'Poore & Nemecek (2018), OWID: Bananas'),
  ('apples', 'Fruits & Vegetables', 0.43, 'Poore & Nemecek (2018), OWID: Apples'),
  ('berries_grapes', 'Fruits & Vegetables', 1.53, 'Poore & Nemecek (2018), OWID: Berries & Grapes'),
  ('other_fruit', 'Fruits & Vegetables', 1.05, 'Poore & Nemecek (2018), OWID: Other Fruit'),
  ('bread_wheat', 'Bread & Bakery', 1.57, 'Poore & Nemecek (2018), OWID: Wheat & Rye (Bread)'),
  ('milk', 'Dairy Products', 3.15, 'Poore & Nemecek (2018), OWID: Milk'),
  ('cheese', 'Dairy Products', 23.88, 'Poore & Nemecek (2018), OWID: Cheese'),
  ('eggs', 'Dairy Products', 4.67, 'Poore & Nemecek (2018), OWID: Eggs'),
  ('rice', 'Canned & Dry', 4.45, 'Poore & Nemecek (2018), OWID: Rice'),
  ('pulses', 'Canned & Dry', 1.79, 'Poore & Nemecek (2018), OWID: Other Pulses'),
  ('peas', 'Canned & Dry', 0.98, 'Poore & Nemecek (2018), OWID: Peas'),
  ('nuts', 'Canned & Dry', 0.43, 'Poore & Nemecek (2018), OWID: Nuts'),
  ('groundnuts', 'Canned & Dry', 3.23, 'Poore & Nemecek (2018), OWID: Groundnuts'),
  ('oatmeal', 'Canned & Dry', 2.48, 'Poore & Nemecek (2018), OWID: Oatmeal'),
  ('maize', 'Canned & Dry', 1.70, 'Poore & Nemecek (2018), OWID: Maize'),
  ('beet_sugar', 'Canned & Dry', 1.81, 'Poore & Nemecek (2018), OWID: Beet Sugar'),
  ('cane_sugar', 'Canned & Dry', 3.20, 'Poore & Nemecek (2018), OWID: Cane Sugar'),
  ('tofu', 'Canned & Dry', 3.16, 'Poore & Nemecek (2018), OWID: Tofu'),
  ('soy_milk', 'Canned & Dry', 0.98, 'Poore & Nemecek (2018), OWID: Soy milk'),
  ('coffee', 'Canned & Dry', 28.53, 'Poore & Nemecek (2018), OWID: Coffee'),
  ('dark_chocolate', 'Canned & Dry', 46.65, 'Poore & Nemecek (2018), OWID: Dark Chocolate'),
  ('poultry', 'Other', 9.87, 'Poore & Nemecek (2018), OWID: Poultry Meat'),
  ('pig_meat', 'Other', 12.31, 'Poore & Nemecek (2018), OWID: Pig Meat'),
  ('lamb', 'Other', 39.72, 'Poore & Nemecek (2018), OWID: Lamb & Mutton'),
  ('beef_dairy_herd', 'Other', 33.30, 'Poore & Nemecek (2018), OWID: Beef (dairy herd)'),
  ('beef_beef_herd', 'Other', 99.48, 'Poore & Nemecek (2018), OWID: Beef (beef herd)'),
  ('fish_farmed', 'Other', 13.63, 'Poore & Nemecek (2018), OWID: Fish (farmed)'),
  ('prawns_farmed', 'Other', 26.87, 'Poore & Nemecek (2018), OWID: Prawns (farmed)'),
  ('mixed_meal', 'Other', null, null)
on conflict (food_type) do update
  set category = excluded.category,
      kg_co2e_per_kg = excluded.kg_co2e_per_kg,
      source = excluded.source;

-- Eski 5 kategori için, türü seçilmemiş ilanlarda kullanılacak varsayılan tür.
create or replace function public.default_food_type(p_category text)
returns text
language sql
immutable
as $$
  select case p_category
    when 'Fruits & Vegetables' then 'other_vegetables'
    when 'Bread & Bakery' then 'bread_wheat'
    when 'Dairy Products' then 'milk'
    when 'Canned & Dry' then 'pulses'
    else 'mixed_meal'
  end;
$$;

-- İlan alanları: yiyecek türü, ağırlık, ilan sahibinin beyan ettiği tahmini değer.
alter table public.listings
  add column if not exists food_type text references public.emission_factors(food_type),
  add column if not exists weight_kg numeric,
  add column if not exists estimated_value_try numeric;

alter table public.listings drop constraint if exists listings_weight_check;
alter table public.listings add constraint listings_weight_check
  check (weight_kg is null or (weight_kg > 0 and weight_kg <= 1000)) not valid;
alter table public.listings drop constraint if exists listings_value_check;
alter table public.listings add constraint listings_value_check
  check (estimated_value_try is null or (estimated_value_try >= 0 and estimated_value_try <= 1000000)) not valid;

-- Eski ilanlar: ağırlık ayrı saklanmıyordu, eski formülle (CO₂ = katsayı × kg)
-- carbon_value'dan geri hesaplanır. Eski katsayılar: Meyve&Sebze 0.8, Ekmek 1.2,
-- Süt 2.8, Kuru 1.0, Diğer 1.5.
update public.listings
   set weight_kg = round(carbon_value / case category
         when 'Fruits & Vegetables' then 0.8 when 'Bread & Bakery' then 1.2
         when 'Dairy Products' then 2.8 when 'Canned & Dry' then 1.0 else 1.5 end, 2)
 where weight_kg is null and coalesce(carbon_value, 0) > 0;

-- İlanın CO₂ TAHMİNİ (kartta gösterilen) artık sunucuda, aynı tablodan hesaplanır.
create or replace function public.listings_compute_impact()
returns trigger
language plpgsql
as $$
declare
  v_factor numeric;
begin
  if new.food_type is null or (select category from public.emission_factors where food_type = new.food_type) is distinct from new.category then
    -- Tür seçilmediyse veya kategoriyle uyuşmuyorsa kategorinin varsayılan türü.
    new.food_type := public.default_food_type(new.category);
  end if;
  select kg_co2e_per_kg into v_factor from public.emission_factors where food_type = new.food_type;
  new.carbon_value := case when v_factor is null or new.weight_kg is null then 0
                           else round(new.weight_kg * v_factor, 2) end;
  return new;
end;
$$;
drop trigger if exists trg_listings_compute_impact on public.listings;
create trigger trg_listings_compute_impact
  before insert or update of food_type, weight_kg, category on public.listings
  for each row execute function public.listings_compute_impact();

-- ------------------------------------------------------------
-- 4. HESAP TÜRÜ (bireysel / işletme / yardım kuruluşu)
-- Kullanıcının kendi beyanıdır (doğrulama yapılmaz). Ana sayfadaki
-- "katılan işletme sayısı" ve mahalle ekranındaki etiketler bunu kullanır.
-- ------------------------------------------------------------
alter table public.profiles add column if not exists account_type text not null default 'individual';
alter table public.profiles drop constraint if exists profiles_account_type_check;
alter table public.profiles add constraint profiles_account_type_check
  check (account_type in ('individual', 'business', 'charity'));
grant update (account_type) on public.profiles to authenticated;

-- ------------------------------------------------------------
-- 5. REZERVASYON ANLIK KAYDI, PUAN DEFTERİ, İŞLEM DEĞERLENDİRMESİ, UNVANLAR
-- ------------------------------------------------------------

-- 5.1 Teslimat tamamlandığı anda etki değerleri rezervasyona KOPYALANIR.
-- İstatistikler yalnızca bu kopyalardan toplanır; ilan sonradan düzenlense,
-- silinse ya da katsayılar güncellense bile geçmiş rakamlar değişmez.
alter table public.reservations
  add column if not exists weight_kg numeric,
  add column if not exists co2e_kg numeric,
  add column if not exists value_try numeric,
  add column if not exists food_type text,
  add column if not exists neighborhood text,
  add column if not exists method_version text,
  add column if not exists bulk_request_id uuid;

create index if not exists idx_reservations_completed on public.reservations(status, completed_at) where status = 'completed';

-- 005'ten önce tamamlanmış işlemler: o gün gösterilen CO₂ değeri korunur.
update public.reservations r
   set weight_kg = l.weight_kg,
       co2e_kg = coalesce(l.carbon_value, 0),
       value_try = null,
       food_type = l.food_type,
       neighborhood = l.neighborhood,
       method_version = 'legacy-category-v0'
  from public.listings l
 where r.listing_id = l.id and r.status = 'completed' and r.method_version is null;

-- 5.2 Puan defteri: her puan bir olaydır ve (kullanıcı, neden, işlem) başına
-- en fazla BİR kez yazılabilir. profiles.score bu defterin toplamıdır.
create table if not exists public.score_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('legacy', 'donation_completed', 'pickup_completed', 'review_received')),
  reservation_id uuid references public.reservations(id) on delete set null,
  points integer not null,
  created_at timestamptz not null default now()
);
create unique index if not exists uniq_score_event
  on public.score_events(user_id, reason, coalesce(reservation_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.score_events enable row level security;
drop policy if exists "Users see own score events" on public.score_events;
create policy "Users see own score events" on public.score_events for select using (auth.uid() = user_id);
revoke insert, update, delete on public.score_events from anon, authenticated;

-- Mevcut puanlar kaybolmasın: bugünkü puan "eski puan" olayı olarak deftere girer (bir kez).
insert into public.score_events (user_id, reason, points)
select id, 'legacy', score from public.profiles where score > 0
on conflict do nothing;

create or replace function public.recompute_score(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles
     set score = greatest(0, coalesce((select sum(points) from public.score_events where user_id = p_user), 0))
   where id = p_user;
$$;

create or replace function public.add_score_event(p_user uuid, p_reason text, p_reservation uuid, p_points integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.score_events (user_id, reason, reservation_id, points)
  values (p_user, p_reason, p_reservation, p_points)
  on conflict do nothing;  -- aynı işlemden ikinci kez puan YOK
  perform public.recompute_score(p_user);
end;
$$;

-- 5.3 İşlem değerlendirmesi: yalnızca TAMAMLANMIŞ bir işlemin iki tarafı,
-- birbirini bir kez (1-5 yıldız) değerlendirebilir. Herkese açık ilan
-- yorumlarının (reviews tablosu) yerini alır; o tablo yerinde bırakıldı.
create table if not exists public.transaction_reviews (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  rater_id uuid not null references public.profiles(id) on delete cascade,
  ratee_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (reservation_id, rater_id),
  check (rater_id <> ratee_id)
);
alter table public.transaction_reviews enable row level security;
drop policy if exists "Parties see their reviews" on public.transaction_reviews;
create policy "Parties see their reviews" on public.transaction_reviews
  for select using (auth.uid() in (rater_id, ratee_id));
revoke insert, update, delete on public.transaction_reviews from anon, authenticated;

-- 5.4 Unvanlar
create table if not exists public.user_badges (
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null check (badge_key in ('first_donation', 'philanthropist', 'food_rescuer', 'neighborhood_hero', 'trusted_user')),
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_key)
);
alter table public.user_badges enable row level security;
drop policy if exists "Badges are public" on public.user_badges;
create policy "Badges are public" on public.user_badges for select using (true);
revoke insert, update, delete on public.user_badges from anon, authenticated;

-- Unvan koşulları (yalnızca tamamlanmış işlemler sayılır; kazanılan unvan kalıcıdır):
--  first_donation    İlk Bağış          : ilan sahibi olarak ≥ 1 tamamlanmış bağış
--  philanthropist    Hayırsever         : ilan sahibi olarak ≥ 10 tamamlanmış bağış
--  food_rescuer      Gıda Kurtarıcısı   : verdiği + aldığı toplam ≥ 50 kg gıda
--  neighborhood_hero Mahalle Kahramanı  : aynı mahallede ≥ 5 tamamlanmış bağış
--  trusted_user      Güvenilir Kullanıcı: ≥ 5 tamamlanmış işlem, ≥ 3 değerlendirme
--                                         ve ortalama ≥ 4, kendi iptal ettiği
--                                         onaylı rezervasyon sayısı ≤ işlem/5
create or replace function public.award_badges(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_donations integer;
  v_completed integer;
  v_kg numeric;
  v_best_hood integer;
  v_rating_count integer;
  v_rating_avg numeric;
  v_self_cancel integer;
begin
  select count(*) filter (where owner_id = p_user),
         count(*),
         coalesce(sum(weight_kg), 0)
    into v_donations, v_completed, v_kg
    from public.reservations
   where status = 'completed' and p_user in (owner_id, requester_id);

  select coalesce(max(n), 0) into v_best_hood from (
    select count(*) as n from public.reservations
     where status = 'completed' and owner_id = p_user and coalesce(neighborhood, '') <> ''
     group by lower(neighborhood)
  ) t;

  select count(*), avg(rating) into v_rating_count, v_rating_avg
    from public.transaction_reviews where ratee_id = p_user;

  select count(*) into v_self_cancel from public.reservations
   where status = 'cancelled' and cancelled_by = p_user;

  if v_donations >= 1 then
    insert into public.user_badges(user_id, badge_key) values (p_user, 'first_donation') on conflict do nothing;
  end if;
  if v_donations >= 10 then
    insert into public.user_badges(user_id, badge_key) values (p_user, 'philanthropist') on conflict do nothing;
  end if;
  if v_kg >= 50 then
    insert into public.user_badges(user_id, badge_key) values (p_user, 'food_rescuer') on conflict do nothing;
  end if;
  if v_best_hood >= 5 then
    insert into public.user_badges(user_id, badge_key) values (p_user, 'neighborhood_hero') on conflict do nothing;
  end if;
  if v_completed >= 5 and v_rating_count >= 3 and v_rating_avg >= 4 and v_self_cancel * 5 <= v_completed then
    insert into public.user_badges(user_id, badge_key) values (p_user, 'trusted_user') on conflict do nothing;
  end if;
end;
$$;

-- 5.5 Teslimat onayı (004'teki fonksiyonun yerine geçer).
-- İki onay tamamlanınca: rezervasyon 'completed', ilan 'delivered', etki
-- değerleri kopyalanır, puanlar deftere yazılır, unvanlar kontrol edilir.
create or replace function public.confirm_handover(p_reservation_id uuid)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.reservations%rowtype;
  v_listing public.listings%rowtype;
  v_factor numeric;
  v_method text;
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
    select * into v_listing from public.listings where id = v_res.listing_id;
    select kg_co2e_per_kg, method_version into v_factor, v_method
      from public.emission_factors where food_type = v_listing.food_type;

    update public.reservations
       set status = 'completed', completed_at = now(), updated_at = now(),
           weight_kg = v_listing.weight_kg,
           co2e_kg = case when v_factor is null or v_listing.weight_kg is null then 0
                          else round(v_listing.weight_kg * v_factor, 2) end,
           value_try = v_listing.estimated_value_try,
           food_type = v_listing.food_type,
           neighborhood = v_listing.neighborhood,
           method_version = coalesce(v_method, 'poore-nemecek-2018-owid-v1')
     where id = p_reservation_id
    returning * into v_res;

    update public.listings
       set status = 'delivered', delivered_at = now(), updated_at = now()
     where id = v_res.listing_id;

    perform public.add_score_event(v_res.owner_id, 'donation_completed', v_res.id, 10);
    perform public.add_score_event(v_res.requester_id, 'pickup_completed', v_res.id, 5);
    perform public.award_badges(v_res.owner_id);
    perform public.award_badges(v_res.requester_id);
  end if;

  return v_res;
end;
$$;

-- 5.6 İşlemi değerlendir. Puan etkisi (değerlendirilen kişiye, işlem başına bir kez):
--   5★ +3, 4★ +1, 3★ 0, 2★ -1, 1★ -2   (toplam puan 0'ın altına inmez)
create or replace function public.review_transaction(p_reservation_id uuid, p_rating integer, p_comment text default null)
returns public.transaction_reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res public.reservations%rowtype;
  v_ratee uuid;
  v_row public.transaction_reviews%rowtype;
begin
  select * into v_res from public.reservations where id = p_reservation_id;
  if not found or v_uid is null or v_uid not in (v_res.owner_id, v_res.requester_id) then
    raise exception 'GP_NOT_FOUND';
  end if;
  if v_res.status <> 'completed' then
    raise exception 'GP_NOT_COMPLETED';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'GP_INVALID_RATING';
  end if;
  v_ratee := case when v_uid = v_res.owner_id then v_res.requester_id else v_res.owner_id end;

  insert into public.transaction_reviews (reservation_id, rater_id, ratee_id, rating, comment)
  values (p_reservation_id, v_uid, v_ratee, p_rating, nullif(btrim(p_comment), ''))
  on conflict (reservation_id, rater_id) do nothing
  returning * into v_row;
  if v_row.id is null then
    raise exception 'GP_ALREADY_REVIEWED';
  end if;

  perform public.add_score_event(v_ratee, 'review_received', p_reservation_id,
    case p_rating when 5 then 3 when 4 then 1 when 3 then 0 when 2 then -1 else -2 end);
  perform public.award_badges(v_ratee);
  return v_row;
end;
$$;

-- 5.7 Bir kullanıcının herkese açık etki özeti (profil). Yalnızca toplamlar döner.
create or replace function public.user_impact(p_user uuid)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'donations', count(*) filter (where owner_id = p_user),
    'pickups', count(*) filter (where requester_id = p_user),
    'kg_given', coalesce(sum(weight_kg) filter (where owner_id = p_user), 0),
    'kg_received', coalesce(sum(weight_kg) filter (where requester_id = p_user), 0),
    'co2e_given', coalesce(sum(co2e_kg) filter (where owner_id = p_user), 0),
    'co2e_received', coalesce(sum(co2e_kg) filter (where requester_id = p_user), 0),
    'rating_avg', (select round(avg(rating), 2) from public.transaction_reviews where ratee_id = p_user),
    'rating_count', (select count(*) from public.transaction_reviews where ratee_id = p_user)
  )
  from public.reservations
  where status = 'completed' and p_user in (owner_id, requester_id);
$$;

-- 5.8 Ana sayfa istatistikleri (004'teki get_public_stats yerine).
-- Etki rakamları YALNIZCA tamamlanmış işlemlerin anlık kayıtlarından toplanır.
create or replace function public.get_public_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  with done as (
    select * from public.reservations where status = 'completed'
  )
  select json_build_object(
    'completed_count', (select count(*) from done),
    'rescued_kg', (select coalesce(sum(weight_kg), 0) from done),
    'co2e_kg', (select coalesce(sum(co2e_kg), 0) from done),
    'value_try', (select coalesce(sum(value_try), 0) from done),
    'value_count', (select count(*) from done where value_try is not null),
    'business_count', (select count(*) from public.profiles where account_type = 'business'),
    'charity_count', (select count(*) from public.profiles where account_type = 'charity'),
    'active_listings', (select count(*) from public.listings where status = 'available' and expiry_date >= current_date),
    'top_users', coalesce((
      select json_agg(t) from (
        select username, score from public.profiles where score > 0 order by score desc, username limit 5
      ) t), '[]'::json)
  );
$$;

-- ------------------------------------------------------------
-- 6. MAHALLE BAZLI LİSTELEME VE TOPLU TALEP
-- ------------------------------------------------------------

-- Bir şehirdeki mahalleler: aktif ilan sayısı ve ilan veren farklı kişi/işletme sayısı.
create or replace function public.neighborhood_overview(p_city text)
returns table (neighborhood text, active_count integer, owner_count integer, business_count integer)
language sql
stable
security definer
set search_path = public
as $$
  select l.neighborhood,
         count(*)::integer,
         count(distinct l.owner_id)::integer,
         count(distinct l.owner_id) filter (where p.account_type = 'business')::integer
  from public.listings l
  left join public.profiles p on p.id = l.owner_id
  where l.city = p_city
    and coalesce(l.neighborhood, '') <> ''
    and l.status = 'available'
    and l.expiry_date >= current_date
  group by l.neighborhood
  order by count(*) desc, l.neighborhood
  limit 200;
$$;

-- Aktif ilanı olan şehirler (mahalle ekranındaki şehir seçimi için).
create or replace function public.cities_with_listings()
returns table (country text, city text, active_count integer)
language sql
stable
security definer
set search_path = public
as $$
  select country, city, count(*)::integer
  from public.listings
  where status = 'available' and expiry_date >= current_date
  group by country, city
  order by count(*) desc, city
  limit 200;
$$;

-- Toplu talep (yalnızca "yardım kuruluşu" hesapları): birden fazla ilan için tek seferde rezervasyon talebi.
-- Her ilan için ayrı bir 'pending' rezervasyon açılır (ilan sahipleri ayrı
-- ayrı onaylar); hepsi aynı bulk_request_id ile işaretlenir. Müsait olmayan
-- ilanlar atlanır ve sonuçta nedeni bildirilir. İlanlar sabit bir sırayla
-- kilitlenir (kilitlenme/deadlock önlemi). En fazla 20 ilan.
create or replace function public.reserve_listings_bulk(p_listing_ids text[], p_note text default null)
returns table (listing_id text, result text, reservation_id uuid)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_bulk uuid := gen_random_uuid();
  v_id text;
  v_listing public.listings%rowtype;
  v_res_id uuid;
begin
  if v_uid is null then
    raise exception 'GP_AUTH_REQUIRED';
  end if;
  -- Toplu talep yardım kuruluşları içindir (hesap türü beyanı). Bireysel
  -- kullanıcılar ilanları tek tek talep eder.
  if not exists (select 1 from public.profiles where id = v_uid and account_type = 'charity') then
    raise exception 'GP_CHARITY_ONLY';
  end if;
  if p_listing_ids is null or cardinality(p_listing_ids) = 0 then
    raise exception 'GP_EMPTY_REQUEST';
  end if;
  if cardinality(p_listing_ids) > 20 then
    raise exception 'GP_TOO_MANY';
  end if;

  for v_id in select distinct x from unnest(p_listing_ids) as x order by x loop
    select * into v_listing from public.listings where id = v_id for update;
    if not found then
      listing_id := v_id; result := 'not_found'; reservation_id := null; return next; continue;
    end if;
    if v_listing.owner_id = v_uid then
      listing_id := v_id; result := 'own_listing'; reservation_id := null; return next; continue;
    end if;
    if v_listing.expiry_date < current_date then
      listing_id := v_id; result := 'expired'; reservation_id := null; return next; continue;
    end if;
    if v_listing.status <> 'available' then
      listing_id := v_id; result := 'not_available'; reservation_id := null; return next; continue;
    end if;

    insert into public.reservations (listing_id, requester_id, owner_id, status, note, bulk_request_id)
    values (v_id, v_uid, v_listing.owner_id, 'pending', nullif(btrim(p_note), ''), v_bulk)
    returning id into v_res_id;

    update public.listings
       set status = 'reserved', reserved_by_id = v_uid, reserved_at = now(), updated_at = now()
     where id = v_id;

    listing_id := v_id; result := 'reserved'; reservation_id := v_res_id; return next;
  end loop;
end;
$$;

-- Yetkiler
revoke execute on function public.recompute_score(uuid) from public, anon, authenticated;
revoke execute on function public.add_score_event(uuid, text, uuid, integer) from public, anon, authenticated;
revoke execute on function public.award_badges(uuid) from public, anon, authenticated;
revoke execute on function public.confirm_handover(uuid) from public, anon;
revoke execute on function public.review_transaction(uuid, integer, text) from public, anon;
revoke execute on function public.reserve_listings_bulk(text[], text) from public, anon;
revoke execute on function public.get_public_stats() from public;
revoke execute on function public.user_impact(uuid) from public;
revoke execute on function public.neighborhood_overview(text) from public;
revoke execute on function public.cities_with_listings() from public;
grant execute on function public.confirm_handover(uuid) to authenticated;
grant execute on function public.review_transaction(uuid, integer, text) to authenticated;
grant execute on function public.reserve_listings_bulk(text[], text) to authenticated;
grant execute on function public.get_public_stats() to anon, authenticated;
grant execute on function public.user_impact(uuid) to anon, authenticated;
grant execute on function public.neighborhood_overview(text) to anon, authenticated;
grant execute on function public.cities_with_listings() to anon, authenticated;

-- Türü olmayan eski ilanlara kategorinin varsayılan türünü ata; tetikleyici
-- CO₂ tahminini yeni yöntemle yeniden hesaplar. Bu, tamamlanmış işlemlerin
-- anlık kayıtları (5.1) alındıktan SONRA yapılır; geçmiş rakamlar değişmez.
update public.listings set food_type = public.default_food_type(category) where food_type is null;

-- Mevcut tamamlanmış işlemler için unvanları bir kez hesapla.
do $$
declare r record;
begin
  for r in select distinct u from (
    select owner_id as u from public.reservations where status = 'completed'
    union select requester_id from public.reservations where status = 'completed'
  ) t loop
    perform public.award_badges(r.u);
  end loop;
end $$;


commit;
