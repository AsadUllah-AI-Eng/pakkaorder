/** Routes: Overview and Order Check are built; the other pages are placeholders for now. */
import { Route, Routes } from 'react-router'
import { EmptyState } from '@/components/States'
import { AppLayout } from '@/layout/AppLayout'
import { NAV } from '@/layout/nav'
import { OrderCheck } from '@/pages/OrderCheck'
import { Overview } from '@/pages/Overview'
import { Placeholder } from '@/pages/Placeholder'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Overview />} />
        <Route path="/order-check" element={<OrderCheck />} />
        {NAV.slice(2).map((item) => (
          <Route key={item.path} path={item.path} element={<Placeholder item={item} />} />
        ))}
        <Route path="*" element={<EmptyState title="Page not found" />} />
      </Route>
    </Routes>
  )
}
