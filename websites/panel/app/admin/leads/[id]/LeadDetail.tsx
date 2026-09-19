'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import type { LeadRij, PlanRij, TemplateRij } from '@/lib/admin'
import { klantAannemen, statusZetten, type Uitkomst } from '../acties'

/**
 * Een aanvraag, en wat je ermee kunt.
 *
 * De belangrijkste knop is "klant aannemen": die maakt in een handeling de
 * klant, de site en de eerste content aan. Zonder dat scherm begint elke nieuwe
 * klant met handwerk in de SQL-editor, en dan schaalt dit product niet.
 */

const STATUSSEN = [
  { waarde: 'nieuw', label: 'Nieuw' },
  { waarde: 'gelezen', label: 'Gelezen' },
  { waarde: 'in_behandeling', label: 'In behandeling' },
  { waarde: 'afgehandeld', label: 'Afgehandeld' },
]

const knop =
  'rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium transition hover:border-emerald disabled:opacity-50'

export function LeadDetail({
  lead,
  templates,
  plannen,
}: {
  lead: LeadRij
  templates: TemplateRij[]
  plannen: PlanRij[]
}) {
  const router = useRouter()
  const [bezig, start] = useTransition()
  const [melding, setMelding] = useState<Uitkomst | null>(null)

  const [template, setTemplate] = useState(lead.template_id ?? templates[0]?.id ?? '')
  const [tier, setTier] = useState<'start' | 'groei' | 'pro'>(
    (plannen.find((p) => p.id === lead.plan_id)?.slug as 'start' | 'groei' | 'pro') ?? 'start',
  )

  function doe(actie: () => Promise<Uitkomst>) {
    start(async () => {
      const uit = await actie()
      setMelding(uit)
      if (uit.ok && uit.siteId) router.push(`/admin/sites/${uit.siteId}`)
      else if (uit.ok) router.refresh()
    })
  }

  return (
    <div className="grid gap-6">
      <div>
        <Link href="/admin/leads" className="font-sans text-sm text-emerald hover:underline">
          Terug naar aanvragen
        </Link>
        <h1 className="mt-2 text-2xl font-semibold md:text-3xl">
          {lead.company || lead.name || 'Naamloze aanvraag'}
        </h1>
        <p className="mt-1 font-sans text-sm text-near-black/55">
          Binnengekomen via {lead.source} op{' '}
          {new Date(lead.created_at).toLocaleString('nl-NL', {
            day: 'numeric',
            month: 'long',
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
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

      <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <h2 className="text-lg font-semibold">Gegevens</h2>
        <dl className="grid gap-3 font-sans text-sm sm:grid-cols-2">
          <Regel label="Contactpersoon" waarde={lead.name} />
          <Regel label="Bedrijf" waarde={lead.company} />
          <Regel label="E-mail" waarde={lead.email} href={lead.email ? `mailto:${lead.email}` : undefined} />
          <Regel label="Telefoon" waarde={lead.phone} href={lead.phone ? `tel:${lead.phone}` : undefined} />
          <Regel label="Gewenst domein" waarde={lead.desired_domain} />
          <Regel
            label="Gekozen plan"
            waarde={plannen.find((p) => p.id === lead.plan_id)?.name ?? null}
          />
          <Regel
            label="Gekozen template"
            waarde={templates.find((t) => t.id === lead.template_id)?.name ?? null}
          />
        </dl>
        {lead.message && (
          <div>
            <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-near-black/45">
              Bericht
            </dt>
            <p className="mt-1.5 whitespace-pre-line font-sans text-sm leading-relaxed text-near-black/75">
              {lead.message}
            </p>
          </div>
        )}
      </section>

      <section className="grid gap-4 rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <h2 className="text-lg font-semibold">Status</h2>
        <div className="flex flex-wrap gap-2">
          {STATUSSEN.map((s) => (
            <button
              key={s.waarde}
              type="button"
              disabled={bezig || lead.status === s.waarde}
              onClick={() => doe(() => statusZetten(lead.id, s.waarde))}
              className={`${knop} ${
                lead.status === s.waarde ? 'border-emerald bg-emerald/8 text-emerald-deep' : ''
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border border-emerald/30 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
        <div>
          <h2 className="text-lg font-semibold">Klant aannemen</h2>
          <p className="mt-1 max-w-prose font-sans text-sm text-near-black/60">
            Maakt de klant aan, zet er een site bij met dit template, en vult die met de
            startcontent van het template. De site komt op concept te staan, dus er gaat
            nog niets online.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5">
            <span className="font-sans text-sm font-medium">Template</span>
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="rounded-xl border border-emerald-deep/15 bg-white px-3.5 py-2.5 font-sans text-sm outline-none focus:border-emerald"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1.5">
            <span className="font-sans text-sm font-medium">Plan</span>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as 'start' | 'groei' | 'pro')}
              className="rounded-xl border border-emerald-deep/15 bg-white px-3.5 py-2.5 font-sans text-sm outline-none focus:border-emerald"
            >
              {plannen.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name} - {'€'} {p.price_monthly}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div>
          <button
            type="button"
            disabled={bezig || !template}
            onClick={() => doe(() => klantAannemen(lead.id, template, tier))}
            className="rounded-xl bg-emerald px-5 py-2.5 font-sans text-sm font-semibold text-cream transition hover:bg-emerald-deep disabled:opacity-40"
          >
            {bezig ? 'Bezig...' : 'Klant en site aanmaken'}
          </button>
        </div>
      </section>
    </div>
  )
}

function Regel({ label, waarde, href }: { label: string; waarde: string | null; href?: string }) {
  return (
    <div>
      <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-near-black/45">
        {label}
      </dt>
      <dd className="mt-0.5 text-near-black/80">
        {waarde ? (
          href ? (
            <a className="text-emerald hover:underline" href={href}>
              {waarde}
            </a>
          ) : (
            waarde
          )
        ) : (
          <span className="text-near-black/30">niet opgegeven</span>
        )}
      </dd>
    </div>
  )
}
