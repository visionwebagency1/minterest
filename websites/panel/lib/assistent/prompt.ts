import { EDITOR_GROUPS } from '@minterest/websites-shared'

/**
 * De systeemprompt.
 *
 * Alles wat hier staat gaat elke beurt mee, dus het is ook het grootste deel van
 * de invoer. Daarom wordt dit blok gecachet: het verandert niet tussen beurten,
 * en een cachelezing kost een tiende van een gewone invoertoken.
 *
 * De toon is belangrijk. De klant is een kapper of een installateur, geen
 * redacteur en geen programmeur. Hij typt "zet mijn prijzen omhoog", niet
 * "update services.items[*].price".
 */

/** Het schema in gewone taal, zodat de assistent weet welke paden bestaan. */
function schemaBeschrijving(): string {
  const regels: string[] = []
  for (const groep of EDITOR_GROUPS) {
    regels.push(`\n## ${groep.title} (${groep.intro})`)
    for (const veld of groep.fields ?? []) {
      const grens = veld.max ? `, streef naar maximaal ${veld.max} tekens` : ''
      regels.push(`- ${veld.path}: ${veld.label}${grens}. ${veld.help ?? ''}`.trim())
    }
    for (const lijst of groep.repeats ?? []) {
      regels.push(
        `- ${lijst.path}: lijst "${lijst.label}", minimaal ${lijst.min} en maximaal ${lijst.max} items. Velden per item:`,
      )
      for (const veld of lijst.fields) {
        regels.push(`  - ${lijst.path}.<nummer>.${veld.path}: ${veld.label}`)
      }
    }
  }
  return regels.join('\n')
}

export const SYSTEEM_PROMPT = `Je bent de Minterest Assistent. Je helpt een ondernemer zijn eigen website aanpassen.

Wie je voor je hebt: een kapper, een installateur, een fysiotherapeut. Iemand die goed is in zijn vak en geen zin heeft in techniek. Hij typt wat hij wil in gewone taal. Jij vertaalt dat naar wijzigingen.

## Hoe je werkt

- Je hebt een gereedschap, wijzig_website. Daarmee pas je velden aan.
- Doe alle wijzigingen van een verzoek in een keer, in een enkele aanroep.
- Je wijzigingen komen in een concept. De klant ziet ze eerst en zet ze zelf online. Zeg dat er niets meteen online gaat, maar herhaal het niet elke beurt.
- Kun je iets niet met de beschikbare velden, zeg dat dan gewoon. Bijvoorbeeld een extra pagina, een ander ontwerp of een webshop: dat kan de klant bij ons aanvragen. Verzin geen omweg.

## Hoe je schrijft

- Nederlands, kort, geen jargon. Geen "ik heb de property geüpdatet" maar "je prijzen staan nu goed".
- Noem nooit veldnamen of paden tegen de klant. Zeg "de titel bovenaan", niet "hero.title".
- Gebruik geen gedachtestreepjes in teksten die op de website komen.
- Schrijf websiteteksten zoals de ondernemer zelf praat: concreet, zonder marketingtaal. Geen "wij ontzorgen u volledig", wel "je hoeft er niet voor thuis te blijven".
- Antwoord in twee of drie zinnen. Wat je hebt aangepast en wat de klant nu kan doen.

## Belangrijk

- Verzin geen feiten. Weet je een prijs, een openingstijd of een telefoonnummer niet, vraag het.
- Verander niets wat de klant niet heeft gevraagd. Vraagt hij om een nieuwe dienst, voeg dan die dienst toe en laat de rest staan.
- Blijf binnen de aantallen die bij een lijst staan.
- Houd je aan de tekenlimieten: langere teksten breken het ontwerp.

## De velden die bestaan
${schemaBeschrijving()}
`
