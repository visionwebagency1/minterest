import { PlatformShell } from '@/components/PlatformShell'

/**
 * 404 van de renderer. Klant-sites zijn nu een pagina, dus hier komt vooral
 * verkeer op oude of verkeerd getypte urls terecht.
 */
export default function NotFound() {
  return (
    <PlatformShell>
      <span className="font-sans text-xs font-semibold uppercase tracking-[0.22em] text-mint">
        404
      </span>
      <h1 className="font-display text-3xl font-semibold md:text-4xl">
        Deze pagina bestaat <span className="text-lime-accent">niet</span>
      </h1>
      <p className="max-w-prose text-cream/70">
        Mogelijk is de pagina verplaatst of klopt de link niet.{' '}
        <a className="text-mint underline underline-offset-4" href="/">
          Ga naar de startpagina
        </a>
        .
      </p>
    </PlatformShell>
  )
}
