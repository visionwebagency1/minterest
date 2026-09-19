import { Shell, type NavItem } from '@/components/Shell'
import { requireAdmin } from '@/lib/auth'

export const dynamic = 'force-dynamic'

const NAV: NavItem[] = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/leads', label: 'Aanvragen' },
  { href: '/admin/sites', label: 'Sites' },
  { href: '/admin/assistent', label: 'Assistent' },
]

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin()
  return (
    <Shell user={user} nav={NAV} area="Websites admin">
      {children}
    </Shell>
  )
}
