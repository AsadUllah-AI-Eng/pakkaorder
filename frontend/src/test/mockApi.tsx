/** Test helpers: a fake fetch that answers with real API responses saved in ./fixtures. */
import type { ReactElement } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { vi } from 'vitest'
import { SCORES } from '@/pages/OrderCheck.fixtures'
import cases from './fixtures/cases.json'
import coefficients from './fixtures/coefficients.json'
import costScenarios from './fixtures/cost_scenarios.json'
import curves from './fixtures/curves.json'
import fairness from './fixtures/fairness.json'
import health from './fixtures/health.json'
import metrics from './fixtures/metrics.json'
import overview from './fixtures/overview.json'
import policies from './fixtures/policies.json'
import rules from './fixtures/rules.json'
import simulateA04 from './fixtures/simulate_a04.json'
import simulateBase from './fixtures/simulate_base.json'
import tree from './fixtures/tree.json'

// Saved with FastAPI's TestClient from the committed artifacts (GET responses as-is).
const GET: Record<string, unknown> = {
  '/api/health': health, '/api/overview': overview, '/api/cases': cases, '/api/metrics': metrics, '/api/curves': curves,
  '/api/coefficients': coefficients, '/api/tree': tree, '/api/rules': rules,
  '/api/policies': policies, '/api/fairness': fairness, '/api/cost/scenarios': costScenarios,
}

/**
 * Stub fetch. POST /api/cost/simulate answers the saved a = 0.4 response when a = 0.4, else the base case;
 * POST /api/score answers the saved response for that order value (cases A and D, startup).
 */
export function mockApi() {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    let body: unknown = GET[url]
    if (url === '/api/cost/simulate') {
      body = JSON.parse(String(init?.body)).a === 0.4 ? simulateA04 : simulateBase
    }
    if (url === '/api/score') body = SCORES[String(JSON.parse(String(init?.body)).order_value)]
    if (body === undefined) return { ok: false, status: 404, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => body }
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Render inside a fresh QueryClient (no retries, no shared cache between tests). */
export function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}
