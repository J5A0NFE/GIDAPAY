# GıdaPay

GıdaPay; bireylerin, işletmelerin ve yardım kuruluşlarının **ihtiyaç fazlası gıdaları paylaşabildiği** bir gıda kurtarma platformudur. Amaç, tüketilebilir durumdaki gıdaların çöpe gitmesini azaltmak ve bunları ihtiyaç sahiplerine kolayca ulaştırmaktır. (TÜBİTAK projesi.)

## Temel özellikler

| Özellik | Açıklama |
| --- | --- |
| Kayıt / giriş | E-posta + şifre veya Google (Supabase Auth). Kayıtta profil otomatik oluşur. |
| Hesap türü | Bireysel / İşletme / Yardım kuruluşu (kullanıcının beyanı). |
| İlan oluşturma | Başlık, açıklama, kategori, **yiyecek türü**, miktar + birim, **ağırlık**, isteğe bağlı **tahmini değer (TL)**, saklama koşulu, son tüketim tarihi, konum (+ mahalle), fotoğraf. |
| Konum | Cihaz konumu (GPS), haritadan elle seçim, elle koordinat. IP yalnızca şehir önerir. GPS'i olmayan cihazlar ve reddedilen izin için açık uyarılar. Konum ~100 m'ye yuvarlanır. |
| Keşfet | Arama, kategori / ülke / şehir / durum / mesafe filtreleri, uzaklığa göre sıralama, sayfalama. Filtreleme sunucuda yapılır. |
| Harita | Liste ile aynı veri. "Benim konumum" / "İlan konumu" tıklama modları, kullanıcı konumu ve doğruluk dairesi. |
| Mahallem | `/mahalle`: bir mahalledeki farklı kişi ve işletmelerin ürünleri tek ekranda; yardım kuruluşları için **toplu talep** (en fazla 20 ürün). |
| Rezervasyon | Atomik veritabanı fonksiyonu; **aynı ilan iki kişiye verilemez**. |
| Teslimat doğrulama | İlan sahibi "Teslim ettim", alıcı "Teslim aldım" der; ikisi de onaylayınca işlem tamamlanır. |
| Mesajlar | `/mesajlar`: sohbet listesi, okunmamış rozeti, okundu bilgisi, canlı yeni mesaj, eski mesajları sayfalama, başarısız mesajı tekrar deneme. Yalnızca ilgili kişiler yazışabilir. |
| Etki istatistikleri | Kurtarılan kg, önlenen CO₂e, tamamlanan bağış, işletme sayısı, beyan edilen ekonomik değer — **yalnızca tamamlanmış işlemlerden**. |
| CO₂e hesabı | Yiyecek türüne göre Poore & Nemecek (2018) / Our World in Data katsayıları. Tamamlanma anındaki değer kaydedilir; yöntem değişse de geçmiş değişmez. |
| Puan ve unvanlar | Puan defteri (işlem başına bir kez), işlem değerlendirmesi (1–5★), 5 otomatik unvan. |
| Profilim | Kullanıcı adı ve hesap türü, etki özeti, unvanlar, ilanlar ve işlem geçmişi. |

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
git clone https://github.com/J5A0NFE/GIDAPAY.git
cd GIDAPAY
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
| 7 | `supabase/migrations/005_impact_messaging_badges.sql` | Mahalle alanı, mesajlaşma kuralları ve okundu bilgisi, CO₂e katsayı tablosu, etki kayıtları, puan defteri, işlem değerlendirmesi, unvanlar, hesap türü, mahalle listesi ve toplu talep |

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
| `reviews` | Eski ilan yorumları (artık kullanılmıyor, veri korunur) | — |
| `transaction_reviews` | Tamamlanan işlem değerlendirmeleri (1–5★) | Yalnızca iki taraf okur; yazma yalnızca RPC ile. |
| `score_events` | Puan defteri | Kullanıcı kendi olaylarını okur; yazma yalnızca sunucuda. |
| `user_badges` | Kazanılan unvanlar | Herkes okur; yazma yalnızca sunucuda. |
| `emission_factors` | CO₂e katsayıları (kg CO₂e/kg) ve kaynakları | Herkes okur; yalnızca SQL Editor'dan değişir. |
| `app_admins` | Yönetici listesi | İstemciden erişilemez; SQL Editor'dan yönetilir. |

### Veritabanı fonksiyonları (RPC)

| Fonksiyon | Kim çağırır | Ne yapar |
| --- | --- | --- |
| `reserve_listing(ilan_id, not)` | Giriş yapmış alıcı | İlan satırını kilitler, müsaitliği kontrol eder, `pending` rezervasyon açar, ilanı `reserved` yapar. |
| `confirm_reservation(id)` | İlan sahibi | `pending` → `confirmed` |
| `cancel_reservation(id)` | İki taraf | `pending`/`confirmed` → `cancelled`, ilan tekrar `available`. Teslimat onayı başladıysa iptal edilemez. |
| `confirm_handover(id)` | İki taraf | Çağıranın kendi onayını kaydeder; iki onay tamamlanınca `completed`, ilan `delivered`, puanlar (+10 sahip, +5 alıcı). |
| `get_public_stats()` | Herkes | Ana sayfa etki istatistikleri (yalnızca tamamlanmış işlemler) ve puan sıralaması. |
| `review_transaction(id, puan, yorum)` | İki taraf | Tamamlanmış işlemi bir kez değerlendirir; puanı etkiler. |
| `user_impact(kullanıcı)` | Herkes | Kullanıcının verdiği/aldığı kg ve CO₂e, değerlendirme ortalaması. |
| `my_conversations()` | Giriş yapan | Sohbet listesi: son mesaj, okunmamış sayısı, rezervasyon durumu. |
| `mark_conversation_read(ilan, kişi)` | Giriş yapan | Sohbetteki gelen mesajları okundu yapar. |
| `neighborhood_overview(şehir)`, `cities_with_listings()` | Herkes | Mahalle ekranı özetleri. |
| `reserve_listings_bulk(ilanlar, not)` | Yardım kuruluşu hesabı | En fazla 20 ilan için toplu talep; müsait olmayanlar nedeniyle bildirilir. |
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

**Konum:** Haritanın üstündeki "Haritaya tıklayınca" seçimiyle haritaya tıklama ya **kendi konumunuzu** (yakındaki ilanlar ve mesafe için) ya da **paylaşacağınız ilanın konumunu** belirler. "Konumumu bul" cihaz konumunu kullanır; GPS'i olmayan bilgisayarlarda tarayıcı konumu tahmin eder ve uygulama bunu "yaklaşık" diye uyarır. Konumunuz yalnızca bu cihazda saklanır.

**Mesajlar:** İlan kartı veya detayındaki **Mesaj** düğmesi ilan sahibiyle sohbet açar. İlan sahibi, ilanındaki **Mesajlar** ile o ilana gelen sohbetleri görür. Menüde okunmamış mesaj sayısı gösterilir.

**Mahallem ve toplu talep:** `/mahalle` sayfasında şehir ve mahalle seçilir; ürünler paylaşan kişi/işletmeye göre gruplanır. Hesap türü **Yardım kuruluşu** olanlar ürünleri işaretleyip tek seferde talep edebilir; her ilan sahibine ayrı bir talep gider.

**Değerlendirme:** Teslimat tamamlanınca iki taraf Rezervasyonlarım sayfasında birbirini 1–5 yıldızla değerlendirebilir.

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
  mesajlar/page.tsx          Mesajlar (sohbet listesi + sohbet)
  mahalle/page.tsx           Mahallem (mahalle bazlı liste, toplu talep)
components/food-share/       Uygulama bileşenleri (kart, form, harita, rezervasyon kartı …)
contexts/food-share-context.tsx  Ortak veri katmanı (filtreler, sayfalama, işlemler)
lib/api/                     Supabase sorguları (listings, reservations, profiles, storage …)
lib/utils/listing-status.ts  Durum geçiş kuralları (arayüz tarafı)
lib/geo/location.ts          GPS, ters adres çözümleme, IP şehir önerisi, konum hatırlama
lib/emissions/food-co2.ts    CO₂e katsayıları ve hesap (veritabanı tablosuyla aynı)
contexts/inbox-context.tsx   Okunmamış mesaj sayısı ve canlı mesaj aboneliği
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

### CO₂e hesaplama yöntemi

`önlenen CO₂e (kg) = kurtarılan gıda (kg) × yiyecek türünün katsayısı (kg CO₂e/kg)`

- **Kaynak:** Poore, J. & Nemecek, T. (2018), *Science* 360(6392), 987–992; değerler Our World in Data'nın yayımladığı küresel ortalamalar (tedarik zinciri boyunca, arazi kullanımı değişimi dahil): https://ourworldindata.org/grapher/ghg-per-kg-poore . Carbon in Context (carbonincontext.org) da gıdalar için aynı kaynağı kullanıyor; sitenin diğer özellikleri kopyalanmadı.
- **Varsayımlar:** Çöp sahası metanı eklenmez (muhafazakâr). Değerler küreseldir; Türkiye'ye özgü kapsamlı bir gıda emisyon veri seti olmadığı için bu kaynak seçildi. Sığır eti için Türkiye'de yaygın olan süt/kombine sürü değeri ayrı seçenek olarak var. Karışık / hazır yemekler için kaynaklı değer yok; CO₂e'ye katılmaz, kg'a katılır. 1 L ≈ 1 kg.
- **Nerede:** Katsayılar `public.emission_factors` tablosunda ve `lib/emissions/food-co2.ts`'de; `tests/food-co2.test.ts` ikisinin aynı olduğunu doğrular. İlan kartındaki tahmin sunucuda hesaplanır.
- **Geçmiş tutarlılığı:** Teslimat tamamlandığında ağırlık, CO₂e, değer, tür ve yöntem sürümü `reservations` satırına kopyalanır. Ana sayfa ve profil yalnızca bu kopyaları toplar. 005'ten önce tamamlanmış işlemlerin o günkü değeri `legacy-category-v0` olarak korunur.

### Puan ve unvan kuralları

| Olay | Puan |
| --- | --- |
| Tamamlanan bağış (ilan sahibi) | +10 |
| Tamamlanan teslim alma (alıcı) | +5 |
| Aldığın değerlendirme | 5★ +3, 4★ +1, 3★ 0, 2★ −1, 1★ −2 |

Her olay `score_events` tablosuna (kullanıcı, neden, işlem) başına **bir kez** yazılır; `profiles.score` bu defterin toplamıdır (0'ın altına inmez). İptal edilen veya tamamlanmayan işlem puan vermez. 005 öncesindeki puanlar "legacy" olayı olarak korunur.

| Unvan | Koşul |
| --- | --- |
| İlk Bağış | 1 tamamlanmış bağış |
| Hayırsever | 10 tamamlanmış bağış |
| Gıda Kurtarıcısı | Verilen + alınan toplam ≥ 50 kg |
| Mahalle Kahramanı | Aynı mahallede 5 tamamlanmış bağış |
| Güvenilir Kullanıcı | ≥ 5 tamamlanmış işlem, ≥ 3 değerlendirme, ortalama ≥ 4, kendi iptalleri işlemlerin %20'sini geçmiyor |

Unvanlar `award_badges` fonksiyonunda, işlem tamamlandığında ve değerlendirme alındığında kontrol edilir; kazanılan unvan kalıcıdır.

### Mesajlaşma kuralları

Herkes bir ilanın **sahibine** o ilan hakkında yazabilir. İlan sahibi yalnızca kendisine o ilan hakkında yazmış ya da ilanı rezerve etmiş kişiye yazabilir. Gönderen adı ve zamanı sunucuda atanır; mesajlar sonradan değiştirilemez.

### Bilinen eksikler / sonraki adımlar

- Konum ve fotoğraf, ilan düzenleme penceresinden değiştirilemez (ilan silinip yeniden açılabilir).
- Hesap türü (işletme / yardım kuruluşu) kullanıcının beyanıdır; doğrulama yoktur. İşletmelere özel yönetim paneli bu aşamada yapılmadı.
- Ekonomik değer, ilan sahibinin isteğe bağlı beyanına dayanır; beyan edilmeyen işlemler toplama girmez (ana sayfada kaç işlemin değer içerdiği yazılır).
- Bir ilan silinirse o ilana ait mesajlar da silinir (veritabanında `on delete cascade`). Rezerve / teslim edilmiş ilanlar silinemediği için tamamlanan işlemlerin mesajları korunur.
- `mark_expired_listings` otomatik çalışmaz; arayüz tarihi geçen ilanları zaten listelemez. İsterseniz pg_cron ile günlük çalıştırılabilir.
- Mesafe sıralaması yüklenmiş sayfalar içinde yapılır; mesafe filtresi sunucuda uygulanır.
- E-posta / push bildirimi yoktur; yeni mesajlar uygulama açıkken bildirilir.
- Eski `reviews` tablosu (ilan yorumları) artık kullanılmıyor ama verisi silinmedi.
- Lint'te 24 uyarı var (0 hata): çoğu `react-hooks/set-state-in-effect` kuralının veri yükleme kalıbı için verdiği uyarılar.
