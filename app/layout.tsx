import type { Metadata, Viewport } from 'next'
import './globals.css'
import './hub-clean.css'
import './hub-final.css'
import './hub-scene-controls.css'
import './home-account-glass.css'
import './home-welcome.css'
import './i18n.css'
import './privacy.css'
import { AmbientSoundProvider } from '@/components/ambient-sound'
import { PrivacyProvider } from '@/components/privacy-consent'
import { I18nProvider } from '@/components/i18n-provider'
import { BackgroundProvider } from '@/components/BackgroundManager'
import { PwaUpdater } from '@/components/PwaUpdater'
import { PublicDomainNavigation } from '@/components/PublicDomainNavigation'
import { Toaster } from '@/components/ui/toast'
import { AuthProvider } from '@/lib/auth-context'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://ajnliq128.com'),
  title: 'AJNLIQ128 — FUEGO',
  description: 'Enter the AJNLIQ128 constellation.',
  generator: 'FUEGO',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    title: 'AJNLIQ128',
    statusBarStyle: 'black-translucent',
  },
  openGraph: {
    images: ['/opengraph-image.png'],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/twitter-image.png'],
  },
  icons: {
    icon: [
      { url: '/icon-32x32.png', sizes: '32x32' },
      { url: '/icon-192x192.png', sizes: '192x192' },
      { url: '/icon-512x512.png', sizes: '512x512' },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className="antialiased bg-transparent">
        <I18nProvider>
        <AuthProvider>
          <PrivacyProvider>
          <AmbientSoundProvider>
          <BackgroundProvider renderBackground={false}>
            <Toaster>{children}</Toaster>
            <PwaUpdater />
            <PublicDomainNavigation />
          </BackgroundProvider>
          </AmbientSoundProvider>
          </PrivacyProvider>
        </AuthProvider>
        </I18nProvider>
      </body>
    </html>
  )
}
