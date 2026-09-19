import Link from 'next/link'

import { Binnenkort } from '@/components/Shell'
import { requireCustomer } from '@/lib/auth'
import { loadOwnSite } from '@/lib/site'

export const dynamic = 'force-dynamic'

const STATUS_TEKST: Record<string, string> = {
  concept: 'We richten je site nog in.',
  wacht_op_domein: 'Klaar zodra je domein goed staat.',
  live: 'Je site staat online.',
  gepauzeerd: 'Je site staat tijdelijk offline.',
  gearchiveerd: 'Deze site is gearchiveerd.',
}

export default async function KlantOverzicht() {
  const user = await requireCustomer()
  const bundle = await loadOwnSite()

  return (
    <div className="grid gap-8">
      <div>
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
          Welkom
        </span>
        <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">
          {user.fullName ?? 'Jouw omgeving'}
        </h1>
      </div>

      {bundle && (
        <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">{bundle.site.name || 'Mijn website'}</h2>
              <p className="mt-1 font-sans text-sm text-near-black/60">
                {bundle.site.primary_domain ?? 'nog geen domein gekoppeld'}
                {' - '}
                {STATUS_TEKST[bundle.site.status] ?? bundle.site.status}
              </p>
            </div>
            <Link
              href="/klant/website"
              className="rounded-xl bg-emerald px-4 py-2 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep"
            >
              Pas je website aan
            </Link>
          </div>

          {bundle.content.draft !== null && (
            <p className="rounded-xl bg-mint/15 px-4 py-2.5 font-sans text-sm text-emerald-deep">
              Je hebt wijzigingen klaarstaan die nog niet online zijn.
            </p>
          )}
        </section>
      )}

      <Binnenkort
        titel="Wat er nog bij komt"
        fase="fase 4 en 5"
        punten={[
          'Je plan en je factuurhistorie',
          'De status van je domein met de DNS-instructies',
          'De assistent die je site voor je aanpast (Groei en Pro)',
        ]}
      />
    </div>
  )
}
