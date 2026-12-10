# GıdaPay — Supabase kurulum rehberi (Türkçe)

Bu rehber, veritabanını sıfırdan veya mevcut FoodShare/GıdaPay projesinde güncellemek içindir.

## Ön koşullar

1. [supabase.com](https://supabase.com) hesabı ve bir proje
2. Proje **Settings → API** bölümünden:
  - `Project URL` → `.env.local` içinde `NEXT_PUBLIC_SUPABASE_URL`
  - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## Adım 1: SQL Editor’ı açın

1. Supabase Dashboard → sol menü **SQL Editor**
2. **New query** tıklayın
3. Aşağıdaki dosyaların içeriğini **sırayla** yapıştırıp her seferinde **Run** (veya Ctrl+Enter)

---

## Adım 2: Dosya sırası


| Sıra | Dosya                                     | Açıklama                                       |
| ---- | ----------------------------------------- | ---------------------------------------------- |
| 1    | `schema.sql`                              | `profiles` + `listings` tabloları ve temel RLS |
| 2    | `migrations/001_reviews_messages_rls.sql` | Yorumlar, özel mesajlar, Realtime              |
| 3    | `migrations/002_backfill_receiver_id.sql` | **Sadece** eski mesajlarınız varsa             |
| 4    | `migrations/003_reserved_by_and_dm.sql`   | Rezerve eden kullanıcı (DM için)               |
| 5    | `storage.sql`                             | İlan fotoğrafları bucket                       |
| 6    | `migrations/004_core_flow.sql`            | **Zorunlu:** rezervasyon sistemi, teslimat onayı, güvenlik düzeltmeleri |
| 7    | `migrations/005_impact_messaging_badges.sql` | **Zorunlu:** mesajlaşma, CO₂e yöntemi, istatistikler, puan/unvan, mahalle, toplu talep |


### Tablolar zaten varsa

- `schema.sql` içindeki `create table if not exists` satırları zarar vermez; eksik policy’leri ekler.
- `001` dosyası policy’leri `drop` + yeniden `create` eder — güvenle tekrar çalıştırılabilir.

---

## Adım 3: Başarı kontrolü

**Table Editor** (sol menü):


| Tablo      | Beklenen                                               |
| ---------- | ------------------------------------------------------ |
| `profiles` | id, username, score                                    |
| `listings` | id, owner_id, status, **reserved_by_id** (003 sonrası), **description, quantity, unit, storage_conditions** (004 sonrası) |
| `reservations` | listing_id, requester_id, owner_id, status (004 sonrası) |
| `app_admins` | user_id (004 sonrası, boş olabilir) |
| `messages` | sender_id, **receiver_id**, listing_id                 |
| `reviews`  | listing_id, user_id, rating                            |


**Mesaj receiver_id kontrolü** (SQL Editor):

```sql
SELECT count(*) FROM public.messages WHERE receiver_id IS NULL;
```

Sonuç **0** olmalı (eski veri yoksa zaten 0).

---

## Adım 4: Realtime (canlı mesaj)

`001` dosyası `messages` tablosunu Realtime yayınına ekler (zaten ekliyse atlar).

- Alternatif: **Database → Replication** → `supabase_realtime` → `messages` işaretli olsun.

---

## Adım 5: Storage (fotoğraf)

1. `storage.sql` çalıştırın
2. **Storage** menüsünde `listing-photos` bucket görünmeli (public)

Test: Uygulamada ilan eklerken fotoğraf yükleyin; hata yoksa policy doğru.

---

## Adım 6: Authentication

**Authentication → Providers**

- **Email**: Enabled
- **Google** (isteğe bağlı): Enabled, Client ID/Secret Google Cloud’dan

**Authentication → URL Configuration**


| Alan          | Değer (örnek)                                                |
| ------------- | ------------------------------------------------------------ |
| Site URL      | `http://localhost:3000` veya Netlify URL                     |
| Redirect URLs | `http://localhost:3000/`**, `https://SITENIZ.netlify.app/`** |


---

## Adım 7: Ortam değişkenleri

Proje kökünde `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://XXXX.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
NEXT_PUBLIC_ADMIN_EMAILS=admin@example.com
```

Yönetici silme yetkisi veritabanından gelir. Yönetici eklemek için:

```sql
insert into public.app_admins(user_id)
select id from auth.users where email = 'admin@example.com';
```

Netlify: **Site settings → Environment variables** — aynı değişkenler → **Redeploy**.

---

## Sık hatalar


| Hata                 | Anlam                                         | Çözüm                                                                      |
| -------------------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| `42501` / RLS        | İzin yok                                      | İlgili policy’nin `001` ile oluştuğunu kontrol edin; giriş yapmış mısınız? |
| `23503` FK           | Profil yok                                    | Önce kayıt/giriş; `profiles` satırı oluşmalı                               |
| Mesaj görünmüyor     | Eski herkese açık policy veya Realtime kapalı | `001` tekrar; Replication’da `messages`                                    |
| `receiver_id` null   | Eski mesaj                                    | `002_backfill_receiver_id.sql` çalıştırın                                  |
| Fotoğraf yüklenmiyor | Storage policy                                | `storage.sql` + `004` (dosyalar `<kullanıcı-id>/` klasörüne yüklenir, en fazla 1 MB) |
| `GP_...` hatası      | Veritabanı kuralı                             | Beklenen davranış (ör. `GP_NOT_AVAILABLE`: ilan başkası tarafından alındı) |
| `function reserve_listing does not exist` | 004 çalıştırılmadı           | `migrations/004_core_flow.sql` çalıştırın                                  |


---

## Uygulama sonrası test listesi

1. İki farklı hesapla kayıt olun (`profiles` tablosunda iki satır oluşmalı)
2. Hesap A ilan eklesin
3. Hesap B ilanı rezerve etsin → ilan "Rezerve edildi", `reservations`'da `pending` kayıt
4. A **Rezervasyonlarım**'da talebi **Onaylasın** → `confirmed`
5. B, satıcıya mesaj atsın; A cevap versin
6. A **Teslim ettim**, B **Teslim aldım** desin → `completed`, ilan "Teslim edildi", puanlar A:+10 B:+5
7. Üçüncü hesap C aynı ilanın mesajlarını ve rezervasyonunu **görememeli**

---

## Dosya özeti

- `schema.sql` — Temel tablolar
- `001_...` — reviews + messages + özel DM RLS
- `002_...` — Eski mesajlara receiver_id doldurma
- `003_...` — reserved_by_id (satıcı–alıcı eşleşmesi)
- `storage.sql` — Fotoğraf bucket
- `004_...` — İlan alanları, rezervasyonlar, RPC'ler, durum kuralları, güvenlik
- `005_...` — Mesajlaşma, CO₂e katsayıları, etki kayıtları, puan defteri, unvanlar, mahalle, toplu talep
- `tests/` — Veritabanı testleri (`npm test`)

