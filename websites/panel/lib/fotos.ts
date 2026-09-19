'use client'

import { createClient } from './supabase/client'

/**
 * Foto's van een klant klaarmaken en uploaden.
 *
 * Verkleinen gebeurt in de browser, voordat er iets over de lijn gaat. Dat
 * scheelt een server en een beeldbibliotheek, het gaat sneller voor de klant,
 * en het voorkomt het echte probleem: iemand die een foto van acht megabyte
 * rechtstreeks op zijn homepage zet en zich afvraagt waarom de site traag is.
 *
 * Alles wordt WebP, behalve SVG (dat is al klein en vectorieel, verkleinen zou
 * het juist slechter maken).
 */

/** Breder dan dit heeft geen enkel template nodig, ook niet op een 2x-scherm. */
const MAX_BREEDTE = 2000
const KWALITEIT = 0.82

export interface UploadResultaat {
  ok: boolean
  url?: string
  fout?: string
}

function leesAlsAfbeelding(bestand: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(bestand)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Dit bestand is geen afbeelding die we kunnen openen.'))
    }
    img.src = url
  })
}

/** Verkleint en zet om naar WebP. Geeft het originele bestand terug bij SVG. */
export async function klaarmaken(bestand: File): Promise<Blob> {
  if (bestand.type === 'image/svg+xml') return bestand

  const img = await leesAlsAfbeelding(bestand)
  const schaal = Math.min(1, MAX_BREEDTE / img.naturalWidth)
  const breedte = Math.round(img.naturalWidth * schaal)
  const hoogte = Math.round(img.naturalHeight * schaal)

  const canvas = document.createElement('canvas')
  canvas.width = breedte
  canvas.height = hoogte

  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Je browser kan deze foto niet verwerken.')
  ctx.drawImage(img, 0, 0, breedte, hoogte)

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', KWALITEIT),
  )
  if (!blob) throw new Error('Omzetten van de foto is mislukt.')
  return blob
}

/** Een veilige, unieke bestandsnaam die je later nog kunt herkennen. */
function bestandsnaam(origineel: string, extensie: string): string {
  const kaal = origineel
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const uniek = Math.random().toString(36).slice(2, 8)
  return `${kaal || 'foto'}-${uniek}.${extensie}`
}

/**
 * Zet een foto in de map van deze site en geeft het openbare adres terug.
 *
 * De map is het site-id, en dat is ook waar de policies uit migratie 0022 naar
 * kijken: een klant kan alleen in de map van zijn eigen site schrijven.
 */
export async function uploadFoto(siteId: string, bestand: File): Promise<UploadResultaat> {
  try {
    if (!bestand.type.startsWith('image/')) {
      return { ok: false, fout: 'Kies een afbeelding: jpg, png of webp.' }
    }

    const blob = await klaarmaken(bestand)
    const extensie = bestand.type === 'image/svg+xml' ? 'svg' : 'webp'
    const pad = `${siteId}/${bestandsnaam(bestand.name, extensie)}`

    const supabase = createClient()
    const { error } = await supabase.storage.from('sitefotos').upload(pad, blob, {
      contentType: bestand.type === 'image/svg+xml' ? 'image/svg+xml' : 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    })

    if (error) return { ok: false, fout: `Uploaden mislukt: ${error.message}` }

    const { data } = supabase.storage.from('sitefotos').getPublicUrl(pad)
    return { ok: true, url: data.publicUrl }
  } catch (err) {
    return { ok: false, fout: err instanceof Error ? err.message : 'Uploaden mislukt.' }
  }
}
