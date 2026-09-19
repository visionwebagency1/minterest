'use client'

import { useRef, useState } from 'react'
import {
  ICON_LABELS,
  getPath,
  type FieldDef,
  type FieldKind,
} from '@minterest/websites-shared'

import { uploadFoto } from '@/lib/fotos'

/**
 * De invoervelden van de editor.
 *
 * Een veld per soort, afgeleid uit de beschrijving in shared. Bewust groot,
 * rustig en met veel ruimte: de mensen die hier werken zijn geen redacteuren en
 * zitten vaak op een telefoon tussen twee klussen door.
 */

const veld =
  'w-full rounded-xl border border-emerald-deep/15 bg-white px-3.5 py-2.5 font-sans text-sm text-near-black outline-none transition-colors placeholder:text-near-black/30 focus:border-emerald'

function Label({ field, waarde }: { field: FieldDef; waarde: string }) {
  const teveel = field.max ? waarde.length > field.max : false
  return (
    <div className="flex items-baseline justify-between gap-3">
      <label className="font-sans text-sm font-medium text-near-black">
        {field.label}
        {field.required && <span className="ml-1 text-emerald">*</span>}
      </label>
      {field.max && (
        <span
          className={`font-sans text-xs tabular-nums ${teveel ? 'text-amber-600' : 'text-near-black/35'}`}
        >
          {waarde.length}/{field.max}
        </span>
      )}
    </div>
  )
}

function inputType(kind: FieldKind): string {
  if (kind === 'email') return 'email'
  if (kind === 'telefoon') return 'tel'
  return 'text'
}

/** Een enkel veld, welk soort het ook is. */
export function Veld({
  field,
  content,
  siteId,
  basis = '',
  onChange,
}: {
  field: FieldDef
  content: unknown
  /** Nodig voor foto's: die gaan naar de map van deze site. */
  siteId: string
  /** Voorvoegsel voor velden binnen een lijst-item, bijvoorbeeld "services.items.2". */
  basis?: string
  onChange: (path: string, waarde: unknown) => void
}) {
  const path = basis ? `${basis}.${field.path}` : field.path
  const ruw = getPath(content, path)

  if (field.kind === 'alinea-lijst' || field.kind === 'regel-lijst') {
    const lijst = Array.isArray(ruw) ? (ruw as string[]) : []
    const isAlinea = field.kind === 'alinea-lijst'
    return (
      <div className="grid gap-2">
        <Label field={field} waarde="" />
        {field.help && <p className="-mt-1 font-sans text-xs text-near-black/50">{field.help}</p>}
        <textarea
          className={`${veld} min-h-[7rem] leading-relaxed`}
          value={lijst.join('\n\n')}
          placeholder={isAlinea ? 'Een lege regel tussen twee alinea’s.' : 'Een punt per regel.'}
          onChange={(e) => {
            const tekst = e.target.value
            const delen = isAlinea ? tekst.split(/\n\s*\n/) : tekst.split('\n')
            onChange(
              path,
              delen.map((d) => d.trim()).filter(Boolean),
            )
          }}
        />
        <p className="font-sans text-xs text-near-black/45">
          {isAlinea
            ? 'Laat een lege regel tussen twee alinea’s.'
            : 'Zet elk punt op een eigen regel.'}
        </p>
      </div>
    )
  }

  const waarde = typeof ruw === 'string' ? ruw : ''

  if (field.kind === 'icoon') {
    return (
      <div className="grid gap-2">
        <Label field={field} waarde={waarde} />
        <select className={veld} value={waarde} onChange={(e) => onChange(path, e.target.value)}>
          {Object.entries(ICON_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
    )
  }

  if (field.kind === 'afbeelding') {
    return <FotoVeld field={field} path={path} waarde={waarde} siteId={siteId} onChange={onChange} />
  }

  if (field.kind === 'tekstvlak') {
    return (
      <div className="grid gap-2">
        <Label field={field} waarde={waarde} />
        {field.help && <p className="-mt-1 font-sans text-xs text-near-black/50">{field.help}</p>}
        <textarea
          className={`${veld} min-h-[4.5rem] leading-relaxed`}
          value={waarde}
          onChange={(e) => onChange(path, e.target.value)}
        />
      </div>
    )
  }

  return (
    <div className="grid gap-2">
      <Label field={field} waarde={waarde} />
      {field.help && <p className="-mt-1 font-sans text-xs text-near-black/50">{field.help}</p>}
      <input
        className={veld}
        type={inputType(field.kind)}
        value={waarde}
        onChange={(e) => onChange(path, e.target.value)}
      />
    </div>
  )
}

/**
 * Een foto kiezen.
 *
 * Bewust een grote knop en geen adresveld: de mensen die dit gebruiken hebben
 * een foto op hun telefoon, geen url. Het verkleinen gebeurt voor het uploaden,
 * dus wie een foto van tien megabyte kiest, zet toch iets snels online zonder
 * dat hij daar iets van hoeft te weten.
 */
function FotoVeld({
  field,
  path,
  waarde,
  siteId,
  onChange,
}: {
  field: FieldDef
  path: string
  waarde: string
  siteId: string
  onChange: (path: string, waarde: unknown) => void
}) {
  const invoer = useRef<HTMLInputElement>(null)
  const [bezig, setBezig] = useState(false)
  const [fout, setFout] = useState<string | null>(null)

  async function kies(bestand: File | undefined) {
    if (!bestand) return
    setFout(null)
    setBezig(true)
    const resultaat = await uploadFoto(siteId, bestand)
    setBezig(false)
    if (resultaat.ok && resultaat.url) onChange(path, resultaat.url)
    else setFout(resultaat.fout ?? 'Uploaden mislukt.')
  }

  return (
    <div className="grid gap-2">
      <Label field={field} waarde="" />
      <div className="flex items-start gap-3">
        {waarde ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={waarde}
            alt=""
            className="h-20 w-28 shrink-0 rounded-lg border border-emerald-deep/10 object-cover"
          />
        ) : (
          <div className="grid h-20 w-28 shrink-0 place-items-center rounded-lg border border-dashed border-emerald-deep/20 text-center font-sans text-xs text-near-black/35">
            geen foto
          </div>
        )}

        <div className="grid flex-1 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bezig}
              onClick={() => invoer.current?.click()}
              className="rounded-xl border border-emerald-deep/15 bg-white px-4 py-2 font-sans text-sm font-medium text-near-black transition hover:border-emerald disabled:opacity-50"
            >
              {bezig ? 'Bezig met uploaden...' : waarde ? 'Andere foto kiezen' : 'Foto kiezen'}
            </button>
            {waarde && !bezig && (
              <button
                type="button"
                onClick={() => onChange(path, '')}
                className="font-sans text-sm text-near-black/50 transition hover:text-amber-700"
              >
                weghalen
              </button>
            )}
          </div>

          <input
            ref={invoer}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              void kies(e.target.files?.[0])
              e.target.value = ''
            }}
          />

          {fout ? (
            <p className="font-sans text-xs text-amber-700">{fout}</p>
          ) : (
            <p className="font-sans text-xs text-near-black/45">
              Een liggende foto werkt het best. We verkleinen hem automatisch, dus je
              hoeft daar niets voor te doen.
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
