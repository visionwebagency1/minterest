import type { Metadata } from 'next'

import type { SiteContent } from '@minterest/websites-shared'

/**
 * De metadata van een klant-site.
 *
 * Hier zit het verschil met de oude Vite-opzet van minterest.nl: elke klant-site
 * wordt server-side gerenderd en krijgt zijn eigen title, description, canonical
 * en OG-tags. Een crawler krijgt dus een volledige pagina, geen lege shell.
 *
 * De klant hoeft hier niets voor in te vullen. Laat hij het seo-blok leeg, dan
 * leiden we alles af uit zijn bedrijfsgegevens en zijn hero.
 */

/** Knipt netjes af op een woordgrens, zodat Google geen halve zin toont. */
function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  const cut = clean.slice(0, max)
  const space = cut.lastIndexOf(' ')
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[.,;:]$/, '')}...`
}

/** Bedrijfsnaam plus plaats: waar lokale bezoekers daadwerkelijk op zoeken. */
export function defaultTitle(content: SiteContent): string {
  const { business } = content
  const claim = business.claim?.trim()
  if (claim) return truncate(`${business.name} | ${claim}`, 60)
  if (business.city) return truncate(`${business.name} in ${business.city}`, 60)
  return business.name
}

export function defaultDescription(content: SiteContent): string {
  return truncate(content.hero.text || content.intro.body?.[0] || '', 155)
}

export function siteMetadata(content: SiteContent, origin: string): Metadata {
  const title = content.seo?.title?.trim() || defaultTitle(content)
  const description = content.seo?.description?.trim() || defaultDescription(content)
  const image = content.seo?.image || content.hero.image
  const url = `${origin}/`

  return {
    metadataBase: new URL(origin),
    title,
    description,
    alternates: { canonical: url },
    // Klant-sites moeten juist wel gevonden worden: dit overschrijft de
    // noindex die de platformschil standaard zet.
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      locale: 'nl_NL',
      siteName: content.business.name,
      title,
      description,
      url,
      images: image ? [{ url: image }] : undefined,
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      images: image ? [image] : undefined,
    },
  }
}

/**
 * LocalBusiness-markup. Bijna elke klant hier is een lokaal bedrijf, en dit is
 * wat Google nodig heeft voor een kaartvermelding en voor openingstijden in de
 * zoekresultaten. Gratis zichtbaarheid die geen enkele klant zelf zou regelen.
 */
export function localBusinessJsonLd(content: SiteContent, origin: string) {
  const { business } = content
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: business.name,
    description: defaultDescription(content),
    url: `${origin}/`,
    telephone: business.phone || undefined,
    email: business.email || undefined,
    image: content.hero.image ? `${origin}${content.hero.image}` : undefined,
    address: business.street
      ? {
          '@type': 'PostalAddress',
          streetAddress: business.street,
          postalCode: business.postcode,
          addressLocality: business.city,
          addressCountry: 'NL',
        }
      : undefined,
    areaServed: business.area || business.city || undefined,
    openingHours: business.hours
      ?.filter((h) => h.time && !/gesloten/i.test(h.time))
      .map((h) => `${h.days} ${h.time}`),
  }
}

/**
 * JSON-LD veilig als string. De content komt van de klant, en een bedrijfsnaam
 * met een `</script>` erin zou anders uit het script-blok breken. Het escapen
 * van `<` is genoeg en blijft geldige JSON.
 */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
