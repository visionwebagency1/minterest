import Anthropic from '@anthropic-ai/sdk'
import type { SiteContent } from '@minterest/websites-shared'

import { ANTHROPIC_API_KEY } from '@/lib/env'
import { MODEL, kostenEuro, type Verbruik } from './model'
import { SYSTEEM_PROMPT } from './prompt'
import { WIJZIG_TOOL, voerUit, type Operatie, type Wijziging } from './gereedschap'

/**
 * Een beurt van het gesprek: vraag erin, antwoord en wijzigingen eruit.
 *
 * De lus is met opzet met de hand geschreven en niet met de tool runner van de
 * SDK. We willen na elke beurt precies weten wat er verbruikt is en zelf
 * bepalen wanneer de content wordt weggeschreven, en dat is hier zichtbaarder
 * dan in een helper.
 */

export interface BeurtResultaat {
  antwoord: string
  content: SiteContent
  wijzigingen: Wijziging[]
  samenvatting: string | null
  verbruik: Verbruik
  kosten: number
  /** De hele beurt, zodat het volgende bericht de geschiedenis meekrijgt. */
  geschiedenis: Anthropic.MessageParam[]
}

let client: Anthropic | null = null

function getClient(): Anthropic {
  if (!ANTHROPIC_API_KEY) {
    throw new Error('De assistent is niet ingesteld: ANTHROPIC_API_KEY ontbreekt.')
  }
  if (!client) client = new Anthropic({ apiKey: ANTHROPIC_API_KEY })
  return client
}

/** Meer dan dit is geen gesprek meer maar een vastloper. */
const MAX_RONDES = 6

export async function voerBeurtUit({
  vraag,
  content,
  geschiedenis,
  bedrijf,
}: {
  vraag: string
  content: SiteContent
  geschiedenis: Anthropic.MessageParam[]
  /** Naam en branche, zodat de assistent weet over wie het gaat. */
  bedrijf: string
}): Promise<BeurtResultaat> {
  const anthropic = getClient()

  const verbruik: Verbruik = { invoer: 0, uitvoer: 0, cacheGeschreven: 0, cacheGelezen: 0 }
  let huidig = content
  const wijzigingen: Wijziging[] = []
  let samenvatting: string | null = null

  const messages: Anthropic.MessageParam[] = [
    ...geschiedenis,
    {
      role: 'user',
      content:
        geschiedenis.length === 0
          ? `Dit is de website van ${bedrijf}. De huidige inhoud:\n\n` +
            '```json\n' +
            JSON.stringify(huidig) +
            '\n```\n\n' +
            `Verzoek van de klant: ${vraag}`
          : vraag,
    },
  ]

  let antwoord = ''

  for (let ronde = 0; ronde < MAX_RONDES; ronde++) {
    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 8000,
      // De systeemprompt en het schema veranderen niet tussen beurten en zijn
      // samen het grootste deel van de invoer. Cachen scheelt hier het meeste.
      system: [{ type: 'text', text: SYSTEEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools: [{ ...WIJZIG_TOOL, strict: true }],
      messages,
    })

    verbruik.invoer += response.usage.input_tokens ?? 0
    verbruik.uitvoer += response.usage.output_tokens ?? 0
    verbruik.cacheGeschreven += response.usage.cache_creation_input_tokens ?? 0
    verbruik.cacheGelezen += response.usage.cache_read_input_tokens ?? 0

    // Een weigering is geen fout: netjes doorgeven aan de klant.
    if (response.stop_reason === 'refusal') {
      antwoord =
        'Dit verzoek kan ik niet uitvoeren. Vraag het gerust anders, of neem contact met ons op.'
      messages.push({ role: 'assistant', content: response.content })
      break
    }

    messages.push({ role: 'assistant', content: response.content })

    const tekst = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim()
    if (tekst) antwoord = tekst

    const aanroepen = response.content.filter(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use',
    )
    if (aanroepen.length === 0) break

    const resultaten: Anthropic.ToolResultBlockParam[] = []

    for (const aanroep of aanroepen) {
      // Tool-invoer altijd behandelen als data van buiten, ook al komt hij van
      // ons eigen schema: hij wordt gevalideerd voordat er iets mee gebeurt.
      const invoer = aanroep.input as { operaties?: Operatie[]; samenvatting?: string }
      const operaties = Array.isArray(invoer.operaties) ? invoer.operaties : []

      const uitkomst = voerUit(huidig, operaties)

      if (uitkomst.fouten.length > 0) {
        // Niets wegschrijven, wel uitleggen waarom, zodat de assistent het in
        // een volgende ronde goed kan doen.
        resultaten.push({
          type: 'tool_result',
          tool_use_id: aanroep.id,
          is_error: true,
          content:
            'Deze wijziging is niet doorgevoerd:\n' +
            uitkomst.fouten.map((f) => `- ${f}`).join('\n'),
        })
        continue
      }

      huidig = uitkomst.content
      wijzigingen.push(...uitkomst.wijzigingen)
      if (invoer.samenvatting) samenvatting = invoer.samenvatting

      resultaten.push({
        type: 'tool_result',
        tool_use_id: aanroep.id,
        content: `Doorgevoerd in het concept: ${uitkomst.wijzigingen.length} ${
          uitkomst.wijzigingen.length === 1 ? 'wijziging' : 'wijzigingen'
        }.`,
      })
    }

    messages.push({ role: 'user', content: resultaten })
  }

  return {
    antwoord: antwoord || 'Ik heb je wijziging klaargezet.',
    content: huidig,
    wijzigingen,
    samenvatting,
    verbruik,
    kosten: kostenEuro(verbruik),
    geschiedenis: messages,
  }
}
