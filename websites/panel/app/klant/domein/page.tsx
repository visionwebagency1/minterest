import { requireCustomer } from '@/lib/auth'
import { loadOwnSite } from '@/lib/site'
import { domeinenVanSite } from '@/lib/domeinen'
import { DomeinBlok } from '@/components/domein/DomeinBlok'

export const dynamic = 'force-dynamic'

/**
 * De domeinstatus voor de klant. Hij mag kijken en opnieuw laten controleren;
 * het koppelen zelf doen wij, want dat raakt het renderer-project.
 */
export default async function KlantDomein() {
  await requireCustomer()

  const bundle = await loadOwnSite()
  if (!bundle) {
    return (
      <section className="rounded-2xl border border-emerald-deep/10 bg-white p-6">
        <h1 className="text-xl font-semibold">Je website wordt klaargezet</h1>
      </section>
    )
  }

  const domeinen = await domeinenVanSite(bundle.site.id)

  return (
    <div className="grid gap-6">
      <div>
        <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-emerald">
          Instellingen
        </span>
        <h1 className="mt-1.5 text-2xl font-semibold md:text-3xl">Domein</h1>
      </div>

      <DomeinBlok siteId={bundle.site.id} domein={domeinen[0]} magKoppelen={false} />
    </div>
  )
}
