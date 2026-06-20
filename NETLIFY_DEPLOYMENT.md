# GıdaPay (GidaPay) - Netlify Deployment Rehberi

## Adim 1: Projeyi Indir

v0'dan projeyi indir:

1. Sag ustteki uc nokta menusune tikla
2. "Download ZIP" secenegini sec
3. ZIP dosyasini bir klasore cikar

## Adim 2: GitHub'a Yukle

```bash
# Klasore git
cd gidapay

# Git baslat
git init

# Dosyalari ekle
git add .

# Ilk commit
git commit -m "Initial commit - GidaPay"

# GitHub'da yeni repo olustur ve bagla
git remote add origin https://github.com/KULLANICI_ADIN/gidapay.git
git branch -M main
git push -u origin main
```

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

Proje klasorune `netlify.toml` dosyasi ekle (asagida otomatik olusturdum)

## Adim 4: Environment Variables (Cevre Degiskenleri)

Netlify Dashboard'da:

1. Site ayarlarina git
2. "Environment variables" bolumune git
3. Su degiskenleri ekle:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6...
```

### Supabase Anahtarlarini Nereden Alirsin?

1. [Supabase Dashboard](https://supabase.com/dashboard) git
2. Projenizi sec (veya yeni olustur)
3. Sol menude "Settings" > "API" tikla
4. Orada bulacaksin:
  - **Project URL** = `NEXT_PUBLIC_SUPABASE_URL`
  - **anon public** = `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - **service_role** = `SUPABASE_SERVICE_ROLE_KEY` (gizli tut!)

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

# Lint kontrol
npm run lint
```

## Dosya Yapisi

```
foodshare/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   └── food-share/
│       ├── header.tsx
│       ├── hero.tsx
│       ├── dashboard-stats.tsx
│       ├── food-listings.tsx
│       ├── food-card.tsx
│       ├── map-section.tsx
│       ├── share-form.tsx
│       └── footer.tsx
├── lib/
│   └── supabase.ts
├── .env.local (lokal icin - git'e ekleme!)
├── .env.example
├── netlify.toml
└── package.json
```

## Onemli Notlar

- `.env.local` dosyasini ASLA GitHub'a yukleme!
- `SUPABASE_SERVICE_ROLE_KEY` cok gizli, sadece server-side'da kullan
- Her deploy'da environment variables otomatik yuklenir

