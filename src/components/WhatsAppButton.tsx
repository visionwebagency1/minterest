import { motion } from 'motion/react'
import { WHATSAPP_URL, WHATSAPP_ICON_PATH, PHONE_LABEL } from '@/lib/contact'

const EASE = [0.22, 1, 0.36, 1] as const

/**
 * Floating WhatsApp button, fixed bottom-right on every public page. Shows the
 * number on hover (desktop) so visitors see who they are messaging.
 */
export function WhatsAppButton() {
  return (
    <motion.a
      href={WHATSAPP_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`WhatsApp ons op ${PHONE_LABEL}`}
      initial={{ opacity: 0, y: 16, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: EASE, delay: 1.2 }}
      className="group fixed bottom-5 right-5 z-40 flex items-center gap-0 rounded-full bg-gradient-to-br from-emerald to-mint p-3.5 text-near-black shadow-[0_14px_40px_rgba(1,63,64,0.4)] ring-1 ring-white/20 transition-[gap,padding] duration-300 hover:gap-2.5 hover:pr-5 md:bottom-7 md:right-7"
    >
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="currentColor" aria-hidden="true">
        <path d={WHATSAPP_ICON_PATH} />
      </svg>
      <span className="max-w-0 overflow-hidden whitespace-nowrap font-sans text-sm font-semibold transition-[max-width] duration-300 group-hover:max-w-[11rem]">
        {PHONE_LABEL}
      </span>
    </motion.a>
  )
}
