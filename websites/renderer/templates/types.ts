/**
 * Het contentmodel staat in @minterest/websites-shared, omdat drie partijen
 * eruit lezen: de renderer, de editor in het panel en de assistent. Hier alleen
 * doorgeven, zodat de templates gewoon uit './types' kunnen blijven importeren.
 */
export type {
  Business,
  Hero,
  NavItem,
  OpeningHour,
  Seo,
  ServiceItem,
  Services,
  SiteContent,
  StatItem,
  Testimonial,
  TextImage,
  IconName,
} from '@minterest/websites-shared'

/** The visual identity of a template: colours and type, no layout. */
export interface TemplateTheme {
  /** Page background. */
  bg: string
  /** Body text. */
  ink: string
  /** Muted text. */
  muted: string
  /** Primary brand colour: buttons, links. */
  accent: string
  /** Text on top of the accent colour. */
  onAccent: string
  /** Quiet surface: cards, alternating sections. */
  surface: string
  /** Hairlines. */
  line: string
  /** Dark section background. */
  dark: string
  /** Text on the dark background. */
  onDark: string
  /** Google Fonts family for headings and for body. */
  headingFont: string
  bodyFont: string
  /** How round the corners are: sharp trades, soft care. */
  radius: string
}
