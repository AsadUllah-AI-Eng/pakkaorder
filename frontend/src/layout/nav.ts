/** The app's pages, in sidebar order. The header shows the matching title. */
import {
  BrainCircuit, Calculator, ClipboardCheck, Info, LayoutDashboard, ListChecks, Scale,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  title: string
  icon: LucideIcon
  /** What the page will show (used by the placeholders until each page is built). */
  summary: string
}

export const NAV: NavItem[] = [
  { path: '/', title: 'Overview', icon: LayoutDashboard, summary: 'Headline numbers of the study.' },
  { path: '/order-check', title: 'Order Check', icon: ClipboardCheck, summary: 'Score one COD order: risk, the rule that fires and the action.' },
  { path: '/models', title: 'Models', icon: BrainCircuit, summary: 'Test metrics, PR curves, LR coefficients and the decision tree.' },
  { path: '/rules', title: 'Rules & Policies', icon: ListChecks, summary: 'The expert-system rules and the policy comparison.' },
  { path: '/cost', title: 'Cost Simulator', icon: Calculator, summary: 'Illustrative cost per order under assumed costs.' },
  { path: '/fairness', title: 'Fairness', icon: Scale, summary: 'Failed orders caught vs good orders burdened per group.' },
  { path: '/about', title: 'About', icon: Info, summary: 'Data, method, limitations and credits.' },
]
