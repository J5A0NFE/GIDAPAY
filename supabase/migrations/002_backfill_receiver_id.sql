-- Run only if messages existed before receiver_id was added
-- Backfill receiver from listing owner, then enforce NOT NULL

update public.messages m
set receiver_id = l.owner_id
from public.listings l
where m.listing_id = l.id
  and m.receiver_id is null;

-- Only run if no NULLs remain:
-- alter table public.messages alter column receiver_id set not null;
