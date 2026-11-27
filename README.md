# GıdaPay

GıdaPay; bireylerin, işletmelerin ve yardım kuruluşlarının **ihtiyaç fazlası gıdaları paylaşabildiği** bir gıda kurtarma platformudur. Amaç, tüketilebilir durumdaki gıdaların çöpe gitmesini azaltmak ve bunları ihtiyaç sahiplerine kolayca ulaştırmaktır. (TÜBİTAK projesi.)

## Temel özellikler

| Özellik | Açıklama |
| --- | --- |
| Kayıt / giriş | E-posta + şifre veya Google (Supabase Auth). Kayıtta profil otomatik oluşur. |
| İlan oluşturma | Başlık, açıklama, kategori, miktar + birim, saklama koşulu, son tüketim tarihi, konum, fotoğraf. |
| Keşfet | Arama, kategori / ülke / şehir / durum / mesafe filtreleri, sıralama, sayfalama ("Daha fazla göster"). Filtreleme sunucuda yapılır. |
| Harita | Leaflet + OpenStreetMap. Liste ile aynı veriyi gösterir; işaretçide ilan özeti ve "Detayı gör" bağlantısı; listedeki "Haritada göster" ile odaklanma. |
| İlan detayı | `/ilan/<id>`: tüm bilgiler, yaklaşık konum haritası, rol bazlı işlemler. |
| Rezervasyon | Atomik veritabanı fonksiyonu ile; **aynı ilan iki kişiye verilemez**. |
| Teslimat doğrulama | İlan sahibi "Teslim ettim", alıcı "Teslim aldım" der; ikisi de onaylayınca işlem tamamlanır. |
| Rezervasyonlarım | `/rezervasyonlarim`: gelen talepler ve kendi taleplerim, onay / ret / iptal / teslim. |
| Profilim | `/profil`: kullanıcı adı düzenleme, puan, ilanlarım + ilan geçmişi, aktif rezervasyonlar, tamamlanan işlemler. |
| Mesajlaşma | İlan bazında iki kişilik özel sohbet (Realtime). |
| Diğer | Türkçe / İngilizce arayüz, açık / koyu tema, CO₂ tasarrufu tahmini, şehir sıralaması. |

## Kullanılan teknolojiler

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Tailwind CSS 4** + shadcn/ui (Radix) bileşenleri, framer-motion
- **Supabase**: PostgreSQL, Auth, Row Level Security, RPC fonksiyonları, Storage, Realtime
- **Leaflet / OpenStreetMap** (harita), Nominatim (adres ipucu)
- **Netlify** (`@netlify/plugin-nextjs`) ile dağıtım
- Testler: **Vitest** (arayüz mantığı), **embedded-postgres** (veritabanı testleri)

---

## Kurulum (yerel bilgisayar)

Gerekenler: **Node.js 20** (LTS) ve bir Supabase projesi.

```bash
git clone https://github.com/J5A0NFE/G-daPay.git
cd G-daPay
npm install
cp .env.example .env.local      # sonra içini kendi değerlerinizle doldurun
npm run dev                     # http://localhost:3000
```

### Ortam değişkenleri (`.env.local`)

| Değişken | Zorunlu | Açıklama |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Evet | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Evet | Aynı sayfadaki `anon` / `publishable` anahtar |
| `NEXT_PUBLIC_ADMIN_EMAILS` | Hayır | Yönetici panelini arayüzde gösterecek e-postalar (virgülle). Gerçek yetki `app_admins` tablosundadır. |

> `service_role` anahtarı bu projede **kullanılmaz**. Frontend'e veya `NEXT_PUBLIC_` değişkenlerine asla eklemeyin.

### Komutlar

| Komut | Ne yapar |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi (TypeScript kontrolü dahil) |
| `npm run lint` | ESLint |
| `npm run typecheck` | Yalnızca TypeScript kontrolü |
| `npm test` | Vitest birim testleri |
| `cd supabase/tests && npm install && npm test` | Veritabanı testleri (geçici yerel PostgreSQL 17 açar, migration'ları + RLS + eşzamanlı rezervasyonu test eder) |

---

## Supabase kurulumu

SQL dosyalarını **Supabase Dashboard → SQL Editor**'da **bu sırayla** çalıştırın (hepsi tekrar çalıştırılabilir):

| Sıra | Dosya | İçerik |
| --- | --- | --- |
| 1 | `supabase/schema.sql` | `profiles`, `listings` + temel RLS |
| 2 | `supabase/migrations/001_reviews_messages_rls.sql` | `reviews`, `messages`, özel mesaj RLS, Realtime |
| 3 | `supabase/migrations/002_backfill_receiver_id.sql` | **Yalnızca** eski mesajlarda `receiver_id` boşsa |
| 4 | `supabase/migrations/003_reserved_by_and_dm.sql` | `reserved_by_id` |
| 5 | `supabase/storage.sql` | `listing-photos` bucket |
| 6 | `supabase/migrations/004_core_flow.sql` | **Faz 0/1:** yeni ilan alanları, rezervasyonlar, RPC'ler, güvenlik düzeltmeleri |

Ayrıntılı Türkçe rehber: [supabase/KURULUM_TR.md](supabase/KURULUM_TR.md)

**Authentication ayarları:** Providers → Email açık (Google isteğe bağlı). URL Configuration → Site URL ve Redirect URLs'e `http://localhost:3000` ve Netlify adresinizi ekleyin.

**Yönetici eklemek** (isteğe bağlı, SQL Editor):

```sql
insert into public.app_admins(user_id)
select id from auth.users where email = 'yonetici@ornek.com';
```

### Tablolar

| Tablo | Amaç | Kim okur / yazar |
| --- | --- | --- |
| `profiles` | Kullanıcı adı, puan | Herkes okur; kullanıcı yalnızca kendi **kullanıcı adını** değiştirir. Puanı yalnızca sunucu değiştirir. |
| `listings` | İlanlar | Herkes okur; sahibi oluşturur / düzenler / siler (kurallar aşağıda). |
| `reservations` | Rezervasyonlar | Yalnızca iki taraf okur. Doğrudan yazma **yok**; yalnızca RPC. |
| `messages` | Özel mesajlar | Yalnızca gönderen ve alıcı okur. |
| `reviews` | Değerlendirmeler | Herkes okur; kullanıcı kendi yorumunu yazar. |
| `app_admins` | Yönetici listesi | İstemciden erişilemez; SQL Editor'dan yönetilir. |

### Veritabanı fonksiyonları (RPC)

| Fonksiyon | Kim çağırır | Ne yapar |
| --- | --- | --- |
| `reserve_listing(ilan_id, not)` | Giriş yapmış alıcı | İlan satırını kilitler, müsaitliği kontrol eder, `pending` rezervasyon açar, ilanı `reserved` yapar. |
| `confirm_reservation(id)` | İlan sahibi | `pending` → `confirmed` |
| `cancel_reservation(id)` | İki taraf | `pending`/`confirmed` → `cancelled`, ilan tekrar `available`. Teslimat onayı başladıysa iptal edilemez. |
| `confirm_handover(id)` | İki taraf | Çağıranın kendi onayını kaydeder; iki onay tamamlanınca `completed`, ilan `delivered`, puanlar (+10 sahip, +5 alıcı). |
| `get_public_stats()` | Herkes | Ana sayfa istatistikleri (tek küçük JSON). |
| `mark_expired_listings()` | Yalnızca SQL Editor / cron | Tarihi geçen aktif ilanları `expired` yapar (isteğe bağlı). |

---

## Netlify

`netlify.toml` hazırdır; ek ayar gerekmez:

| Ayar | Değer |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `.next` |
| Node sürümü | `20` |
| Eklenti | `@netlify/plugin-nextjs` |
| Ortam değişkenleri | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, (isteğe bağlı) `NEXT_PUBLIC_ADMIN_EMAILS` |

Ayrıntılar: [NETLIFY_DEPLOYMENT.md](NETLIFY_DEPLOYMENT.md)

---

## Kullanım

**İlan oluşturma:** Giriş yapın → menüden **Paylaş** → ürün adı, kategori, (isteğe bağlı) açıklama / miktar / birim / saklama, ülke ve şehir, haritadan veya GPS ile konum, tahmini ağırlık, son tüketim tarihi, fotoğraf → **Toplulukla paylaş**. İlan anında **Keşfet** listesinde ve haritada görünür.

**Rezervasyon ve teslimat:**

1. Alıcı ilanı listede, haritada veya detay sayfasında bulur → **Talep et / Rezerve et** (isteğe bağlı not).
2. İlan hemen "Rezerve edildi" olur; başka kimse alamaz.
3. İlan sahibi **Rezervasyonlarım → İlanlarıma gelen talepler**'de **Onayla** veya **Reddet** der.
4. Taraflar **Mesaj** ile buluşma yerini ve saatini konuşur (kesin adres burada paylaşılır).
5. Teslimde ilan sahibi **Teslim ettim**, alıcı **Teslim aldım** der.
6. İki onay tamamlanınca işlem **Tamamlandı** olur, ilan **Teslim edildi** olarak geçmişe geçer, puanlar verilir.

**Profil:** **Profilim** sayfasında kullanıcı adınızı değiştirebilir, ilanlarınızı düzenleyebilir, yayından kaldırabilir, yeniden yayınlayabilir veya silebilir; aktif ve tamamlanmış işlemlerinizi görebilirsiniz.

---

## Geliştirme notları

### Klasör yapısı (önemli dosyalar)

```
app/
  layout.tsx                 Kök layout → AppShell (menü, sağlayıcılar, diyaloglar)
  page.tsx                   Ana sayfa: hero, keşfet (#listings), harita (#map), ilan formu (#add)
  ilan/[id]/page.tsx         İlan detayı
  rezervasyonlarim/page.tsx  Rezervasyonlarım
  profil/page.tsx            Profilim
components/food-share/       Uygulama bileşenleri (kart, form, harita, rezervasyon kartı …)
contexts/food-share-context.tsx  Ortak veri katmanı (filtreler, sayfalama, işlemler)
lib/api/                     Supabase sorguları (listings, reservations, profiles, storage …)
lib/utils/listing-status.ts  Durum geçiş kuralları (arayüz tarafı)
lib/types/food-share.ts      Veri tipleri
supabase/                    SQL şema, migration'lar, veritabanı testleri
tests/                       Vitest birim testleri
```

### İlan durumları

`available` (aktif) → `reserved` (rezerve) → `delivered` (teslim edildi). Ayrıca `cancelled` (yayından kaldırıldı) ve `expired` (süresi doldu).

| Geçiş | Kim / nasıl |
| --- | --- |
| available → reserved | Alıcı, `reserve_listing` |
| reserved → available | Bir taraf, `cancel_reservation` |
| reserved → delivered | İki tarafın `confirm_handover` onayı |
| available → cancelled | İlan sahibi (Profilim → Yayından kaldır) |
| cancelled / expired → available | İlan sahibi, tarih geçmediyse |
| delivered → herhangi | **Yasak** (son durum) |

Rezerve veya teslim edilmiş ilan düzenlenemez ve silinemez. Bu kurallar `listings_guard` tetikleyicisiyle **veritabanında** uygulanır; arayüzdeki kontroller yalnızca doğru butonları göstermek içindir.

### Çift rezervasyon nasıl engelleniyor?

1. `reserve_listing` ilan satırını `SELECT … FOR UPDATE` ile kilitler. Aynı anda gelen ikinci istek bekler, sonra ilanı `reserved` görür ve `GP_NOT_AVAILABLE` hatası alır.
2. `reservations` tablosunda "bir ilan için en fazla bir aktif (pending/confirmed) rezervasyon" **benzersiz indeksi** vardır; RPC bir şekilde atlansa bile veritabanı ikinci kaydı reddeder.

Her iki durum da `supabase/tests` içinde iki eşzamanlı bağlantıyla test edilir.

### Veri akışı örneği: ilan oluşturma

`share-form.tsx` (doğrulama) → `FoodShareContext.addListing` (fotoğrafı `<kullanıcı-id>/<ilan-id>` yoluna yükler, CO₂ hesaplar) → `lib/api/listings.ts > insertListing` → veritabanında `listings_guard` (durumu `available` yapar, kullanıcı adını profilden alır, geçmiş tarihi reddeder) ve `listings_round_location` (konumu ~100 m'ye yuvarlar) → RLS (`owner_id = auth.uid()`) → liste ve istatistikler yenilenir.

### Gizlilik

- Koordinatlar veritabanında 3 ondalığa (~100 m) yuvarlanır; kesin adres rezervasyondan sonra mesajla paylaşılır.
- Rezervasyonları ve mesajları yalnızca iki taraf görebilir.
- Fotoğraflar kullanıcı klasörlerinde saklanır; başkası silemez veya üzerine yazamaz.

### Hata kodları

Veritabanı fonksiyonları `GP_…` kodlarıyla hata verir (`GP_NOT_AVAILABLE`, `GP_OWN_LISTING`, `GP_LISTING_LOCKED` …). `hooks/use-error-message.ts` bunları kullanıcıya gösterilen Türkçe/İngilizce mesajlara çevirir.

### Bilinen eksikler / sonraki adımlar

- Konum ve fotoğraf, ilan düzenleme penceresinden değiştirilemez (ilan silinip yeniden açılabilir).
- Değerlendirme (review), teslimatın tamamlanmasına bağlı değildir; herkes her ilanı değerlendirebilir.
- `mark_expired_listings` otomatik çalışmaz. Arayüz tarihi geçen ilanları zaten "Süresi doldu" gösterir ve listelemez. İsterseniz pg_cron ile günlük çalıştırılabilir (komut `004_core_flow.sql` içinde).
- Mesafe sıralaması, yüklenmiş sayfalar içinde yapılır. Mesafe **filtresi** ise sunucuda uygulanır.
- Bildirim ayarları (Ayarlar paneli) henüz yalnızca görseldir; e-posta veya push bildirimi yoktur.
- `react-hooks/set-state-in-effect` lint kuralı uyarı seviyesindedir (mevcut veri yükleme kalıbı); 0 hata, 19 uyarı vardır.
- `listings.reserved_by_id` herkese açık okunabilir (yalnızca kullanıcı kimliği, ad değil).
