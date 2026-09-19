import type { SiteContent } from './content'

/**
 * Wat een klant mag bewerken, in zijn eigen woorden.
 *
 * Het contentmodel is technisch: `services.items.2.price`. Dit bestand vertaalt
 * dat naar "Prijs" onder "Jouw diensten". Zo is de editor een formulier over
 * deze beschrijving in plaats van een handgeschreven scherm per template, en
 * levert een nieuw veld toevoegen precies een regel werk op.
 *
 * Dezelfde beschrijving voedt straks de assistent: die leest hier welke velden
 * er zijn en wat ze betekenen, en mag per definitie niets anders aanraken.
 */

export type FieldKind =
  | 'tekst' // een regel
  | 'tekstvlak' // meerdere regels
  | 'alinea-lijst' // een lijst van alinea's
  | 'regel-lijst' // een lijst van korte regels
  | 'afbeelding'
  | 'telefoon'
  | 'email'
  | 'link'
  | 'icoon'

export interface FieldDef {
  /** Pad in de content, bijvoorbeeld "hero.title". */
  path: string
  label: string
  /** Een zin die uitlegt waar dit terechtkomt of wat een goed antwoord is. */
  help?: string
  kind: FieldKind
  /** Aanbevolen maximum, als zachte teller onder het veld. */
  max?: number
  required?: boolean
}

/** Een lijst met herhaalde blokken: diensten, reviews, openingstijden. */
export interface RepeatDef {
  path: string
  /** Kop boven de lijst, bijvoorbeeld "Diensten". */
  label: string
  /** Enkelvoud voor de knop: "Dienst toevoegen". */
  singular: string
  /** Welk veld binnen een item als kopje boven dat item staat. */
  titleField: string
  min: number
  max: number
  fields: FieldDef[]
  help?: string
}

export interface EditorGroup {
  key: string
  title: string
  /** Een zin boven de groep: waar zit dit op de pagina. */
  intro: string
  fields?: FieldDef[]
  repeats?: RepeatDef[]
}

export const EDITOR_GROUPS: EditorGroup[] = [
  {
    key: 'bedrijf',
    title: 'Je bedrijfsgegevens',
    intro: 'Deze gegevens staan in de koptekst, in de voettekst en bij contact.',
    fields: [
      { path: 'business.name', label: 'Bedrijfsnaam', kind: 'tekst', required: true, max: 40 },
      {
        path: 'business.claim',
        label: 'Korte zin onder je naam',
        help: 'Waar sta je voor, in een paar woorden. Komt ook in Google terecht.',
        kind: 'tekst',
        max: 60,
      },
      { path: 'business.phone', label: 'Telefoonnummer', kind: 'telefoon' },
      { path: 'business.email', label: 'E-mailadres', kind: 'email' },
      { path: 'business.street', label: 'Straat en huisnummer', kind: 'tekst' },
      { path: 'business.postcode', label: 'Postcode', kind: 'tekst' },
      { path: 'business.city', label: 'Plaats', kind: 'tekst' },
      {
        path: 'business.area',
        label: 'Werkgebied',
        help: 'Alleen invullen als je naar klanten toe gaat. Bijvoorbeeld: Zaanstreek en Amsterdam-Noord.',
        kind: 'tekst',
      },
      { path: 'business.kvk', label: 'KvK-nummer', kind: 'tekst' },
    ],
    repeats: [
      {
        path: 'business.hours',
        label: 'Openingstijden',
        singular: 'Openingstijd',
        titleField: 'days',
        min: 0,
        max: 8,
        help: 'Vul bij tijd "Gesloten" in voor dagen dat je dicht bent.',
        fields: [
          { path: 'days', label: 'Dag of dagen', kind: 'tekst', required: true },
          { path: 'time', label: 'Tijd', kind: 'tekst', required: true },
        ],
      },
    ],
  },
  {
    key: 'menu',
    title: 'Je menu',
    intro: 'De links bovenaan de pagina. Ze springen naar een blok verderop.',
    repeats: [
      {
        path: 'nav',
        label: 'Menu-items',
        singular: 'Menu-item',
        titleField: 'label',
        min: 1,
        max: 6,
        fields: [
          { path: 'label', label: 'Tekst', kind: 'tekst', required: true, max: 20 },
          {
            path: 'href',
            label: 'Springt naar',
            help: 'Bijvoorbeeld #diensten of #contact.',
            kind: 'link',
            required: true,
          },
        ],
      },
    ],
  },
  {
    key: 'hero',
    title: 'Bovenaan de pagina',
    intro: 'Het eerste wat een bezoeker ziet. Hier win of verlies je hem.',
    fields: [
      {
        path: 'hero.kicker',
        label: 'Klein regeltje boven de titel',
        help: 'Wie je bent en waar. Bijvoorbeeld: Kapsalon in hartje Haarlem.',
        kind: 'tekst',
        max: 45,
      },
      {
        path: 'hero.title',
        label: 'Grote titel',
        help: 'Kort en concreet. Wat levert het de bezoeker op?',
        kind: 'tekstvlak',
        required: true,
        max: 60,
      },
      {
        path: 'hero.accent',
        label: 'Woord dat opvalt',
        help: 'Een woord uit je titel dat een kleur krijgt. Moet letterlijk in de titel staan.',
        kind: 'tekst',
        max: 20,
      },
      { path: 'hero.text', label: 'Tekst eronder', kind: 'tekstvlak', max: 200 },
      { path: 'hero.image', label: 'Grote foto', kind: 'afbeelding', required: true },
      { path: 'hero.primary.label', label: 'Knop: tekst', kind: 'tekst', max: 25 },
      { path: 'hero.primary.href', label: 'Knop: springt naar', kind: 'link' },
      { path: 'hero.secondary.label', label: 'Tweede knop: tekst', kind: 'tekst', max: 25 },
      { path: 'hero.secondary.href', label: 'Tweede knop: springt naar', kind: 'link' },
      {
        path: 'hero.badges',
        label: 'Drie korte pluspunten',
        help: 'Kort en waar. Bijvoorbeeld: Vandaag nog een plek vrij.',
        kind: 'regel-lijst',
      },
    ],
  },
  {
    key: 'intro',
    title: 'Over jou',
    intro: 'Het blok waarin je uitlegt wie je bent.',
    fields: [
      { path: 'intro.kicker', label: 'Klein regeltje', kind: 'tekst', max: 30 },
      { path: 'intro.title', label: 'Titel', kind: 'tekstvlak', max: 60 },
      { path: 'intro.body', label: 'Tekst', kind: 'alinea-lijst' },
      { path: 'intro.image', label: 'Foto', kind: 'afbeelding' },
      { path: 'intro.points', label: 'Pluspunten', kind: 'regel-lijst' },
    ],
  },
  {
    key: 'diensten',
    title: 'Wat je aanbiedt',
    intro: 'Je diensten of behandelingen, met een prijs als je die noemt.',
    fields: [
      { path: 'services.kicker', label: 'Klein regeltje', kind: 'tekst', max: 30 },
      { path: 'services.title', label: 'Titel', kind: 'tekstvlak', max: 60 },
      { path: 'services.intro', label: 'Tekst eronder', kind: 'tekstvlak', max: 180 },
    ],
    repeats: [
      {
        path: 'services.items',
        label: 'Diensten',
        singular: 'Dienst',
        titleField: 'title',
        min: 1,
        max: 9,
        fields: [
          { path: 'title', label: 'Naam', kind: 'tekst', required: true, max: 40 },
          { path: 'text', label: 'Omschrijving', kind: 'tekstvlak', max: 140 },
          {
            path: 'price',
            label: 'Prijs',
            help: 'Leeg laten mag. Bijvoorbeeld: vanaf € 45, of op aanvraag.',
            kind: 'tekst',
            max: 20,
          },
          { path: 'icon', label: 'Pictogram', kind: 'icoon' },
        ],
      },
    ],
  },
  {
    key: 'uitgelicht',
    title: 'Uitgelicht',
    intro: 'Een tweede blok met een foto, voor iets waar je je in onderscheidt.',
    fields: [
      { path: 'feature.kicker', label: 'Klein regeltje', kind: 'tekst', max: 30 },
      { path: 'feature.title', label: 'Titel', kind: 'tekstvlak', max: 60 },
      { path: 'feature.body', label: 'Tekst', kind: 'alinea-lijst' },
      { path: 'feature.image', label: 'Foto', kind: 'afbeelding' },
      { path: 'feature.points', label: 'Pluspunten', kind: 'regel-lijst' },
    ],
  },
  {
    key: 'cijfers',
    title: 'Cijfers',
    intro: 'Een paar harde getallen. Niet elk ontwerp toont ze; leeg laten mag.',
    repeats: [
      {
        path: 'stats',
        label: 'Cijfers',
        singular: 'Cijfer',
        titleField: 'value',
        min: 0,
        max: 4,
        fields: [
          { path: 'value', label: 'Getal', kind: 'tekst', required: true, max: 12 },
          { path: 'label', label: 'Waar het over gaat', kind: 'tekst', required: true, max: 30 },
        ],
      },
    ],
  },
  {
    key: 'reviews',
    title: 'Wat klanten zeggen',
    intro: 'Echte quotes werken het best. Vraag toestemming voor je een naam noemt.',
    repeats: [
      {
        path: 'testimonials',
        label: 'Reviews',
        singular: 'Review',
        titleField: 'name',
        min: 0,
        max: 6,
        fields: [
          { path: 'quote', label: 'Wat ze zeiden', kind: 'tekstvlak', required: true, max: 240 },
          { path: 'name', label: 'Naam', kind: 'tekst', required: true, max: 40 },
          { path: 'role', label: 'Erbij vermelden', help: 'Bijvoorbeeld: klant sinds 2022.', kind: 'tekst', max: 40 },
        ],
      },
    ],
  },
  {
    key: 'oproep',
    title: 'Onderaan de pagina',
    intro: 'De laatste zet richting bellen, mailen of langskomen.',
    fields: [
      { path: 'cta.title', label: 'Titel', kind: 'tekstvlak', required: true, max: 60 },
      { path: 'cta.text', label: 'Tekst', kind: 'tekstvlak', max: 180 },
      { path: 'cta.button', label: 'Tekst op de knop', kind: 'tekst', max: 30 },
    ],
  },
  {
    key: 'vindbaarheid',
    title: 'Vindbaarheid in Google',
    intro:
      'Laat je dit leeg, dan stellen wij het samen uit je bedrijfsnaam en je tekst bovenaan. Invullen mag, overslaan ook.',
    fields: [
      {
        path: 'seo.title',
        label: 'Titel in Google',
        help: 'Ongeveer 55 tekens. Zet je plaats erin, daar wordt op gezocht.',
        kind: 'tekst',
        max: 60,
      },
      {
        path: 'seo.description',
        label: 'Omschrijving in Google',
        help: 'Ongeveer 150 tekens. Dit is je advertentietekst in de zoekresultaten.',
        kind: 'tekstvlak',
        max: 155,
      },
    ],
  },
]

/** Elk pictogram dat een dienst kan krijgen, met een leesbare naam erbij. */
export const ICON_LABELS: Record<string, string> = {
  scissors: 'Schaar',
  sparkle: 'Sprankel',
  brush: 'Kwast',
  droplet: 'Druppel',
  flame: 'Vlam',
  wrench: 'Moersleutel',
  bolt: 'Bliksem',
  shield: 'Schild',
  leaf: 'Blad',
  tree: 'Boom',
  fence: 'Schutting',
  shovel: 'Schep',
  plate: 'Bord',
  coffee: 'Koffie',
  wine: 'Wijn',
  chef: 'Kok',
  heart: 'Hart',
  hand: 'Hand',
  activity: 'Hartslag',
  stethoscope: 'Stethoscoop',
  chart: 'Grafiek',
  briefcase: 'Koffer',
  calculator: 'Rekenmachine',
  compass: 'Kompas',
  clock: 'Klok',
  phone: 'Telefoon',
  mail: 'Envelop',
  pin: 'Speld',
  check: 'Vinkje',
  arrow: 'Pijl',
  star: 'Ster',
}

/** Een leeg item voor een lijst, zodat "toevoegen" nooit undefined oplevert. */
export function emptyItem(repeat: RepeatDef): Record<string, string> {
  return Object.fromEntries(repeat.fields.map((f) => [f.path, f.kind === 'icoon' ? 'check' : '']))
}

/** Alle bewerkbare paden, gebruikt door de assistent om zich aan het schema te houden. */
export function editablePaths(): string[] {
  const paths: string[] = []
  for (const group of EDITOR_GROUPS) {
    for (const field of group.fields ?? []) paths.push(field.path)
    for (const repeat of group.repeats ?? []) {
      for (const field of repeat.fields) paths.push(`${repeat.path}.<nummer>.${field.path}`)
    }
  }
  return paths
}

/** Type-hulp: de content zoals de editor hem in handen heeft. */
export type EditableContent = SiteContent
