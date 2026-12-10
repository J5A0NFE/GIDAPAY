# GıdaPay (GidaPay) - Netlify Deployment Rehberi

> Ön koşul: Supabase'de `supabase/` klasöründeki SQL dosyaları (004 dahil) çalıştırılmış olmalı. Bkz. [README.md](README.md).

## Adim 1-2: Kod GitHub'da

Proje [J5A0NFE/GIDAPAY](https://github.com/J5A0NFE/GIDAPAY) reposundadır. Netlify bu repoya bağlanır; her `main` push'unda otomatik yayınlanır.

## Adim 3: Netlify Ayarlari

### 3.1 Netlify'da Yeni Site Olustur

1. [Netlify](https://netlify.com) hesabina giris yap
2. "Add new site" > "Import an existing project" tikla
3. GitHub'i sec ve repo'nu bagla

### 3.2 Build Ayarlari

Netlify'da su ayarlari yap:


| Ayar                  | Deger           |
| --------------------- | --------------- |
| **Build command**     | `npm run build` |
| **Publish directory** | `.next`         |
| **Node version**      | `20`            |


### 3.3 netlify.toml Dosyasi

`netlify.toml` repoda hazır; build komutu, publish klasörü, Node 20 ve `@netlify/plugin-nextjs` burada tanımlı. Ek ayar gerekmez.

## Adim 4: Environment Variables (Cevre Degiskenleri)

Netlify Dashboard'da:

1. Site ayarlarina git
2. "Environment variables" bolumune git
3. Su degiskenleri ekle:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
NEXT_PUBLIC_ADMIN_EMAILS=admin@example.com   # isteğe bağlı
```

`SUPABASE_SERVICE_ROLE_KEY` bu projede **kullanılmaz**; Netlify'a eklemenize gerek yoktur.

### Supabase Anahtarlarini Nereden Alirsin?

1. [Supabase Dashboard](https://supabase.com/dashboard) git
2. Projenizi sec (veya yeni olustur)
3. Sol menude "Settings" > "API" tikla
4. Orada bulacaksin:
  - **Project URL** = `NEXT_PUBLIC_SUPABASE_URL`
  - **anon public** = `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - **service_role**: KULLANMAYIN (RLS'i atlar; frontend'e asla eklenmemeli)

## Adim 5: Deploy Et

1. Tum ayarlari yaptiktan sonra "Deploy site" tikla
2. Build islemi 2-3 dakika surer
3. Tamamlaninca site URL'ini alirsin

## Sorun Giderme

### Build Hatasi Aliyorsan

1. Node versiyonunu kontrol et (20 olmali)
2. `package-lock.json` dosyasini sil ve tekrar `npm install` yap
3. Lokal'de `npm run build` calistirip hata var mi kontrol et

### Environment Variables Calismiyorsa

- Degiskenlerin basinda ve sonunda bosluk olmadigindan emin ol
- `NEXT_PUBLIC`_ ile baslayan degiskenler client-side'da gorunur
- Diger degiskenler sadece server-side'da calisir

### Supabase Baglanti Hatasi

1. Supabase URL'inin dogru oldugundan emin ol
2. Anon key'in dogru kopyalandigindan emin ol
3. Supabase projesinde "Enable API" acik mi kontrol et

## Yararli Komutlar

```bash
# Lokal'de test et
npm run dev

# Production build test
npm run build
npm run start

# Lint, tip ve test kontrolleri
npm run lint
npm run typecheck
npm test
```

## Dosya Yapisi

Güncel klasör yapısı için [README.md → Geliştirme notları](README.md#geliştirme-notları).

## Onemli Notlar

- `.env.local` dosyasini ASLA GitHub'a yukleme!
- `service_role` anahtarını hiçbir zaman frontend'e veya `NEXT_PUBLIC_` değişkenine koyma
- Supabase **Authentication → URL Configuration** kısmına Netlify adresini (Site URL + Redirect URL) ekle
- Her deploy'da environment variables otomatik yuklenir

