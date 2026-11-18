/**
 * Minterest's direct contact details. One source of truth: every WhatsApp link,
 * phone link and visible number on the site reads from here.
 */

/** International format without "+" or spaces, as wa.me expects. */
export const WHATSAPP_NUMBER = '31630457765'

/** Number as shown to visitors. */
export const PHONE_LABEL = '+31 6 30457765'

/** For tel: links and structured data. */
export const PHONE_E164 = '+31630457765'

export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`
export const PHONE_URL = `tel:${PHONE_E164}`

export const EMAIL = 'info@minterest.nl'

/** WhatsApp glyph (24x24 viewBox), shared by every WhatsApp button. */
export const WHATSAPP_ICON_PATH =
  'M12 2a10 10 0 0 0-8.6 15l-1.4 5 5.1-1.3A10 10 0 1 0 12 2Zm4.4 12.1c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2.1-.2 0-.3 0-.5L9.3 8.1c-.2-.5-.4-.4-.5-.4h-.5c-.2 0-.5.1-.7.3-.7.8-.9 1.7-.6 2.9.5 1.9 1.8 3.4 3.7 4.4 1.7.9 2.5.8 3.4.7.5-.1 1.4-.6 1.6-1.2.2-.6.2-1 .1-1.1Z'
