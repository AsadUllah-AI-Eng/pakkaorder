/** The app's pages, in sidebar order. The header shows the matching title. */
import {
  BrainCircuit, Calculator, ClipboardCheck, Info, LayoutDashboard, ListChecks, Scale,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  title: string
  icon: LucideIcon
}

export const NAV: NavItem[] = [
  { path: '/', title: 'Overview', icon: LayoutDashboard },
  { path: '/order-check', title: 'Order Check', icon: ClipboardCheck },
  { path: '/models', title: 'Models', icon: BrainCircuit },
  { path: '/rules', title: 'Rules & Policies', icon: ListChecks },
  { path: '/cost', title: 'Cost Simulator', icon: Calculator },
  { path: '/fairness', title: 'Fairness', icon: Scale },
  { path: '/about', title: 'About', icon: Info },
]
