import Link from 'next/link'

import { requireAdmin } from '@/lib/auth'
import { leads } from '@/lib/admin'

export const dynamic = 'force-dynamic'

const STATUS_KLEUR: Record<string, string> = {
  nieuw: 'bg-emerald text-cream',
  gelezen: 'bg-mint/25 text-emerald-deep',
  in_behandeling: 'bg-amber-500/15 text-amber-800',
  afgehandeld: 'bg-emerald-deep/8 text-near-black/55',
}

const STATUS_LABEL: Record<string, string> = {
  nieuw: 'Nieuw',
  gelezen: 'Gelezen',
  in_behandeling: 'In behandeling',
  afgehandeld: 'Afgehandeld',
}

function datum(iso: string): string {
  return new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
}

export default async function Leads({
  searchParams,
}: {
  searchParams: Promise<{ alles?: string }>
}) {
  await requireAdmin()
  const { alles } = await searchParams
  const toonAlles = alles === '1'
  const rijen = await leads(toonAlles)

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
            Inbox
          </span>
          <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Aanvragen</h1>
        </div>
        <Link
          href={toonAlles ? '/admin/leads' : '/admin/leads?alles=1'}
          className="font-sans text-sm font-semibold text-emerald hover:underline"
        >
          {toonAlles ? 'Alleen openstaande' : 'Ook afgehandelde'}
        </Link>
      </div>

      {rijen.length === 0 ? (
        <p className="rounded-2xl border border-emerald-deep/10 bg-white p-6 font-sans text-sm text-near-black/60">
          Geen aanvragen om op te pakken.
        </p>
      ) : (
        <ul className="grid gap-2">
          {rijen.map((l) => (
            <li key={l.id}>
              <Link
                href={`/admin/leads/${l.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-emerald-deep/10 bg-white px-5 py-4 transition hover:border-emerald"
              >
                <span
                  className={`rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold ${
                    STATUS_KLEUR[l.status] ?? STATUS_KLEUR.gelezen
                  }`}
                >
                  {STATUS_LABEL[l.status] ?? l.status}
                </span>
                <span className="min-w-0 flex-1 font-semibold">
                  {l.company || l.name || l.email || 'Naamloos'}
                </span>
                <span className="font-sans text-sm text-near-black/55">{l.source}</span>
                <span className="font-sans text-sm tabular-nums text-near-black/45">
                  {datum(l.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
