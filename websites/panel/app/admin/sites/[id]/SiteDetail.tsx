'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import type { SiteRij, TemplateRij } from '@/lib/admin'
import { siteBijwerken, siteLive, type Uitkomst } from '../acties'

/**
 * Een site beheren: naam, domein, template en status.
 *
 * Bewust weinig knoppen. Alles wat met de inhoud te maken heeft, gebeurt in de
 * editor, en dat is exact dezelfde editor als die de klant gebruikt. Twee
 * verschillende bewerkschermen zouden binnen een maand uit elkaar lopen.
 */

const veld =
  'w-full rounded-xl border border-emerald-deep/15 bg-white px-3.5 py-2.5 font-sans text-sm outline-none transition-colors focus:border-emerald'

const STATUSSEN = [
  { waarde: 'concept', label: 'Concept' },
  { waarde: 'wacht_op_domein', label: 'Wacht op domein' },
  { waarde: 'gepauzeerd', label: 'Gepauzeerd' },
  { waarde: 'gearchiveerd', label: 'Gearchiveerd' },
]

export function SiteDetail({
  site,
  templates,
  heeftConcept,
  isGepubliceerd,
  domeinWerkt,
}: {
  site: SiteRij
  templates: TemplateRij[]
  heeftConcept: boolean
  isGepubliceerd: boolean
  /** Wijst de DNS naar ons en staat het eigendom vast? */
  domeinWerkt: boolean
}) {
  const router = useRouter()
  const [bezig, start] = useTransition()
  const [melding, setMelding] = useState<Uitkomst | null>(null)

  const [naam, setNaam] = useState(site.name ?? '')
  const [domein, setDomein] = useState(site.primary_domain ?? '')
  const [template, setTemplate] = useState(site.template_id ?? '')

  function doe(actie: () => Promise<Uitkomst>) {
    start(async () => {
      const uit = await actie()
      setMelding(uit)
      if (uit.ok) router.refresh()
    })
  }

  const kanLive = isGepubliceerd && domeinWerkt

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/admin/sites" className="font-sans text-sm text-emerald hover:underline">
            Terug naar sites
          </Link>
          <h1 className="mt-2 text-2xl font-semibold md:text-3xl">{site.name || 'Naamloos'}</h1>
          <p className="mt-1 font-sans text-sm text-near-black/55">
            {site.customers?.company_name ?? 'onbekende klant'} - plan {site.tier} - status{' '}
            {site.status.replace(/_/g, ' ')}
          </p>
        </div>
        <Link
          href={`/admin/sites/${site.id}/content`}
          className="rounded-xl bg-emerald px-5 py-2.5 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep"
        >
          Content bewerken
        </Link>
      </div>

      {melding && (
        <p
          className={`rounded-xl px-4 py-2.5 font-sans text-sm ${
            melding.ok ? 'bg-mint/15 text-emerald-deep' : 'bg-amber-500/10 text-amber-800'
          }`}
        >
          {melding.bericht}
        </p>
      )}

      {heeftConcept && (
        <p className="rounded-xl bg-mint/15 px-4 py-2.5 font-sans text-sm text-emerald-deep">
          Er staat een concept klaar dat nog niet online is.
        </p>
      )}

      <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <h2 className="text-lg font-semibold">Instellingen</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="font-sans text-sm font-medium">Naam</span>
            <input className={veld} value={naam} onChange={(e) => setNaam(e.target.value)} />
          </label>

          <label className="grid gap-1.5">
            <span className="font-sans text-sm font-medium">Domein</span>
            <input
              className={veld}
              value={domein}
              placeholder="kapsalonnoor.nl"
              onChange={(e) => setDomein(e.target.value)}
            />
          </label>

          <label className="grid gap-1.5">
            <span className="font-sans text-sm font-medium">Template</span>
            <select className={veld} value={template} onChange={(e) => setTemplate(e.target.value)}>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <span className="font-sans text-xs text-near-black/45">
              Wisselen kan altijd: de content past in elk template.
            </span>
          </label>
        </div>

        <div>
          <button
            type="button"
            disabled={bezig}
            onClick={() =>
              doe(() =>
                siteBijwerken(site.id, { name: naam, primary_domain: domein, template_id: template }),
              )
            }
            className="rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium transition hover:border-emerald disabled:opacity-50"
          >
            Opslaan
          </button>
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <div>
          <h2 className="text-lg font-semibold">Status</h2>
          <p className="mt-1 max-w-prose font-sans text-sm text-near-black/60">
            Live zetten kan pas als het domein echt werkt en er content is gepubliceerd.
            Anders staat er een site op een adres dat niemand bereikt, of krijgt de bezoeker
            de pagina &quot;bijna klaar&quot; op een domein dat de klant al heeft rondgestuurd.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={bezig || site.status === 'live' || !kanLive}
            title={
              !isGepubliceerd
                ? 'Er is nog geen content gepubliceerd'
                : !domeinWerkt
                  ? 'Het domein wijst nog niet naar ons'
                  : undefined
            }
            onClick={() => doe(() => siteLive(site.id))}
            className="rounded-xl bg-emerald px-4 py-2 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep disabled:opacity-40"
          >
            Zet de site live
          </button>
          {STATUSSEN.map((s) => (
            <button
              key={s.waarde}
              type="button"
              disabled={bezig || site.status === s.waarde}
              onClick={() => doe(() => siteBijwerken(site.id, { status: s.waarde }))}
              className="rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium transition hover:border-emerald disabled:opacity-40"
            >
              {s.label}
            </button>
          ))}
        </div>

        {site.primary_domain && site.status === 'live' && (
          <p className="font-sans text-sm text-near-black/60">
            Online op{' '}
            <a
              className="font-semibold text-emerald hover:underline"
              href={`https://${site.primary_domain}`}
              target="_blank"
              rel="noopener"
            >
              {site.primary_domain}
            </a>
          </p>
        )}
      </section>
    </div>
  )
}
