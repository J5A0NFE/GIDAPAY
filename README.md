# GıdaPay

[GıdaPay uygulaması](https://gidapay.netlify.app/)

GıdaPay; bireylerin, işletmelerin ve yardım kuruluşlarının ihtiyaç fazlası gıdaları paylaşarak tüketilebilir gıdaların çöpe gitmesini azaltmasını ve ihtiyaç sahiplerine ulaştırmasını amaçlayan bir gıda kurtarma platformudur. (TÜBİTAK projesi.)

## Temel özellikler

| Özellik | Açıklama |
| --- | --- |
| Kayıt / giriş | E-posta + şifre veya Google (Supabase Auth); kayıt sırasında profil otomatik oluşur. |
| Hesap türü | Bireysel / İşletme / Yardım kuruluşu (kullanıcı beyanı). |
| İlan oluşturma | Başlık, açıklama, kategori, yiyecek türü, miktar + birim, ağırlık, isteğe bağlı tahmini değer (TL), saklama koşulu, son tüketim tarihi, konum (+ mahalle) ve fotoğraf. |
| Konum | GPS, haritadan seçim veya koordinat girişi; IP yalnızca şehir önerir. GPS yoksa veya izin reddedilirse uyarı gösterilir. Konum yaklaşık 100 m'ye yuvarlanır. |
| Keşfet | Arama; kategori, ülke, şehir, durum ve mesafe filtreleri; uzaklığa göre sıralama ve sayfalama. Filtreleme sunucuda yapılır. |
| Harita | Listeyle aynı veriler; "Benim konumum" / "İlan konumu" tıklama modları, kullanıcı konumu ve doğruluk dairesi. |
| Mahallem | `/mahalle`: mahalledeki kişi ve işletmelerin ürünleri tek ekranda; yardım kuruluşlarına en fazla 20 ürün için toplu talep. |
| Rezervasyon | Atomik veritabanı fonksiyonu sayesinde aynı ilan iki kişiye verilemez. |
| Teslimat doğrulama | İlan sahibi "Teslim ettim", alıcı "Teslim aldım" der; iki onayla işlem tamamlanır. |
| Mesajlar | `/mesajlar`: sohbet listesi, okunmamış rozeti, okundu bilgisi, canlı mesaj, sayfalama ve başarısız mesajı tekrar deneme. Yalnızca ilgili kişiler yazışabilir. |
| Etki istatistikleri | Kurtarılan kg, önlenen CO₂e, tamamlanan bağış, işletme sayısı ve beyan edilen ekonomik değer; yalnızca tamamlanmış işlemlerden hesaplanır. |
| CO₂e hesabı | Yiyecek türüne göre Poore & Nemecek (2018) / Our World in Data katsayıları. Tamamlanma anındaki değer kaydedilir; yöntem değişse de geçmiş değişmez. |
| Puan ve unvanlar | İşlem başına bir kez puan defteri kaydı, 1-5 yıldız işlem değerlendirmesi ve 5 otomatik unvan. |
| Profilim | Kullanıcı adı ve hesap türü, etki özeti, unvanlar, ilanlar ve işlem geçmişi. |

## Kullanılan teknolojiler

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS 4, shadcn/ui (Radix), Framer Motion
- Supabase: PostgreSQL, Auth, Row Level Security, RPC, Storage, Realtime
- Leaflet / OpenStreetMap (harita), Nominatim (adres ipucu)
- Netlify (`@netlify/plugin-nextjs`) dağıtımı
- Vitest (arayüz mantığı), embedded-postgres (veritabanı)

## Kurulum

### Gereksinimler

- Node.js 20 (LTS)
- Bir Supabase projesi

### Yerel geliştirme

```bash
git clone https://github.com/J5A0NFE/GIDAPAY.git
cd GIDAPAY
npm install
cp .env.example .env.local
npm run dev
```

Uygulama varsayılan olarak `http://localhost:3000` adresinde çalışır. `.env.local` dosyasını kendi Supabase değerlerinizle doldurun.

### Ortam değişkenleri

| Değişken | Zorunlu | Açıklama |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Evet | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Evet | Aynı sayfadaki anon / publishable anahtar |
| `NEXT_PUBLIC_ADMIN_EMAILS` | Hayır | Yönetici panelini arayüzde gösterecek e-postalar (virgülle) |

Gerçek yetki `app_admins` tablosunda tutulur.

`service_role` anahtarı kullanılmaz. Frontend'e veya `NEXT_PUBLIC_*` değişkenlerine eklenmemelidir.

### Komutlar

| Komut | Açıklama |
| --- | --- |
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` | Üretim derlemesi (TypeScript kontrolü dahil) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript kontrolü |
| `npm test` | Vitest birim testleri |
| `cd supabase/tests && npm install && npm test` | Geçici yerel PostgreSQL 17 ile migration, RLS ve eşzamanlı rezervasyon testleri |

## Supabase kurulumu

SQL dosyalarını Supabase Dashboard → SQL Editor'da aşağıdaki sırayla çalıştırın. Dosyaların tamamı tekrar çalıştırılabilir olacak şekilde hazırlanmıştır:

| Sıra | Dosya | İçerik |
| --- | --- | --- |
| 1 | `supabase/schema.sql` | Profiles, listings ve temel RLS |
| 2 | `supabase/migrations/001_reviews_messages_rls.sql` | Reviews, messages, özel mesaj RLS ve Realtime |
| 3 | `supabase/migrations/002_backfill_receiver_id.sql` | Yalnızca eski mesajlarda boş kalan `receiver_id` alanı |
| 4 | `supabase/migrations/003_reserved_by_and_dm.sql` | `reserved_by_id` |
| 5 | `supabase/storage.sql` | `listing-photos` bucket |
| 6 | `supabase/migrations/004_core_flow.sql` | Faz 0/1: yeni ilan alanları, rezervasyonlar, RPC'ler ve güvenlik düzeltmeleri |
| 7 | `supabase/migrations/005_impact_messaging_badges.sql` | Mahalle, mesajlaşma, okundu bilgisi, CO₂e katsayıları, etki kayıtları, puan, değerlendirme, unvan, hesap türü ve toplu talep |

Ayrıntılı rehber: [KURULUM_TR.md](supabase/KURULUM_TR.md)

Authentication ayarlarında Email sağlayıcısını açın. Google isteğe bağlıdır. URL Configuration → Site URL ve Redirect URLs alanlarına `http://localhost:3000` ile Netlify adresini ekleyin.

Yönetici eklemek için SQL Editor'da çalıştırın:

```sql
insert into public.app_admins(user_id)
select id from auth.users where email = 'yonetici@ornek.com';
```

## Veritabanı

### Tablolar

| Tablo | Amaç | Erişim |
| --- | --- | --- |
| `profiles` | Kullanıcı adı, puan | Herkes okur; kullanıcı yalnızca kendi kullanıcı adını değiştirir. Puanı sunucu değiştirir. |
| `listings` | İlanlar | Herkes okur; sahibi kurallara göre oluşturur, düzenler veya siler. |
| `reservations` | Rezervasyonlar | Yalnızca iki taraf okur; yazma yalnızca RPC ile. |
| `messages` | Özel mesajlar | Yalnızca gönderen ve alıcı okur. |
| `reviews` | Eski ilan yorumları | Artık kullanılmıyor; veri korunur. |
| `transaction_reviews` | Tamamlanan işlem değerlendirmeleri (1-5 yıldız) | İki taraf okur; yazma RPC ile. |
| `score_events` | Puan defteri | Kullanıcı kendi olaylarını okur; yazma sunucuda. |
| `user_badges` | Kazanılan unvanlar | Herkes okur; yazma sunucuda. |
| `emission_factors` | CO₂e katsayıları (kg CO₂e/kg) ve kaynakları | Herkes okur; yalnızca SQL Editor'dan değişir. |
| `app_admins` | Yönetici listesi | İstemciden erişilemez; SQL Editor'dan yönetilir. |

### Veritabanı fonksiyonları

| Fonksiyon | Kim çağırır | Açıklama |
| --- | --- | --- |
| `reserve_listing(ilan_id, not)` | Giriş yapmış alıcı | İlanı kilitler, müsaitliği kontrol eder, bekleyen rezervasyon açar ve ilanı rezerve yapar. |
| `confirm_reservation(id)` | İlan sahibi | `pending` → `confirmed` |
| `cancel_reservation(id)` | İki taraf | `pending` / `confirmed` → `cancelled`; ilan yeniden kullanılabilir olur. Teslimat onayı başladıysa iptal edilemez. |
| `confirm_handover(id)` | İki taraf | Kendi onayını kaydeder; iki onayla işlem tamamlanır, ilan teslim edildi olur ve puanlar verilir (+10 sahip, +5 alıcı). |
| `get_public_stats()` | Herkes | Ana sayfa etki istatistikleri ve puan sıralaması. |
| `review_transaction(id, puan, yorum)` | İki taraf | Tamamlanan işlemi bir kez değerlendirir. |
| `user_impact(kullanıcı)` | Herkes | Kullanıcının verdiği / aldığı kg ve CO₂e ile değerlendirme ortalaması. |
| `my_conversations()` | Giriş yapan | Son mesaj, okunmamış sayısı ve rezervasyon durumuyla sohbet listesi. |
| `mark_conversation_read(ilan, kişi)` | Giriş yapan | Sohbetteki gelen mesajları okundu yapar. |
| `neighborhood_overview(şehir)`, `cities_with_listings()` | Herkes | Mahalle ekranı özetleri. |
| `reserve_listings_bulk(ilanlar, not)` | Yardım kuruluşu | En fazla 20 ilan için toplu talep; müsait olmayanlar bildirilir. |
| `mark_expired_listings()` | SQL Editor / cron | Tarihi geçen aktif ilanları süresi dolmuş yapar (isteğe bağlı). |

## Netlify

`netlify.toml` hazırdır; ek ayar gerekmez.

| Ayar | Değer |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `.next` |
| Node sürümü | 20 |
| Eklenti | `@netlify/plugin-nextjs` |
| Ortam değişkenleri | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, isteğe bağlı `NEXT_PUBLIC_ADMIN_EMAILS` |

Ayrıntılar: [NETLIFY_DEPLOYMENT.md](NETLIFY_DEPLOYMENT.md)

## Kullanım

### İlan oluşturma

Giriş yapın → **Paylaş** → ürün adı, kategori, açıklama, miktar, birim, saklama koşulu (isteğe bağlı), ülke ve şehir, harita veya GPS konumu, tahmini ağırlık, son tüketim tarihi ve fotoğraf → **Toplulukla paylaş**.

İlan **Keşfet** listesinde ve haritada görünür.

### Rezervasyon ve teslimat

1. Alıcı ilanı listede, haritada veya detayda bulur ve **Talep et** / **Rezerve et** düğmesini kullanır.
2. İlan "Rezerve edildi" olur; başka bir kullanıcı alamaz.
3. İlan sahibi **Rezervasyonlarım** → **İlanlarıma gelen talepler** bölümünden talebi onaylar veya reddeder.
4. Taraflar **Mesaj** ile buluşma yerini ve saatini konuşur.
5. Teslimde ilan sahibi **Teslim ettim**, alıcı **Teslim aldım** der.
6. İki onayla işlem tamamlanır, puanlar verilir ve ilan geçmişe geçer.

### Konum

Haritadaki "Haritaya tıklayınca" seçimi, tıklamanın kullanıcı konumunu (yakındaki ilanlar ve mesafe için) veya paylaşılacak ilanın konumunu belirlemesini sağlar. "Konumumu bul" cihaz konumunu kullanır.

GPS'i olmayan bilgisayarlarda tarayıcı konumu tahmin edebilir ve uygulama bunu "yaklaşık" olarak belirtir. Konum yalnızca bu cihazda saklanır.

### Mesajlar

İlan kartı veya detayındaki **Mesaj** düğmesi ilan sahibiyle sohbet açar. İlan sahibi, ilanındaki **Mesajlar** bölümünden gelen sohbetleri görür; menüde okunmamış mesaj sayısı gösterilir.

### Mahallem ve toplu talep

`/mahalle` sayfasında şehir ve mahalle seçilir. Ürünler paylaşan kişi veya işletmeye göre gruplanır. Yardım kuruluşu hesabı ürünleri işaretleyip tek seferde talep edebilir; her ilan sahibine ayrı talep gider.

### Değerlendirme

Teslimat tamamlanınca iki taraf **Rezervasyonlarım** sayfasında birbirini 1-5 yıldızla değerlendirebilir.

### Profil

**Profilim** sayfasında kullanıcı adı değiştirilebilir; ilanlar düzenlenebilir, yayından kaldırılabilir, yeniden yayınlanabilir veya silinebilir. Aktif ve tamamlanmış işlemler görüntülenebilir.

## Geliştirme notları

### Klasör yapısı

```text
app/
  layout.tsx                    Kök layout → AppShell
  page.tsx                      Ana sayfa
  ilan/[id]/page.tsx            İlan detayı
  rezervasyonlarim/page.tsx     Rezervasyonlarım
  profil/page.tsx               Profilim
  mesajlar/page.tsx             Mesajlar
  mahalle/page.tsx              Mahallem

components/food-share/          Uygulama bileşenleri
contexts/food-share-context.tsx Ortak veri katmanı
lib/api/                        Supabase sorguları
lib/utils/listing-status.ts     Durum geçiş kuralları
lib/geo/location.ts             GPS ve konum yardımcıları
lib/emissions/food-co2.ts       CO₂e katsayıları ve hesaplama
contexts/inbox-context.tsx      Okunmamış mesajlar ve canlı abonelik
lib/types/food-share.ts         Veri tipleri
supabase/                       Şema, migration ve veritabanı testleri
tests/                           Vitest birim testleri
```

### İlan durumları

```text
available → reserved → delivered
              ↓
          cancelled
```

`cancelled` ve `expired` dışındaki durumlara ek olarak:

- `available`: Aktif ilan
- `cancelled`: Yayından kaldırılmış ilan
- `expired`: Süresi dolmuş ilan

| Geçiş | Kim / nasıl |
| --- | --- |
| `available` → `reserved` | Alıcı, `reserve_listing` |
| `reserved` → `available` | Bir taraf, `cancel_reservation` |
| `reserved` → `delivered` | İki tarafın `confirm_handover` onayı |
| `available` → `cancelled` | İlan sahibi (Profilim → Yayından kaldır) |
| `cancelled` / `expired` → `available` | İlan sahibi, tarih geçmediyse |
| `delivered` → herhangi | Yasak (son durum) |

Rezerve veya teslim edilmiş ilanlar düzenlenemez veya silinemez. Kurallar `listings_guard` tetikleyicisiyle veritabanında uygulanır; arayüz kontrolleri yalnızca uygun düğmeleri gösterir.

### Çift rezervasyonu nasıl engelliyoruz?

1. `reserve_listing`, ilan satırını `SELECT … FOR UPDATE` ile kilitler. Eşzamanlı ikinci istek bekler; ilan zaten rezerveyse `GP_NOT_AVAILABLE` hatası alır.
2. `reservations` tablosundaki benzersiz indeks, bir ilan için en fazla bir aktif (`pending` / `confirmed`) rezervasyona izin verir. RPC atlansa bile veritabanı ikinci kaydı reddeder.

İki durum da `supabase/tests` içinde iki eşzamanlı bağlantıyla test edilir.

### Veri akış örneği

```text
share-form.tsx
  → FoodShareContext.addListing
  → lib/api/listings.ts > insertListing
  → listings_guard
  → listings_round_location
  → RLS
  → liste ve istatistikler yenilenir
```

## Gizlilik

- Koordinatlar veritabanında 3 ondalığa (yaklaşık 100 m) yuvarlanır.
- Kesin adres rezervasyondan sonra mesajla paylaşılır.
- Rezervasyonları ve mesajları yalnızca iki taraf görebilir.
- Fotoğraflar kullanıcı klasörlerinde saklanır; başkası silemez veya üzerine yazamaz.

## Hata kodları

Veritabanı fonksiyonları `GP_*` kodlarıyla hata verir:

- `GP_NOT_AVAILABLE`
- `GP_OWN_LISTING`
- `GP_LISTING_LOCKED`

`hooks/use-error-message.ts` bu kodları Türkçe ve İngilizce kullanıcı mesajlarına çevirir.

## CO₂e hesaplama yöntemi

Önlenen CO₂e (kg) şu şekilde hesaplanır:

```text
kurtarılan gıda (kg) × yiyecek türünün katsayısı (kg CO₂e/kg)
```

- **Kaynak:** Poore, J. & Nemecek, T. (2018), Science 360(6392), 987-992. Değerler Our World in Data'nın küresel ortalamalarıdır: [Our World in Data](https://ourworldindata.org/grapher/ghg-per-kg-poore). Carbon in Context aynı kaynağı kullanır; sitenin diğer özellikleri kopyalanmaz.
- **Varsayımlar:** Çöp sahası metanı eklenmez. Değerler küreseldir; Türkiye'ye özgü kapsamlı veri seti olmadığı için bu kaynak seçilir. Sığır eti için Türkiye'de yaygın süt / kombine sürü değeri ayrı seçenektir. Karışık / hazır yemekler için kaynaklı değer olmadığı için CO₂e'ye katılmaz, kg'a katılır. 1 L yaklaşık 1 kg kabul edilir.
- **Uygulama:** Katsayılar `public.emission_factors` ve `lib/emissions/food-co2.ts` içinde bulunur. `tests/food-co2.test.ts` eşleşmeyi doğrular. İlan kartındaki tahmin sunucuda hesaplanır.
- **Geçmiş:** Teslimat tamamlanınca ağırlık, CO₂e, değer, tür ve yöntem sürümü `reservations` satırına kopyalanır. Ana sayfa ve profil bu kayıtları toplar. Migration 005 öncesi tamamlanan işlemlerin değeri `legacy-category-v0` olarak korunur.

## Puan ve unvan kuralları

### Puanlar

| Olay | Puan |
| --- | ---: |
| Tamamlanan bağış (ilan sahibi) | +10 |
| Tamamlanan teslim alma (alıcı) | +5 |
| 5 yıldız değerlendirme | +3 |
| 4 yıldız değerlendirme | +1 |
| 3 yıldız değerlendirme | 0 |
| 2 yıldız değerlendirme | -1 |
| 1 yıldız değerlendirme | -2 |

Her olay `score_events` tablosuna kullanıcı, neden ve işlem başına bir kez yazılır. `profiles.score`, defter toplamıdır ve 0'ın altına inmez.

İptal edilen veya tamamlanmayan işlem puan vermez. Migration 005 öncesi puanlar "legacy" olayı olarak korunur.

### Unvanlar

| Unvan | Koşul |
| --- | --- |
| İlk Bağış | 1 tamamlanmış bağış |
| Hayırsever | 10 tamamlanmış bağış |
| Gıda Kurtarıcısı | Verilen + alınan toplam en az 50 kg |
| Mahalle Kahramanı | Aynı mahallede 5 tamamlanmış bağış |
| Güvenilir Kullanıcı | En az 5 tamamlanmış işlem, en az 3 değerlendirme, ortalama en az 4; kendi iptalleri işlemlerin %20'sini geçmiyor |

Unvanlar işlem tamamlandığında veya değerlendirme alındığında `award_badges` fonksiyonuyla kontrol edilir; kazanılan unvan kalıcıdır.

## Mesajlaşma kuralları

- Herkes bir ilanın sahibine o ilan hakkında yazabilir.
- İlan sahibi yalnızca kendisine o ilan hakkında yazmış veya ilanı rezerve etmiş kişiye yazabilir.
- Gönderen adı ve zamanı sunucuda atanır.
- Mesajlar sonradan değiştirilemez.

## Bilinen eksikler

- Konum ve fotoğraf ilan düzenleme penceresinden değiştirilemez; ilan silinip yeniden açılabilir.
- Hesap türü kullanıcı beyanıdır; doğrulama yoktur. İşletmelere özel yönetim paneli henüz yapılmadı.
- Ekonomik değer ilan sahibinin isteğe bağlı beyanıdır. Beyan edilmeyen işlemler toplama girmez.
- İlan silinirse mesajları da silinir (`on delete cascade`). Rezerve veya teslim edilmiş ilanlar silinemediğinden tamamlanan işlemlerin mesajları korunur.
- `mark_expired_listings` otomatik çalışmaz; arayüz tarihi geçen ilanları listelemez. İsteğe bağlı olarak `pg_cron` ile günlük çalıştırılabilir.
- Mesafe sıralaması yüklenmiş sayfalar içinde yapılır; mesafe filtresi sunucudadır.
- E-posta / push bildirimi yoktur; yeni mesajlar uygulama açıkken bildirilir.
- Eski `reviews` tablosu artık kullanılmıyor; verisi korunur.
- Lint'te 24 uyarı ve 0 hata bulunuyor; çoğu `react-hooks/set-state-in-effect` kuralının veri yükleme kalıbına verdiği uyarılardır.
