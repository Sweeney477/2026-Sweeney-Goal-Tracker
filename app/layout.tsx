import type { Metadata, Viewport } from 'next'
import { PwaUpdateToast } from '@/components/pwa-update-toast'
import { brand } from '@/lib/config/brand'
import { getBasePath } from '@/lib/supabase/env'
import './globals.css'

// Next 14 metadata does not reliably prefix absolute `/…` icon/manifest hrefs
// with `basePath`, so include it explicitly (same helper as middleware).
const basePath = getBasePath()

export const metadata: Metadata = {
  title: brand.name,
  description: brand.description,
  manifest: `${basePath}/manifest.webmanifest`,
  applicationName: brand.name,
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: brand.name,
  },
  icons: {
    icon: [
      { url: `${basePath}/icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { url: `${basePath}/icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: `${basePath}/icons/apple-touch-icon.png`, sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f4eb' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1715' },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans">
        {children}
        <PwaUpdateToast />
      </body>
    </html>
  )
}
