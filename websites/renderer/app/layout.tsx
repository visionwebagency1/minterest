import type { Metadata } from 'next'

import './globals.css'

/**
 * Root-layout van de renderer.
 *
 * Bewust zo kaal mogelijk. Dit is de schil van het PLATFORM, maar hij staat om
 * elke klant-site heen, en een klant-site moet volledig zijn eigen uiterlijk en
 * zijn eigen typografie bepalen. Daarom laadt deze layout geen merkfonts van
 * Minterest: de templates laden hun eigen Google Fonts, en onze eigen pagina's
 * halen de merkfonts binnen via PlatformShell.
 *
 * De metadata hier is alleen een vangnet. Een live klant-site overschrijft hem
 * volledig in generateMetadata, inclusief de robots-regel.
 */
export const metadata: Metadata = {
  title: 'Minterest Websites',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body>{children}</body>
    </html>
  )
}
