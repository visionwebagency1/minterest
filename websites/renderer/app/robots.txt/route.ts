import { currentHost, currentOrigin, isPlatformHost } from '@/lib/host'
import { loadSite } from '@/lib/site'

/**
 * robots.txt per klant-site.
 *
 * Het antwoord hangt af van het domein, want op een gedeelde renderer moet elk
 * domein zijn eigen sitemap noemen. Het platformdomein en sites die nog niet
 * live zijn worden juist volledig geweerd: daar staat niets dat in Google hoort.
 */
export const dynamic = 'force-dynamic'

function text(body: string) {
  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}

export async function GET() {
  const host = await currentHost()

  if (isPlatformHost(host)) {
    return text('User-agent: *\nDisallow: /\n')
  }

  const result = await loadSite(host)
  if (!result.ok) {
    return text('User-agent: *\nDisallow: /\n')
  }

  const origin = await currentOrigin()
  return text(`User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`)
}
