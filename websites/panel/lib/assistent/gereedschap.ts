import {
  EDITOR_GROUPS,
  contentProblems,
  emptyItem,
  getPath,
  setPath,
  type RepeatDef,
  type SiteContent,
} from '@minterest/websites-shared'

/**
 * Wat de assistent mag doen met een site.
 *
 * Bewust geen vrije tekst en geen code. De assistent krijgt precies een
 * gereedschap: een lijst wijzigingen op paden die in het schema bestaan. Alles
 * wordt server-side gecontroleerd voordat er iets wordt weggeschreven, en het
 * gaat naar het concept, nooit naar de live site.
 *
 * Daardoor is de ergst denkbare uitkomst van een verkeerd begrepen verzoek dat
 * er een rare tekst in een concept staat, dat de klant ziet voordat hij
 * publiceert, en dat met een klik is terug te draaien.
 */

export type Operatie =
  | { soort: 'zet'; pad: string; waarde: string | string[] }
  | { soort: 'toevoegen'; lijst: string; positie?: number }
  | { soort: 'verwijderen'; lijst: string; index: number }
  | { soort: 'verplaatsen'; lijst: string; van: number; naar: number }

export interface Wijziging {
  pad: string
  oud: string
  nieuw: string
}

export interface Uitvoering {
  content: SiteContent
  wijzigingen: Wijziging[]
  fouten: string[]
}

/** Alle paden die de assistent mag zetten, plus hun soort. */
function veldIndex(): Map<string, { label: string; lijst?: RepeatDef }> {
  const index = new Map<string, { label: string; lijst?: RepeatDef }>()
  for (const groep of EDITOR_GROUPS) {
    for (const veld of groep.fields ?? []) index.set(veld.path, { label: veld.label })
    for (const lijst of groep.repeats ?? []) {
      for (const veld of lijst.fields) {
        index.set(`${lijst.path}.*.${veld.path}`, { label: veld.label, lijst })
      }
    }
  }
  return index
}

/** Alle lijsten waar items aan toegevoegd of uit verwijderd mogen worden. */
function lijstIndex(): Map<string, RepeatDef> {
  const index = new Map<string, RepeatDef>()
  for (const groep of EDITOR_GROUPS) {
    for (const lijst of groep.repeats ?? []) index.set(lijst.path, lijst)
  }
  return index
}

/** "services.items.2.title" wordt "services.items.*.title", om te kunnen matchen. */
function sjabloon(pad: string): string {
  return pad.replace(/\.\d+\./g, '.*.')
}

function alsTekst(waarde: unknown): string {
  if (Array.isArray(waarde)) return waarde.join(' | ')
  if (waarde === null || waarde === undefined) return ''
  return String(waarde)
}

/**
 * Voert de operaties uit op een kopie van de content.
 *
 * Elke operatie wordt eerst getoetst aan het schema. Een pad dat niet bestaat
 * wordt overgeslagen met een uitleg terug naar de assistent, zodat die het kan
 * corrigeren in plaats van stilletjes iets anders te doen.
 */
export function voerUit(start: SiteContent, operaties: Operatie[]): Uitvoering {
  const velden = veldIndex()
  const lijsten = lijstIndex()

  let content = start
  const wijzigingen: Wijziging[] = []
  const fouten: string[] = []

  for (const op of operaties) {
    if (op.soort === 'zet') {
      const sleutel = sjabloon(op.pad)
      if (!velden.has(sleutel)) {
        fouten.push(`Het veld "${op.pad}" bestaat niet in het schema.`)
        continue
      }
      const oud = getPath(content, op.pad)
      content = setPath(content, op.pad, op.waarde)
      wijzigingen.push({ pad: op.pad, oud: alsTekst(oud), nieuw: alsTekst(op.waarde) })
      continue
    }

    const lijst = lijsten.get(op.lijst)
    if (!lijst) {
      fouten.push(`De lijst "${op.lijst}" bestaat niet.`)
      continue
    }

    const huidig = (getPath(content, op.lijst) as Record<string, unknown>[] | undefined) ?? []

    if (op.soort === 'toevoegen') {
      if (huidig.length >= lijst.max) {
        fouten.push(`In "${lijst.label}" passen er maximaal ${lijst.max}.`)
        continue
      }
      const nieuw = [...huidig]
      const positie = op.positie ?? nieuw.length
      nieuw.splice(Math.max(0, Math.min(positie, nieuw.length)), 0, emptyItem(lijst))
      content = setPath(content, op.lijst, nieuw)
      wijzigingen.push({ pad: op.lijst, oud: `${huidig.length} items`, nieuw: `${nieuw.length} items` })
      continue
    }

    if (op.soort === 'verwijderen') {
      if (huidig.length <= lijst.min) {
        fouten.push(`"${lijst.label}" moet er minstens ${lijst.min} houden.`)
        continue
      }
      if (op.index < 0 || op.index >= huidig.length) {
        fouten.push(`"${lijst.label}" heeft geen item op plek ${op.index}.`)
        continue
      }
      const verwijderd = huidig[op.index]
      content = setPath(
        content,
        op.lijst,
        huidig.filter((_, i) => i !== op.index),
      )
      wijzigingen.push({
        pad: `${op.lijst}.${op.index}`,
        oud: alsTekst(verwijderd[lijst.titleField]),
        nieuw: 'verwijderd',
      })
      continue
    }

    // verplaatsen
    if (
      op.van < 0 ||
      op.van >= huidig.length ||
      op.naar < 0 ||
      op.naar >= huidig.length ||
      op.van === op.naar
    ) {
      fouten.push(`Die volgorde klopt niet voor "${lijst.label}".`)
      continue
    }
    const nieuw = [...huidig]
    const [item] = nieuw.splice(op.van, 1)
    nieuw.splice(op.naar, 0, item)
    content = setPath(content, op.lijst, nieuw)
    wijzigingen.push({
      pad: op.lijst,
      oud: `plek ${op.van + 1}`,
      nieuw: `plek ${op.naar + 1}`,
    })
  }

  // Na afloop dezelfde controle als de editor en de renderer. Een assistent die
  // per ongeluk de bedrijfsnaam leegmaakt, mag dat niet in het concept zetten.
  for (const probleem of contentProblems(content)) fouten.push(probleem)

  return { content, wijzigingen, fouten }
}

/** De tooldefinitie zoals de API hem krijgt. */
export const WIJZIG_TOOL = {
  name: 'wijzig_website',
  description:
    'Past de website van deze klant aan. Geef alle wijzigingen van een verzoek in een keer mee. ' +
    'De wijzigingen komen in een concept te staan dat de klant eerst ziet; er gaat niets meteen online.',
  input_schema: {
    type: 'object' as const,
    additionalProperties: false,
    properties: {
      operaties: {
        type: 'array',
        description: 'De wijzigingen, in volgorde.',
        items: {
          type: 'object',
          additionalProperties: false,
          properties: {
            soort: {
              type: 'string',
              enum: ['zet', 'toevoegen', 'verwijderen', 'verplaatsen'],
            },
            pad: {
              type: 'string',
              description:
                'Bij soort "zet": het volledige pad, bijvoorbeeld hero.title of services.items.2.price.',
            },
            waarde: {
              description:
                'Bij soort "zet": de nieuwe waarde. Een tekst, of een lijst teksten voor alinea-lijsten en regel-lijsten.',
              anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
            },
            lijst: {
              type: 'string',
              description:
                'Bij de andere soorten: het pad van de lijst, bijvoorbeeld services.items of testimonials.',
            },
            positie: { type: 'integer', description: 'Bij "toevoegen": waar het item komt. Weglaten = achteraan.' },
            index: { type: 'integer', description: 'Bij "verwijderen": welk item, te beginnen bij 0.' },
            van: { type: 'integer', description: 'Bij "verplaatsen": huidige plek.' },
            naar: { type: 'integer', description: 'Bij "verplaatsen": nieuwe plek.' },
          },
          required: ['soort'],
        },
      },
      samenvatting: {
        type: 'string',
        description: 'Een zin over wat je hebt gewijzigd, in de woorden van de klant.',
      },
    },
    required: ['operaties', 'samenvatting'],
  },
}
