import { notFound } from 'next/navigation'

import { requireAdmin } from '@/lib/auth'
import { lead, plannen, templates } from '@/lib/admin'
import { LeadDetail } from './LeadDetail'

export const dynamic = 'force-dynamic'

export default async function LeadPagina({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin()
  const { id } = await params

  const [rij, alleTemplates, allePlannen] = await Promise.all([lead(id), templates(), plannen()])
  if (!rij) notFound()

  return <LeadDetail lead={rij} templates={alleTemplates} plannen={allePlannen} />
}
