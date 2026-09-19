import { requireCustomer } from '@/lib/auth'
import { loadOwnSite } from '@/lib/site'
import { isAssistentConfigured } from '@/lib/env'
import { Chat } from './Chat'
import { meterStand } from './acties'

export const dynamic = 'force-dynamic'

/**
 * De assistent van de klant. Alleen bij Groei en Pro, en dat wordt niet hier
 * bepaald maar door het plan: de inbegrepen minuten komen uit web_plans, via
 * web_ai_periode(). Start heeft er nul, dus die ziet het uitlegscherm.
 */
export default async function AssistentPagina() {
  await requireCustomer()

  const bundle = await loadOwnSite()
  if (!bundle) {
    return (
      <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6">
        <h1 className="text-xl font-semibold">Je website wordt klaargezet</h1>
        <p className="mt-2 font-sans text-sm text-near-black/65">
          Zodra je site er staat, kun je hier je wijzigingen laten doen.
        </p>
      </section>
    )
  }

  if (!isAssistentConfigured) {
    return (
      <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6">
        <h1 className="text-xl font-semibold">De assistent is nog niet ingesteld</h1>
        <p className="mt-2 max-w-prose font-sans text-sm text-near-black/65">
          Er ontbreekt een instelling aan onze kant. We lossen het op; gebruik zolang de
          editor om je website zelf aan te passen.
        </p>
      </section>
    )
  }

  const periode = await meterStand(bundle.site.id)
  const totaal = (periode?.minutes_included ?? 0) + (periode?.minutes_extra ?? 0)

  return (
    <Chat
      siteId={bundle.site.id}
      minutenOver={periode?.minutes_left ?? 0}
      minutenTotaal={totaal}
      heeftAssistent={totaal > 0}
      startThread={null}
    />
  )
}
