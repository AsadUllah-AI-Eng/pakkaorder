/** Routes. Each page is its own chunk (React.lazy), so the first download only holds the shell. */
import { lazy, Suspense, type ComponentType } from 'react'
import { Route, Routes } from 'react-router'
import { EmptyState, LoadingSkeleton } from '@/components/States'
import { AppLayout } from '@/layout/AppLayout'

/** lazy() for a page module with a named export. */
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))

const Overview = page(() => import('@/pages/Overview'), 'Overview')
const OrderCheck = page(() => import('@/pages/OrderCheck'), 'OrderCheck')
const Models = page(() => import('@/pages/Models'), 'Models')
const RulesPolicies = page(() => import('@/pages/RulesPolicies'), 'RulesPolicies')
const CostSimulator = page(() => import('@/pages/CostSimulator'), 'CostSimulator')
const Fairness = page(() => import('@/pages/Fairness'), 'Fairness')
const About = page(() => import('@/pages/About'), 'About')

/** Paths match layout/nav.ts. */
const ROUTES: [string, ComponentType][] = [
  ['/order-check', OrderCheck], ['/models', Models], ['/rules', RulesPolicies],
  ['/cost', CostSimulator], ['/fairness', Fairness], ['/about', About],
]

/** Suspend inside the layout, so the sidebar and header stay while a page chunk loads. */
const load = (Page: ComponentType) => (
  <Suspense fallback={<LoadingSkeleton blocks={3} />}><Page /></Suspense>
)

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={load(Overview)} />
        {ROUTES.map(([path, Page]) => <Route key={path} path={path} element={load(Page)} />)}
        <Route path="*" element={<EmptyState title="Page not found" />} />
      </Route>
    </Routes>
  )
}
