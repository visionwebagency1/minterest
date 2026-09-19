import Link from 'next/link'

import { requireAdmin } from '@/lib/auth'
import { dashboard } from '@/lib/admin'

export const dynamic = 'force-dynamic'

/**
 * Het dashboard: wat er vandaag aandacht vraagt, niet wat er allemaal bestaat.
 * Vier getallen die tot actie leiden en een MRR om op te sturen.
 */
export default async function AdminDashboard() {
  await requireAdmin()
  const c = await dashboard()

  return (
    <div className="grid gap-8">
      <div>
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
          Websites
        </span>
        <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Dashboard</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kaart
          label="Maandomzet"
          waarde={`€ ${c.mrr.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          onder={`${c.abonnementenActief} ${c.abonnementenActief === 1 ? 'actief abonnement' : 'actieve abonnementen'}`}
        />
        <Kaart
          label="Sites online"
          waarde={String(c.sitesLive)}
          onder={`${c.sitesTotaal} in totaal`}
          href="/admin/sites"
        />
        <Kaart
          label="Nieuwe aanvragen"
          waarde={String(c.leadsNieuw)}
          onder={c.leadsNieuw > 0 ? 'wachten op antwoord' : 'alles opgepakt'}
          href="/admin/leads"
          nadruk={c.leadsNieuw > 0}
        />
        <Kaart
          label="Open wijzigingen"
          waarde={String(c.aanvragenOpen)}
          onder={c.aanvragenOpen > 0 ? 'nog af te handelen' : 'niets open'}
          nadruk={c.aanvragenOpen > 0}
        />
      </div>

      {c.conceptenOpen > 0 && (
        <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6 shadow-[0_12px_40px_rgba(1,63,64,0.05)]">
          <h2 className="text-lg font-semibold">
            {c.conceptenOpen} {c.conceptenOpen === 1 ? 'klant heeft' : 'klanten hebben'} iets
            klaarstaan
          </h2>
          <p className="mt-2 max-w-prose font-sans text-sm text-near-black/60">
            Er staan wijzigingen klaar die niet online zijn gezet. Meestal twijfel over of
            het goed genoeg is. Een telefoontje is dan meer waard dan een herinneringsmail.
          </p>
          <Link
            href="/admin/sites"
            className="mt-4 inline-block font-sans text-sm font-semibold text-emerald hover:underline"
          >
            Bekijk de sites
          </Link>
        </section>
      )}
    </div>
  )
}

function Kaart({
  label,
  waarde,
  onder,
  href,
  nadruk,
}: {
  label: string
  waarde: string
  onder: string
  href?: string
  nadruk?: boolean
}) {
  const inhoud = (
    <div
      className={`grid gap-1 rounded-2xl border bg-white p-5 shadow-[0_12px_40px_rgba(1,63,64,0.05)] transition ${
        nadruk ? 'border-emerald/40' : 'border-emerald-deep/10'
      } ${href ? 'hover:border-emerald' : ''}`}
    >
      <span className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-near-black/45">
        {label}
      </span>
      <span className="text-3xl font-semibold tabular-nums">{waarde}</span>
      <span className="font-sans text-sm text-near-black/55">{onder}</span>
    </div>
  )
  return href ? <Link href={href}>{inhoud}</Link> : inhoud
}
