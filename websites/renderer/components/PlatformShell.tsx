import type { ReactNode } from 'react'

/**
 * De schil van onze eigen pagina's: statuspagina, 404, "nog niet actief".
 *
 * Klant-sites brengen hun eigen kleuren en typografie mee, dus de body is
 * standaard neutraal wit. Alleen deze pagina's zijn van Minterest zelf en
 * krijgen daarom hier de merkkleuren en de merkfonts.
 */
export function PlatformShell({ children }: { children: ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="" />
      <link
        rel="stylesheet"
        href="https://api.fontshare.com/v2/css?f[]=clash-display@600&f[]=satoshi@400,500&display=swap"
      />
      <main className="platform mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-24">
        {children}
      </main>
    </>
  )
}
