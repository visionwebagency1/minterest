import { notFound } from 'next/navigation'

import { requireAdmin } from '@/lib/auth'
import { site, templates } from '@/lib/admin'
import { loadOwnSite } from '@/lib/site'
import { SiteDetail } from './SiteDetail'

export const dynamic = 'force-dynamic'

export default async function SitePagina({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params

  // loadOwnSite() met een id: als admin geeft RLS gewoon elke site terug, dus
  // dezelfde functie werkt voor beide kanten van het panel.
  const [rij, alleTemplates, bundle] = await Promise.all([site(id), templates(), loadOwnSite(id)])
  if (!rij) notFound()

  return (
    <SiteDetail
      site={rij}
      templates={alleTemplates}
      heeftConcept={bundle?.content.draft != null}
      isGepubliceerd={Boolean(bundle?.content.published_at)}
    />
  )
}
