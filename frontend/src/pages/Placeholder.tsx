/** Stand-in for pages built in later PRs. */
import { Construction } from 'lucide-react'
import { EmptyState } from '@/components/States'
import type { NavItem } from '@/layout/nav'

export function Placeholder({ item }: { item: NavItem }) {
  return <EmptyState icon={Construction} title={`${item.title} – coming soon`} description={item.summary} />
}
