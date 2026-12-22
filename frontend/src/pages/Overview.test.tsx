import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Overview as OverviewData } from '@/api/types'
import { Overview } from './Overview'

// Trimmed copy of the real /api/overview response (artifacts exported in Colab).
const OVERVIEW: OverviewData = {
  data_funnel: {
    item_rows: 584524, cod_item_rows: 272692, cod_orders: 183093, resolved_orders: 181953,
    final_orders: 181059, customers: 75436,
  },
  failed_pct: { all: 31.684147156451765, test: 36.20089983726347 },
  split_orders: { train: 149720, fit: 106696, validation: 43024, test: 31339 },
  chosen: { LR: 'C=0.1' },
  cutoff: 0.5,
  risk_bands: { medium: 0.49296369395843515, high: 0.5994676823901189 },
  test_metrics: {
    'Logistic Regression': { 'PR-AUC': 0.5407105870867985 },
    "Dummy (always 'failed')": { 'PR-AUC': 0.3620089983726347 },
  },
  policies: [{
    key: 'expert_system', name: 'Expert system (9 rules)', acted_pct: 41.06704106704107,
    failed_caught_pct: 56.13926840017629, good_burdened_pct: 32.5147544263279,
    advance_payment_pct: 15.128115128115127,
  }],
  limitation: 'One marketplace, 2016-2018 data, moderate model skill.',
}

function renderOverview() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <Overview />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('Overview page', () => {
  it('renders the KPIs and headline results from the API', async () => {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => OVERVIEW }))
    vi.stubGlobal('fetch', fetchMock)
    renderOverview()

    expect(await screen.findByText('181,059')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/overview', undefined)
    expect(screen.getByText('31.7%')).toBeInTheDocument()
    expect(screen.getByText('31,339')).toBeInTheDocument()
    expect(screen.getByText('0.541')).toBeInTheDocument()
    expect(screen.getByText('0.362')).toBeInTheDocument()
    expect(screen.getByText('41.1%')).toBeInTheDocument()
    expect(screen.getByText('56.1%')).toBeInTheDocument()
    expect(screen.getByText('15.1%')).toBeInTheDocument()
    // Funnel counts are in the chart's accessible label
    expect(screen.getByRole('img', { name: /Item rows 584,524.*COD item rows 272,692.*COD orders 183,093.*Final orders 181,059/ })).toBeInTheDocument()
  })

  it('shows an error with a retry button when the API fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })))
    renderOverview()
    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
  })
})
