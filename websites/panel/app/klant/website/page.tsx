import type { SiteContent } from '@minterest/websites-shared'

import { requireCustomer } from '@/lib/auth'
import { loadOwnSite, workingContent } from '@/lib/site'
import { Editor } from '@/components/editor/Editor'

/**
 * "Mijn website": de editor van de klant.
 *
 * Sinds ronde 2 mag elke klant zelf bewerken, ook op Start. Het verschil tussen
 * de plannen zit niet meer in wie er mag, maar in hoeveel hulp je krijgt.
 */
export const dynamic = 'force-dynamic'

export default async function MijnWebsite() {
  await requireCustomer()

  const bundle = await loadOwnSite()

  if (!bundle) {
    return (
      <Leeg
        titel="Je website wordt klaargezet"
        tekst="Zodra wij je site hebben ingericht, staat hij hier en kun je zelf aan de slag. Je krijgt bericht wanneer dat zover is."
      />
    )
  }

  const content = workingContent(bundle.content)

  if (!content) {
    return (
      <Leeg
        titel="Je website wordt gevuld"
        tekst="We zijn bezig met de eerste versie van je teksten. Zodra die klaarstaat, kun je hier alles zelf aanpassen."
      />
    )
  }

  return (
    <Editor
      siteId={bundle.site.id}
      siteNaam={bundle.site.name || 'Mijn website'}
      domein={bundle.site.primary_domain}
      start={content as SiteContent}
      heeftConcept={bundle.content.draft !== null}
      revisies={bundle.revisions}
    />
  )
}

function Leeg({ titel, tekst }: { titel: string; tekst: string }) {
  return (
    <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
      <h1 className="text-xl font-semibold">{titel}</h1>
      <p className="mt-2 max-w-prose font-sans text-sm text-near-black/65">{tekst}</p>
    </section>
  )
}
