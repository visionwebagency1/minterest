import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { SiteContent } from '@minterest/websites-shared'

import { requireAdmin } from '@/lib/auth'
import { loadOwnSite, workingContent } from '@/lib/site'
import { Editor } from '@/components/editor/Editor'

export const dynamic = 'force-dynamic'

/**
 * De content van een klant-site bewerken als admin. Exact dezelfde editor die
 * de klant gebruikt, alleen met 'admin' als bron in de geschiedenis, zodat je
 * later kunt zien wie wat heeft veranderd.
 */
export default async function AdminContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params

  const bundle = await loadOwnSite(id)
  if (!bundle) notFound()

  const content = workingContent(bundle.content)
  if (!content) {
    return (
      <div className="grid gap-4">
        <Link href={`/admin/sites/${id}`} className="font-sans text-sm text-emerald hover:underline">
          Terug naar de site
        </Link>
        <p className="rounded-2xl border border-emerald-deep/10 bg-white p-6 font-sans text-sm text-near-black/60">
          Deze site heeft nog geen content. Kies een template en neem de klant opnieuw aan,
          of vul de content aan vanuit de database.
        </p>
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <Link href={`/admin/sites/${id}`} className="font-sans text-sm text-emerald hover:underline">
        Terug naar de site
      </Link>
      <Editor
        siteId={bundle.site.id}
        siteNaam={bundle.site.name || 'Website'}
        domein={bundle.site.primary_domain}
        start={content as SiteContent}
        heeftConcept={bundle.content.draft !== null}
        revisies={bundle.revisions}
        bron="admin"
      />
    </div>
  )
}
