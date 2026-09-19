import { currentHost, currentOrigin, isPlatformHost } from '@/lib/host'
import { loadSite } from '@/lib/site'

/**
 * sitemap.xml per klant-site.
 *
 * De templates zijn nu een doorlopende pagina met ankers, dus de sitemap bevat
 * die ene url. Zodra een template meerdere pagina's krijgt, komen die hier
 * vanzelf bij: de lijst wordt dan uit de content van de site afgeleid.
 */
export const dynamic = 'force-dynamic'

export async function GET() {
  const host = await currentHost()

  if (isPlatformHost(host)) {
    return new Response('Niet beschikbaar op het platformdomein.', { status: 404 })
  }

  const result = await loadSite(host)
  if (!result.ok) {
    return new Response('Deze site is nog niet actief.', { status: 404 })
  }

  const origin = await currentOrigin()
  const urls = ['/']

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (path) => `  <url>
    <loc>${origin}${path}</loc>
    <changefreq>monthly</changefreq>
  </url>`,
  )
  .join('\n')}
</urlset>
`

  return new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
