import Link from 'next/link'

import { requireAdmin } from '@/lib/auth'
import { sites } from '@/lib/admin'

export const dynamic = 'force-dynamic'

const STATUS_KLEUR: Record<string, string> = {
  live: 'bg-emerald text-cream',
  concept: 'bg-emerald-deep/8 text-near-black/60',
  wacht_op_domein: 'bg-amber-500/15 text-amber-800',
  gepauzeerd: 'bg-amber-500/15 text-amber-800',
  gearchiveerd: 'bg-emerald-deep/8 text-near-black/40',
}

export default async function Sites() {
  await requireAdmin()
  const rijen = await sites()

  return (
    <div className="grid gap-6">
      <div>
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
          Websites
        </span>
        <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Sites</h1>
      </div>

      {rijen.length === 0 ? (
        <p className="rounded-2xl border border-emerald-deep/10 bg-white p-6 font-sans text-sm text-near-black/60">
          Er zijn nog geen sites. Neem een aanvraag aan om er een te maken.
        </p>
      ) : (
        <ul className="grid gap-2">
          {rijen.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/sites/${s.id}`}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-emerald-deep/10 bg-white px-5 py-4 transition hover:border-emerald"
              >
                <span
                  className={`rounded-full px-2.5 py-0.5 font-sans text-xs font-semibold ${
                    STATUS_KLEUR[s.status] ?? STATUS_KLEUR.concept
                  }`}
                >
                  {s.status.replace(/_/g, ' ')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{s.name || 'Naamloos'}</span>
                  <span className="font-sans text-sm text-near-black/55">
                    {s.primary_domain ?? 'geen domein'}
                    {s.customers?.company_name ? ` - ${s.customers.company_name}` : ''}
                  </span>
                </span>
                <span className="font-sans text-sm text-near-black/55">
                  {s.web_templates?.name ?? 'geen template'}
                </span>
                <span className="font-sans text-xs font-semibold uppercase tracking-wider text-emerald">
                  {s.tier}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
