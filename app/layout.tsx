import type { Metadata } from 'next'
import { Syne, DM_Sans } from 'next/font/google'
import './globals.css'
import { ToastProvider } from '@/components/toast-provider'
import { ThemeProvider } from '@/components/theme-provider'
import { AppShell } from '@/components/food-share/app-shell'

const syne = Syne({ 
  subsets: ["latin"],
  variable: '--font-sans',
  display: 'swap',
});

const dmSans = DM_Sans({ 
  subsets: ["latin"],
  variable: '--font-body',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GidaPay — Topluluk Gıda Paylaşımı',
  description:
    'Fazla gıdayı komşularınızla paylaşın. GıdaPay ile israfı azaltın, topluluğunuzu güçlendirin.',
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" className={`${syne.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <body className="font-sans antialiased overflow-x-hidden">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
          <AppShell>{children}</AppShell>
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  )
}
