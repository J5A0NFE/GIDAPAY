// Çalıştırma: cd supabase/tests && npm install && npm test
// GıdaPay veritabanı testi: Supabase'in auth/storage/rol yapısının minimal bir
// taklidi üzerinde tüm migration'ları çalıştırır ve güvenlik + eşzamanlılık
// senaryolarını doğrular.
import EmbeddedPostgres from "embedded-postgres"
import pg from "pg"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const REPO = process.argv[2]
const DIR = path.join(os.tmpdir(), "gidapay-dbtest-" + Date.now())
const db = new EmbeddedPostgres({ databaseDir: DIR, user: "postgres", password: "pw", port: 54329, persistent: false, onLog: () => {}, onError: () => {} })
await db.initialise()
await db.start()
const cfg = { host: "localhost", port: 54329, user: "postgres", password: "pw", database: "postgres" }
const admin = new pg.Client(cfg)
await admin.connect()
// Beklenmeyen bir hatada da sunucu kapansın (port açık kalmasın).
process.on("uncaughtException", async (e) => { console.error("HATA:", e?.message ?? e); try { await db.stop() } catch {} ; process.exit(1) })
process.on("unhandledRejection", async (e) => { console.error("HATA:", e?.message ?? e); try { await db.stop() } catch {} ; process.exit(1) })

let pass = 0, fail = 0
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log("  ✓", name) } else { fail++; console.log("  ✗", name, extra) }
}

const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
grant execute on all functions in schema auth to anon, authenticated;
create schema storage; grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid default auth.uid());
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
grant execute on function storage.foldername(text) to anon, authenticated;
create publication supabase_realtime;
`
await admin.query(STUB)

const sql = (f) => fs.readFileSync(path.join(REPO, "supabase", f), "utf8")
const run = async (name, text) => {
  try { await admin.query(text); ok(`SQL çalıştı: ${name}`, true) }
  catch (e) { ok(`SQL çalıştı: ${name}`, false, e.message); throw e }
}

console.log("\n1) Eski migration'lar (mevcut kurulum durumu)")
await run("schema.sql", sql("schema.sql"))
await run("001", sql("migrations/001_reviews_messages_rls.sql"))
await run("002", sql("migrations/002_backfill_receiver_id.sql"))
await run("003", sql("migrations/003_reserved_by_and_dm.sql"))
await run("storage.sql", sql("storage.sql"))

// 004 ÖNCESİ eski veri: A'nın biri müsait, biri B tarafından rezerve edilmiş ilanı.
const A = "aaaaaaaa-0000-0000-0000-000000000001"
const B = "bbbbbbbb-0000-0000-0000-000000000002"
const C = "cccccccc-0000-0000-0000-000000000003"
const X = "dddddddd-0000-0000-0000-000000000004" // ilgisiz kullanıcı
await admin.query(`insert into auth.users(id,email) values ('${A}','a@x.com'),('${B}','b@x.com'),('${C}','c@x.com'),('${X}','x@x.com')`)
await admin.query(`insert into public.profiles(id,username,score) values ('${A}','alice',0),('${B}','bob',0),('${C}','carol',0),('${X}','xavier',0)`)
await admin.query(`insert into public.listings(id,name,category,country,city,expiry_date,status,owner_id,owner_username,lat,lng,reserved_by_id)
  values ('legacy_res','Eski','Other','Turkey','Ankara', current_date + 3, 'reserved', '${A}', 'alice', 39.925533, 32.866287, '${B}'),
         ('legacy_av','Eski2','Other','Turkey','Ankara', current_date + 3, 'available', '${A}', 'alice', 39.9, 32.8, null)`)

console.log("\n2) 004 migration")
await run("004 (ilk)", sql("migrations/004_core_flow.sql"))
await run("004 (tekrar — idempotent)", sql("migrations/004_core_flow.sql"))
// 005 ve sonrası: sırayla, her biri iki kez (tekrar çalıştırılabilirlik).
const later = fs.readdirSync(path.join(REPO, "supabase/migrations")).filter((f) => /^0(0[5-9]|[1-9]\d)_.*\.sql$/.test(f)).sort()
for (const f of later) {
  await run(`${f} (ilk)`, sql(`migrations/${f}`))
  await run(`${f} (tekrar)`, sql(`migrations/${f}`))
}

let r = await admin.query(`select * from public.reservations where listing_id='legacy_res'`)
ok("eski rezerve ilan için 'confirmed' rezervasyon oluştu (tekrar çalıştırmada çoğalmadı)", r.rows.length === 1 && r.rows[0].status === "confirmed")
r = await admin.query(`select lat,lng from public.listings where id='legacy_res'`)
ok("eski koordinatlar 3 ondalığa yuvarlandı", r.rows[0].lat === 39.926 && r.rows[0].lng === 32.866, JSON.stringify(r.rows[0]))

// Kullanıcı adına SQL çalıştıran yardımcı (PostgREST'in yaptığı gibi rol + JWT claim).
async function as(uid, text, params = [], client = admin) {
  await client.query("begin")
  try {
    await client.query(`set local role ${uid ? "authenticated" : "anon"}`)
    await client.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role', $2, true)`, [uid ?? "", uid ? "authenticated" : "anon"])
    const res = await client.query(text, params)
    await client.query("commit")
    return res
  } catch (e) {
    await client.query("rollback")
    throw e
  }
}
const err = async (fn) => { try { await fn(); return null } catch (e) { return e.message } }

console.log("\n3) Kayıt / profil")
const N = "eeeeeeee-0000-0000-0000-000000000005"
await admin.query(`insert into auth.users(id,email,raw_user_meta_data) values ('${N}','new@x.com','{"username":"yeni_kullanici"}')`)
r = await admin.query(`select username, score from public.profiles where id='${N}'`)
ok("yeni kullanıcıda profil tetikleyiciyle oluştu (signUp kullanıcı adıyla)", r.rows[0]?.username === "yeni_kullanici" && r.rows[0].score === 0)
let e = await err(() => as(A, `update public.profiles set score = 9999 where id = '${A}'`))
ok("kullanıcı kendi puanını değiştiremez", e?.includes("permission denied"), e)
e = await err(() => as(A, `insert into public.profiles(id, username, score) values ('${N}', 'hack', 50) on conflict (id) do update set score = 50`))
ok("upsert ile puan yazılamaz", e?.includes("permission denied"), e)
await as(A, `update public.profiles set username = 'alice2' where id = '${A}'`)
r = await as(A, `update public.profiles set username = 'pwned' where id = '${B}' returning id`)
ok("kullanıcı adı güncellenebilir, başkasınınki güncellenemez", r.rowCount === 0)
await as(A, `insert into public.profiles(id, username) values ('${A}', 'alice') on conflict (id) do update set id = excluded.id, username = excluded.username`)
ok("uygulamanın upsertProfile çağrısı (id, username) çalışıyor", true)

console.log("\n4) İlan oluşturma / yetki")
await as(A, `insert into public.listings(id,name,category,country,city,expiry_date,owner_id,lat,lng,status,owner_username,description,quantity,unit,storage_conditions)
  values ('L1','Domates','Fruits & Vegetables','Turkey','İstanbul', current_date + 2, '${A}', 41.0082376, 28.9783589, 'delivered', 'sahte', 'taze', 2, 'kg', 'fridge')`)
r = await admin.query(`select status, owner_username, lat, lng from public.listings where id='L1'`)
ok("istemcinin gönderdiği status yok sayıldı → available", r.rows[0].status === "available")
ok("owner_username profilden alındı (sahte ad engellendi)", r.rows[0].owner_username === "alice")
ok("konum ~100 m'ye yuvarlandı", r.rows[0].lat === 41.008 && r.rows[0].lng === 28.978)
e = await err(() => as(B, `insert into public.listings(id,name,category,country,city,expiry_date,owner_id) values ('L_spoof','x','Other','T','C', current_date+1, '${A}')`))
ok("başkası adına ilan açılamaz (RLS)", e?.includes("row-level security"), e)
e = await err(() => as(A, `insert into public.listings(id,name,category,country,city,expiry_date,owner_id,unit) values ('L_bad','x','Other','T','C', current_date+1, '${A}', 'ton')`))
ok("geçersiz birim reddedildi", e?.includes("listings_unit_check"), e)
e = await err(() => as(A, `insert into public.listings(id,name,category,country,city,expiry_date,owner_id) values ('L_old','x','Other','T','C', current_date-1, '${A}')`))
ok("geçmiş tarihli ilan açılamaz", e?.includes("GP_EXPIRED"), e)

r = await as(B, `update public.listings set name = 'hacked' where id = 'L1' returning id`)
ok("başkasının ilanı düzenlenemez (003'teki açık kapandı)", r.rowCount === 0)
r = await as(B, `delete from public.listings where id = 'L1' returning id`)
ok("başkasının ilanı silinemez", r.rowCount === 0)
e = await err(() => as(A, `update public.listings set status = 'reserved' where id = 'L1'`))
ok("sahibi durumu doğrudan 'reserved' yapamaz", e?.includes("GP_INVALID_STATUS_TRANSITION"), e)
e = await err(() => as(A, `update public.listings set reserved_by_id = '${B}' where id = 'L1'`))
ok("reserved_by_id istemciden yazılamaz", e?.includes("GP_FORBIDDEN_FIELD"), e)
await as(A, `update public.listings set description = 'çok taze', quantity = 3 where id = 'L1'`)
ok("sahibi aktif ilanını düzenleyebilir", true)

console.log("\n5) Rezervasyon — çift rezervasyon koruması")
e = await err(() => as(A, `select public.reserve_listing('L1')`))
ok("kendi ilanını rezerve edemez", e?.includes("GP_OWN_LISTING"), e)
e = await err(() => as(null, `select public.reserve_listing('L1')`))
ok("giriş yapmamış kullanıcı RPC çağıramaz", e?.includes("permission denied"), e)
e = await err(() => as(B, `insert into public.reservations(listing_id, requester_id, owner_id) values ('L1', '${B}', '${A}')`))
ok("reservations tablosuna doğrudan yazılamaz", e?.includes("permission denied"), e)

// Eşzamanlı istek: iki ayrı bağlantı aynı ilanı aynı anda rezerve etmeye çalışır.
const c1 = new pg.Client(cfg), c2 = new pg.Client(cfg)
await c1.connect(); await c2.connect()
const begin = async (c, uid) => {
  await c.query("begin"); await c.query("set local role authenticated")
  await c.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claim.role','authenticated', true)`, [uid])
}
await begin(c1, B); await begin(c2, C)
await c1.query(`select public.reserve_listing('L1', 'akşam alırım')`) // satır kilidi B'de
let c2done = false
const p2 = c2.query(`select public.reserve_listing('L1')`).then(() => "ok", (x) => x.message).finally(() => { c2done = true })
await new Promise((res) => setTimeout(res, 400))
ok("ikinci istek birinci bitene kadar bekledi (satır kilidi)", !c2done)
await c1.query("commit")
const res2 = await p2
await c2.query("rollback")
ok("ikinci istek GP_NOT_AVAILABLE ile reddedildi", res2.includes?.("GP_NOT_AVAILABLE"), res2)
r = await admin.query(`select count(*)::int n from public.reservations where listing_id='L1' and status in ('pending','confirmed')`)
ok("ilan için yalnızca 1 aktif rezervasyon var", r.rows[0].n === 1)
r = await admin.query(`select status, reserved_by_id from public.listings where id='L1'`)
ok("ilan 'reserved' oldu, rezerve eden B", r.rows[0].status === "reserved" && r.rows[0].reserved_by_id === B)
e = await err(() => admin.query(`insert into public.reservations(listing_id, requester_id, owner_id, status) values ('L1', '${C}', '${A}', 'pending')`))
ok("benzersiz indeks: RPC atlansa bile 2. aktif rezervasyon eklenemez", e?.includes("uniq_active_reservation_per_listing"), e)

const resId = (await admin.query(`select id from public.reservations where listing_id='L1' and status='pending'`)).rows[0].id
e = await err(() => as(A, `update public.listings set name = 'x' where id = 'L1'`))
ok("rezerve ilan düzenlenemez", e?.includes("GP_LISTING_LOCKED"), e)
r = await as(A, `delete from public.listings where id = 'L1' returning id`)
ok("rezerve ilan silinemez", r.rowCount === 0)

console.log("\n6) Görünürlük (RLS)")
r = await as(X, `select * from public.reservations`)
ok("ilgisiz kullanıcı hiçbir rezervasyonu göremez", r.rowCount === 0)
r = await as(B, `select * from public.reservations where listing_id = 'L1'`)
ok("alıcı kendi rezervasyonunu görür", r.rowCount === 1)
r = await as(A, `select * from public.reservations where listing_id = 'L1'`)
ok("ilan sahibi gelen talebi görür", r.rowCount === 1)
r = await as(A, `select r.*, l.name from public.reservations r join public.listings l on l.id = r.listing_id
  join public.profiles p1 on p1.id = r.requester_id join public.profiles p2 on p2.id = r.owner_id`)
ok("uygulamanın ilişkili sorgusu (ilan + iki profil) çalışıyor", r.rowCount >= 1)

console.log("\n7) Onay ve iki taraflı teslimat")
e = await err(() => as(B, `select public.confirm_reservation('${resId}')`))
ok("alıcı rezervasyonu kendisi onaylayamaz", e?.includes("GP_FORBIDDEN"), e)
e = await err(() => as(X, `select public.confirm_reservation('${resId}')`))
ok("ilgisiz kullanıcı onaylayamaz", e?.includes("GP_NOT_FOUND"), e)
e = await err(() => as(A, `select public.confirm_handover('${resId}')`))
ok("onaylanmadan teslimat onayı verilemez", e?.includes("GP_INVALID_STATUS_TRANSITION"), e)
await as(A, `select public.confirm_reservation('${resId}')`)
r = await admin.query(`select status from public.reservations where id='${resId}'`)
ok("ilan sahibi onayladı → confirmed", r.rows[0].status === "confirmed")
e = await err(() => as(X, `select public.confirm_handover('${resId}')`))
ok("ilgisiz kullanıcı teslimatı onaylayamaz", e?.includes("GP_NOT_FOUND"), e)
await as(A, `select public.confirm_handover('${resId}')`)
await as(A, `select public.confirm_handover('${resId}')`) // ikinci kez: değişiklik yok
e = await err(() => as(B, `select public.cancel_reservation('${resId}')`))
ok("teslimat onayı başladıktan sonra alıcı iptal edemez", e?.includes("GP_HANDOVER_STARTED"), e)
r = await admin.query(`select status, owner_confirmed_at is not null o, requester_confirmed_at is not null q from public.reservations where id='${resId}'`)
ok("sahibin onayı yalnızca kendi alanını doldurdu; işlem hâlâ confirmed", r.rows[0].status === "confirmed" && r.rows[0].o && !r.rows[0].q)
await as(B, `select public.confirm_handover('${resId}')`)
r = await admin.query(`select status, completed_at from public.reservations where id='${resId}'`)
ok("iki taraf onayladı → completed", r.rows[0].status === "completed" && r.rows[0].completed_at)
r = await admin.query(`select status from public.listings where id='L1'`)
ok("ilan → delivered", r.rows[0].status === "delivered")
r = await admin.query(`select id, score from public.profiles where id in ('${A}','${B}') order by id`)
ok("puanlar sunucuda verildi (sahip +10, alıcı +5)", r.rows[0].score === 10 && r.rows[1].score === 5, JSON.stringify(r.rows))
e = await err(() => as(B, `select public.cancel_reservation('${resId}')`))
ok("tamamlanan rezervasyon iptal edilemez", e?.includes("GP_INVALID_STATUS_TRANSITION"), e)
e = await err(() => as(A, `update public.listings set status = 'available' where id = 'L1'`))
ok("teslim edilmiş ilan tekrar aktif yapılamaz", e?.includes("GP_LISTING_LOCKED"), e)
r = await as(A, `delete from public.listings where id = 'L1' returning id`)
ok("teslim edilmiş ilan silinemez (geçmiş korunur)", r.rowCount === 0)
e = await err(() => as(C, `select public.reserve_listing('L1')`))
ok("teslim edilmiş ilan rezerve edilemez", e?.includes("GP_NOT_AVAILABLE"), e)

console.log("\n8) İptal ve yeniden yayın")
await as(A, `insert into public.listings(id,name,category,country,city,expiry_date,owner_id) values ('L2','Ekmek','Bread & Bakery','Turkey','İzmir', current_date + 1, '${A}')`)
await as(C, `select public.reserve_listing('L2')`)
const res2Id = (await admin.query(`select id from public.reservations where listing_id='L2'`)).rows[0].id
await as(C, `select public.cancel_reservation('${res2Id}')`)
r = await admin.query(`select l.status, l.reserved_by_id, r.status rs, r.cancelled_by from public.listings l join public.reservations r on r.listing_id = l.id where l.id='L2'`)
ok("alıcı iptal etti → rezervasyon cancelled, ilan tekrar available", r.rows[0].status === "available" && r.rows[0].reserved_by_id === null && r.rows[0].rs === "cancelled" && r.rows[0].cancelled_by === C)
await as(B, `select public.reserve_listing('L2')`)
ok("iptal sonrası başka kullanıcı rezerve edebildi", true)
const res3Id = (await admin.query(`select id from public.reservations where listing_id='L2' and status='pending'`)).rows[0].id
await as(A, `select public.cancel_reservation('${res3Id}')`)
ok("ilan sahibi bekleyen talebi reddedebildi", (await admin.query(`select status from public.listings where id='L2'`)).rows[0].status === "available")
await as(A, `update public.listings set status = 'cancelled' where id = 'L2'`)
e = await err(() => as(B, `select public.reserve_listing('L2')`))
ok("yayından kaldırılan ilan rezerve edilemez", e?.includes("GP_NOT_AVAILABLE"), e)
await as(A, `update public.listings set status = 'available' where id = 'L2'`)
ok("ilan sahibi yeniden yayınlayabildi", (await admin.query(`select status from public.listings where id='L2'`)).rows[0].status === "available")
await admin.query(`update public.listings set expiry_date = current_date - 1 where id = 'L2'`)
e = await err(() => as(B, `select public.reserve_listing('L2')`))
ok("süresi geçmiş ilan rezerve edilemez", e?.includes("GP_EXPIRED"), e)
r = await admin.query(`select public.mark_expired_listings() n`)
ok("mark_expired_listings süresi geçeni 'expired' yaptı", r.rows[0].n >= 1 && (await admin.query(`select status from public.listings where id='L2'`)).rows[0].status === "expired")

console.log("\n9) İstatistik, storage, yönetici")
e = await err(() => as(B, `select public.mark_expired_listings()`))
ok("bakım fonksiyonu istemciden çağrılamaz", e?.includes("permission denied"), e)
r = await as(null, `select public.get_public_stats() s`)
const s = r.rows[0].s
ok("anonim kullanıcı istatistikleri alabilir", typeof s.completed_count === "number" && Array.isArray(s.top_users), JSON.stringify(s))
await as(A, `insert into storage.objects(bucket_id, name) values ('listing-photos', '${A}/L9.jpg')`)
ok("kendi klasörüne fotoğraf yüklenebilir", true)
e = await err(() => as(B, `insert into storage.objects(bucket_id, name) values ('listing-photos', '${A}/L9b.jpg')`))
ok("başkasının klasörüne yüklenemez", e?.includes("row-level security"), e)
r = await as(B, `delete from storage.objects where name = '${A}/L9.jpg' returning id`)
ok("başkasının fotoğrafı silinemez", r.rowCount === 0)
r = await as(A, `delete from storage.objects where name = '${A}/L9.jpg' returning id`)
ok("kendi fotoğrafı silinebilir", r.rowCount === 1)
r = await as(X, `delete from public.listings where id = 'legacy_av' returning id`)
ok("yönetici olmayan başkasının ilanını silemez", r.rowCount === 0)
await admin.query(`insert into public.app_admins(user_id) values ('${X}')`)
r = await as(X, `delete from public.listings where id = 'legacy_av' returning id`)
ok("app_admins'teki yönetici ilanı silebilir", r.rowCount === 1)
r = await as(B, `select * from public.app_admins`)
ok("yönetici listesi istemciden okunamaz", r.rowCount === 0)

console.log("\n10) Mesajlar")
await as(B, `insert into public.messages(listing_id, sender_id, receiver_id, sender_username, content) values ('legacy_res', '${B}', '${A}', 'sahte_ad', '  merhaba  ')`)
r = await admin.query(`select sender_username, content, read_at from public.messages where sender_id = '${B}'`)
ok("gönderen adı sunucuda atanır (sahte ad yok sayıldı), boşluklar kırpıldı", r.rows[0].sender_username === "bob" && r.rows[0].content === "merhaba", JSON.stringify(r.rows[0]))
r = await as(X, `select * from public.messages`)
ok("ilgisiz kullanıcı mesajları göremez", r.rowCount === 0)
r = await as(A, `select * from public.messages`)
ok("alıcı mesajı görür", r.rowCount === 1)
e = await err(() => as(X, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('legacy_res', '${X}', '${B}', 'selam')`))
ok("ilan sahibi olmayan iki kişi o ilan hakkında yazışamaz", e?.includes("row-level security"), e)
e = await err(() => as(A, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('legacy_res', '${A}', '${X}', 'reklam')`))
ok("ilan sahibi, kendisine yazmamış birine yazamaz", e?.includes("row-level security"), e)
await as(A, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('legacy_res', '${A}', '${B}', 'tamam')`)
ok("ilan sahibi kendisine yazan kişiye cevap verebilir", true)
await as(A, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('L2', '${A}', '${C}', 'L2 rezervasyonunuz hakkında')`)
ok("ilan sahibi, ilanını rezerve etmiş kişiye ilk mesajı yazabilir", true)
e = await err(() => as(B, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('legacy_res', '${B}', '${A}', '   ')`))
ok("boş mesaj reddedilir", e?.includes("messages_content_check"), e)
e = await err(() => as(B, `insert into public.messages(listing_id, sender_id, receiver_id, content) values ('legacy_res', '${A}', '${B}', 'taklit')`))
ok("başkası adına mesaj gönderilemez", e?.includes("row-level security"), e)
e = await err(() => as(B, `update public.messages set content = 'değişti'`))
ok("mesajlar istemciden değiştirilemez", e?.includes("permission denied"), e)
r = await as(A, `select * from public.my_conversations()`)
const convAB = r.rows.find((x) => x.listing_id === "legacy_res" && x.other_id === B)
ok("sohbet listesi: son mesaj, okunmamış sayısı ve rezervasyon durumu", convAB && convAB.last_content === "tamam" && convAB.unread_count === 1 && convAB.other_username === "bob" && convAB.reservation_status === "confirmed", JSON.stringify(convAB))
r = await as(X, `select * from public.my_conversations()`)
ok("ilgisiz kullanıcının sohbet listesi boş", r.rowCount === 0)
r = await as(X, `select public.mark_conversation_read('legacy_res', '${B}') n`)
ok("başkasının mesajı okundu yapılamaz", r.rows[0].n === 0)
r = await as(A, `select public.mark_conversation_read('legacy_res', '${B}') n`)
ok("alıcı sohbeti okundu yapar", r.rows[0].n === 1)
r = await as(A, `select count(*)::int n from public.messages where receiver_id = '${A}' and read_at is null`)
ok("okunmamış sayısı sıfırlandı", r.rows[0].n === 0)

console.log("\n11) CO₂ yöntemi, anlık kayıt, puan, değerlendirme, unvan")
await as(A, `insert into public.listings(id,name,category,food_type,country,city,neighborhood,expiry_date,owner_id,weight_kg,estimated_value_try,carbon_value)
  values ('P1','Peynir','Dairy Products','cheese','Turkey','Istanbul','Moda', current_date + 3, '${A}', 2, 400, 999)`)
r = await admin.query(`select carbon_value, food_type from public.listings where id='P1'`)
ok("CO₂ tahmini sunucuda: 2 kg peynir × 23.88 = 47.76 (istemcinin 999'u yok sayıldı)", Number(r.rows[0].carbon_value) === 47.76, JSON.stringify(r.rows[0]))
await as(A, `insert into public.listings(id,name,category,food_type,country,city,expiry_date,owner_id,weight_kg) values ('P2','Elma','Fruits & Vegetables','cheese','Turkey','Istanbul', current_date + 3, '${A}', 1)`)
r = await admin.query(`select food_type, carbon_value from public.listings where id='P2'`)
ok("kategoriyle uyuşmayan tür → kategorinin varsayılan türü", r.rows[0].food_type === "other_vegetables" && Number(r.rows[0].carbon_value) === 0.53, JSON.stringify(r.rows[0]))
await as(A, `insert into public.listings(id,name,category,food_type,country,city,expiry_date,owner_id,weight_kg) values ('P3','Pilav','Other','mixed_meal','Turkey','Istanbul', current_date + 3, '${A}', 3)`)
r = await admin.query(`select carbon_value from public.listings where id='P3'`)
ok("kaynağı olmayan tür (hazır yemek) CO₂'ye katılmaz", Number(r.rows[0].carbon_value) === 0)

const scoreOf = async (u) => (await admin.query(`select score from public.profiles where id = $1`, [u])).rows[0].score
const scoreA0 = await scoreOf(A), scoreB0 = await scoreOf(B)
await as(B, `select public.reserve_listing('P1')`)
const rp = (await admin.query(`select id from public.reservations where listing_id='P1'`)).rows[0].id
e = await err(() => as(B, `select public.review_transaction('${rp}', 5)`))
ok("tamamlanmamış işlem değerlendirilemez", e?.includes("GP_NOT_COMPLETED"), e)
await as(A, `select public.confirm_reservation('${rp}')`)
await as(A, `select public.confirm_handover('${rp}')`)
ok("tek taraf onayında puan verilmez", (await scoreOf(A)) === scoreA0)
await as(B, `select public.confirm_handover('${rp}')`)
r = await admin.query(`select weight_kg, co2e_kg, value_try, food_type, neighborhood, method_version from public.reservations where id='${rp}'`)
ok("tamamlanınca etki değerleri rezervasyona kopyalandı", Number(r.rows[0].weight_kg) === 2 && Number(r.rows[0].co2e_kg) === 47.76 && Number(r.rows[0].value_try) === 400 && r.rows[0].neighborhood === "Moda" && r.rows[0].method_version === "poore-nemecek-2018-owid-v1", JSON.stringify(r.rows[0]))
ok("puanlar: bağışçı +10, alan +5", (await scoreOf(A)) === scoreA0 + 10 && (await scoreOf(B)) === scoreB0 + 5)
e = await err(() => as(B, `select public.confirm_handover('${rp}')`))
ok("tamamlanmış işlemden tekrar puan alınamaz", e?.includes("GP_INVALID_STATUS_TRANSITION"), e)
r = await admin.query(`select count(*)::int n from public.score_events where reservation_id = '${rp}'`)
ok("defterde işlem başına tam 2 olay", r.rows[0].n === 2)

const statsBefore = (await as(null, `select public.get_public_stats() s`)).rows[0].s
await admin.query(`update public.emission_factors set kg_co2e_per_kg = 50 where food_type = 'cheese'`)
await admin.query(`update public.listings set weight_kg = 9 where id = 'P1'`)
const statsAfter = (await as(null, `select public.get_public_stats() s`)).rows[0].s
ok("katsayı veya ilan sonradan değişse de geçmiş istatistik değişmez", Number(statsAfter.co2e_kg) === Number(statsBefore.co2e_kg) && Number(statsAfter.rescued_kg) === Number(statsBefore.rescued_kg), JSON.stringify([statsBefore.co2e_kg, statsAfter.co2e_kg]))
await admin.query(`update public.emission_factors set kg_co2e_per_kg = 23.88 where food_type = 'cheese'`)
ok("istatistikte yalnızca tamamlanan işlemler: değer 400 TL, 1 değerli işlem", Number(statsAfter.value_try) === 400 && statsAfter.value_count === 1, JSON.stringify(statsAfter))

await as(B, `select public.review_transaction('${rp}', 5, 'Çok nazik')`)
ok("değerlendirme: 5★ alan kişiye +3", (await scoreOf(A)) === scoreA0 + 13)
e = await err(() => as(B, `select public.review_transaction('${rp}', 5)`))
ok("aynı işlem ikinci kez değerlendirilemez", e?.includes("GP_ALREADY_REVIEWED"), e)
e = await err(() => as(X, `select public.review_transaction('${rp}', 1)`))
ok("taraf olmayan değerlendiremez", e?.includes("GP_NOT_FOUND"), e)
await as(A, `select public.review_transaction('${rp}', 1)`)
ok("1★ değerlendirme puanı düşürür (-2)", (await scoreOf(B)) === scoreB0 + 5 - 2)
e = await err(() => as(B, `insert into public.score_events(user_id, reason, points) values ('${B}', 'donation_completed', 1000)`))
ok("puan defterine istemciden yazılamaz", e?.includes("permission denied"), e)
e = await err(() => as(B, `insert into public.transaction_reviews(reservation_id, rater_id, ratee_id, rating) values ('${rp}', '${B}', '${A}', 5)`))
ok("değerlendirme tablosuna doğrudan yazılamaz", e?.includes("permission denied"), e)
r = await as(X, `select * from public.transaction_reviews`)
ok("değerlendirmeleri yalnızca taraflar görür", r.rowCount === 0)
r = await as(null, `select public.user_impact('${A}') s`)
ok("kullanıcı etki özeti (puan ortalaması dahil)", r.rows[0].s.donations >= 1 && Number(r.rows[0].s.co2e_given) >= 47.76 && Number(r.rows[0].s.rating_avg) === 5, JSON.stringify(r.rows[0].s))

r = await as(null, `select badge_key from public.user_badges where user_id = '${A}'`)
ok("ilk bağışta 'İlk Bağış' unvanı otomatik verildi", r.rows.some((x) => x.badge_key === "first_donation"))
ok("koşulu sağlanmayan unvan verilmedi (Hayırsever)", !r.rows.some((x) => x.badge_key === "philanthropist"))
e = await err(() => as(B, `insert into public.user_badges(user_id, badge_key) values ('${B}', 'philanthropist')`))
ok("unvan istemciden eklenemez", e?.includes("permission denied"), e)
// Mahalle Kahramanı: aynı mahallede 5 bağış (iptal edilen sayılmaz)
for (let i = 0; i < 5; i++) {
  await as(A, `insert into public.listings(id,name,category,country,city,neighborhood,expiry_date,owner_id,weight_kg) values ('H${i}','Ekmek ${i}','Bread & Bakery','Turkey','Istanbul','moda', current_date + 3, '${A}', 10)`)
  await as(C, `select public.reserve_listing('H${i}')`)
  const id = (await admin.query(`select id from public.reservations where listing_id = 'H${i}'`)).rows[0].id
  if (i === 0) { await as(C, `select public.cancel_reservation('${id}')`); await as(C, `select public.reserve_listing('H0')`) }
  const id2 = (await admin.query(`select id from public.reservations where listing_id = 'H${i}' and status = 'pending'`)).rows[0].id
  await as(A, `select public.confirm_reservation('${id2}')`)
  await as(A, `select public.confirm_handover('${id2}')`)
  await as(C, `select public.confirm_handover('${id2}')`)
}
r = await admin.query(`select badge_key from public.user_badges where user_id = '${A}' order by 1`)
ok("aynı mahallede (büyük/küçük harf farkı yok) 5 bağış → 'Mahalle Kahramanı'", r.rows.some((x) => x.badge_key === "neighborhood_hero"), JSON.stringify(r.rows))
r = await admin.query(`select badge_key from public.user_badges where user_id = '${C}'`)
ok("toplam ≥ 50 kg → 'Gıda Kurtarıcısı' (alan taraf)", r.rows.some((x) => x.badge_key === "food_rescuer"))
r = await admin.query(`select count(*)::int n from public.score_events where user_id = '${C}' and reason = 'pickup_completed'`)
ok("iptal edilen talep puan kazandırmadı (yalnızca 5 tamamlanan)", r.rows[0].n === 5)

console.log("\n12) Hesap türü, mahalle listesi, toplu talep")
await as(A, `update public.profiles set account_type = 'business' where id = '${A}'`)
await as(C, `update public.profiles set account_type = 'charity' where id = '${C}'`)
e = await err(() => as(B, `update public.profiles set account_type = 'galaxy' where id = '${B}'`))
ok("geçersiz hesap türü reddedilir", e?.includes("profiles_account_type_check"), e)
r = await as(B, `update public.profiles set account_type = 'business' where id = '${A}' returning id`)
ok("başkasının hesap türü değiştirilemez", r.rowCount === 0)
r = await as(null, `select public.get_public_stats() s`)
ok("işletme sayısı hesap türünden", r.rows[0].s.business_count === 1 && r.rows[0].s.charity_count === 1)

await as(A, `insert into public.listings(id,name,category,country,city,neighborhood,expiry_date,owner_id,weight_kg) values ('M1','Simit','Bread & Bakery','Turkey','Izmir','Alsancak', current_date + 2, '${A}', 1)`)
await as(B, `insert into public.listings(id,name,category,country,city,neighborhood,expiry_date,owner_id,weight_kg) values ('M2','Peynir','Dairy Products','Turkey','Izmir','Alsancak', current_date + 2, '${B}', 1)`)
await as(B, `insert into public.listings(id,name,category,country,city,neighborhood,expiry_date,owner_id,weight_kg) values ('M3','Süt','Dairy Products','Turkey','Izmir','Alsancak', current_date + 2, '${B}', 1)`)
await as(X, `select public.reserve_listing('M3')`)
r = await as(null, `select * from public.neighborhood_overview('Izmir')`)
ok("mahalle özeti: aktif ilan ve farklı ilan veren sayısı", r.rows[0]?.neighborhood === "Alsancak" && r.rows[0].active_count === 2 && r.rows[0].owner_count === 2 && r.rows[0].business_count === 1, JSON.stringify(r.rows))
r = await as(C, `select * from public.reserve_listings_bulk(array['M1','M2','M3','yok'], 'Dernek için')`)
const res = Object.fromEntries(r.rows.map((x) => [x.listing_id, x.result]))
ok("toplu talep: müsait olanlar alındı, diğerleri nedeniyle bildirildi", res.M1 === "reserved" && res.M2 === "reserved" && res.M3 === "not_available" && res.yok === "not_found", JSON.stringify(res))
r = await admin.query(`select count(distinct bulk_request_id)::int b, count(*)::int n from public.reservations where listing_id in ('M1','M2') and status = 'pending'`)
ok("toplu talepteki rezervasyonlar aynı grup kimliğini taşır", r.rows[0].b === 1 && r.rows[0].n === 2)
e = await err(() => as(X, `select * from public.reserve_listings_bulk(array['M2'])`))
ok("toplu talep yalnızca yardım kuruluşu hesaplarına açık", e?.includes("GP_CHARITY_ONLY"), e)
await as(X, `update public.profiles set account_type = 'charity' where id = '${X}'`)
r = await as(X, `select * from public.reserve_listings_bulk(array['M2'])`)
ok("toplu talepte de aynı ilan ikinci kişiye verilmez", r.rows[0].result === "not_available")
await as(A, `update public.profiles set account_type = 'charity' where id = '${A}'`)
r = await as(A, `select * from public.reserve_listings_bulk(array['P2'])`)
ok("toplu talepte kendi ilanı reddedilir", r.rows[0].result === "own_listing")
await as(A, `update public.profiles set account_type = 'business' where id = '${A}'`)
e = await err(() => as(C, `select * from public.reserve_listings_bulk(array[${Array.from({ length: 21 }, (_, i) => `'z${i}'`).join(",")}])`))
ok("toplu talep en fazla 20 ilan", e?.includes("GP_TOO_MANY"), e)
e = await err(() => as(null, `select * from public.reserve_listings_bulk(array['M1'])`))
ok("giriş yapmadan toplu talep yapılamaz", e?.includes("permission denied"), e)

await c1.end(); await c2.end(); await admin.end(); await db.stop()
fs.rmSync(DIR, { recursive: true, force: true })
console.log(`\nSONUÇ: ${pass} geçti, ${fail} başarısız`)
process.exit(fail ? 1 : 0)
