import type { Metadata } from 'next'

import { currentHost, currentOrigin, isPlatformHost } from '@/lib/host'
import { jsonLdString, localBusinessJsonLd, siteMetadata } from '@/lib/seo'
import { loadSite } from '@/lib/site'
import { PlatformStatus } from '@/components/PlatformStatus'
import { SiteUnavailable } from '@/components/SiteUnavailable'

/**
 * De klant-site.
 *
 * Elk verzoek draagt zijn eigen domein mee, dus deze ene route rendert elke
 * klant-site: host opzoeken, template pakken, content erin. Op het platformdomein
 * zelf hoort geen klant, dus dat krijgt de statuspagina.
 */

/** Domeinafhankelijk, dus nooit op buildtijd vastleggen. */
export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const host = await currentHost()
  if (isPlatformHost(host)) {
    return { title: 'Minterest Websites', robots: { index: false, follow: false } }
  }

  const result = await loadSite(host)
  if (!result.ok) {
    return { title: 'Deze website is nog niet actief', robots: { index: false, follow: false } }
  }

  return siteMetadata(result.site.content, await currentOrigin())
}

export default async function Page() {
  const host = await currentHost()

  if (isPlatformHost(host)) {
    return <PlatformStatus host={host} />
  }

  const result = await loadSite(host)
  if (!result.ok) {
    return <SiteUnavailable host={host} reason={result.reason} />
  }

  const { template, content } = result.site
  const { Component, fonts } = template
  const origin = await currentOrigin()

  // Elk template brengt zijn eigen typografie mee; alleen die van deze klant laden.
  const fontHref = `https://fonts.googleapis.com/css2?${fonts
    .map((f) => `family=${f}`)
    .join('&')}&display=swap`

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      <link rel="stylesheet" href={fontHref} />
      <script
        type="application/ld+json"
        // Server-side samengesteld en geescaped: klantcontent kan hier niet
        // uit het script-blok breken.
        dangerouslySetInnerHTML={{ __html: jsonLdString(localBusinessJsonLd(content, origin)) }}
      />
      <Component content={content} />
    </>
  )
}
