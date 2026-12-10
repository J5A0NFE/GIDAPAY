# GıdaPay — Supabase kurulumu

SQL dosyalarını **Supabase Dashboard → SQL Editor** içinde sırayla çalıştırın.

## Sıra


| Adım | Dosya                                                                                | Not                                                                                                                 |
| ---- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| 1    | `[schema.sql](schema.sql)`                                                           | Yeni proje: `profiles` + `listings`. Mevcut projede tablolar varsa atlayın veya yalnızca eksik policy’leri ekleyin. |
| 2    | `[migrations/001_reviews_messages_rls.sql](migrations/001_reviews_messages_rls.sql)` | `reviews`, `messages`, özel mesaj RLS, Realtime                                                                     |
| 3    | `[migrations/002_backfill_receiver_id.sql](migrations/002_backfill_receiver_id.sql)` | **Yalnızca** eski `messages` satırlarında `receiver_id` NULL ise                                                    |
| 4    | `[migrations/003_reserved_by_and_dm.sql](migrations/003_reserved_by_and_dm.sql)`     | `reserved_by_id` + rezervasyon RLS (DM)                                                                               |
| 5    | `[storage.sql](storage.sql)`                                                         | `listing-photos` bucket + policy                                                                                    |
| 6    | `[migrations/004_core_flow.sql](migrations/004_core_flow.sql)`                       | **Zorunlu.** Yeni ilan alanları, `reservations`, rezervasyon/teslimat RPC'leri, durum kuralları, puan ve storage güvenliği, konum gizliliği |
| 7    | `[migrations/005_impact_messaging_badges.sql](migrations/005_impact_messaging_badges.sql)` | **Zorunlu.** Mesajlaşma kuralları ve okundu bilgisi, CO₂e katsayıları, etki kayıtları, puan defteri, değerlendirme, unvanlar, hesap türü, mahalle ve toplu talep |

Türkçe adım adım: [KURULUM_TR.md](KURULUM_TR.md)


## Realtime

`001_...sql`, `messages` tablosunu Realtime yayınına ekler (zaten ekliyse atlar).

Alternatif: **Database → Replication** üzerinden `messages` tablosunu etkinleştirin.

## Ortam değişkenleri

`.env.local` / Netlify:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_ADMIN_EMAILS` (virgülle ayrılmış, isteğe bağlı — yalnızca butonu gösterir; gerçek yetki için `app_admins` tablosuna ekleyin)

`service_role` anahtarı kullanılmaz; frontend'e eklemeyin.

## Testler

`tests/` klasörü, geçici bir yerel PostgreSQL 17 açıp tüm dosyaları sırayla uygular ve
RLS, durum geçişleri, çift rezervasyon (eşzamanlı iki bağlantı), teslimat onayı, storage ve
yönetici yetkilerini test eder:

```bash
cd supabase/tests && npm install && npm test
```

## Eski FoodShare veritabanı

Verdiğiniz patch ile uyumludur. Önemli:

1. `drop policy "Messages are viewable by everyone"` — özel DM için zorunlu
2. `receiver_id` backfill — eski mesajlar için `002_...sql`
3. `listings` için `insert`/`update` policy — yeni ilan eklenemiyorsa `schema.sql` içindeki policy’leri kontrol edin

