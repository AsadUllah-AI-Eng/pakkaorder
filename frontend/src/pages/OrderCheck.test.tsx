import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { OrderCheck } from './OrderCheck'
import { CASES, RULES, SCORES } from './OrderCheck.fixtures'

const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body })

/** Mocked API: /cases, /rules, and /score answered by order value from the real responses. */
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  if (url === '/api/cases') return json(CASES)
  if (url === '/api/rules') return json(RULES)
  if (url === '/api/score') {
    const body = JSON.parse(String(init?.body)) as { order_value: number }
    return json(SCORES[String(body.order_value)])
  }
  return json({}, 404)
})

const scoreCalls = () => fetchMock.mock.calls.filter(([url]) => url === '/api/score')

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <OrderCheck />
    </QueryClientProvider>,
  )
}

beforeEach(() => vi.stubGlobal('fetch', fetchMock))
afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockClear()
})

describe('Order Check page', () => {
  it('a preset fills the form, scores it and matches the article', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Case A' }))

    expect(screen.getByLabelText('Order value')).toHaveValue(45000)
    expect(screen.getByLabelText('Main category')).toHaveValue('Mobiles & Tablets')
    expect(await screen.findByTestId('risk-p')).toHaveTextContent('0.726')
    expect(screen.getByText('High risk and order above Rs 5,000: ask for advance payment')).toBeInTheDocument()
    expect(screen.getByText('Matches the research article: p = 0.726, rule R2')).toBeInTheDocument()
    expect(scoreCalls()).toHaveLength(1)
    // The session table has one row
    expect(within(screen.getByRole('table', { name: /checked in this session/ })).getByText('Rs 45,000')).toBeInTheDocument()
  })

  it('highlights the fired rule in the rule path', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole('button', { name: 'Case A' }))

    const fired = await screen.findByRole('listitem', { current: 'step' })
    expect(fired).toHaveTextContent('R2')
    expect(fired).toHaveAttribute('data-status', 'fired')
    const steps = screen.getAllByRole('listitem').filter((li) => li.hasAttribute('data-status'))
    expect(steps.map((s) => s.dataset.status)).toEqual(
      ['not_matched', 'fired', ...Array(7).fill('not_checked')],
    )
  })

  it('shows the cut-off note only when the two decisions differ', async () => {
    const user = userEvent.setup()
    renderPage()
    // Case A: rules ADVANCE_PAYMENT, cut-off CONFIRM_CALL
    await user.click(await screen.findByRole('button', { name: 'Case A' }))
    expect(await screen.findByTestId('cutoff-differs')).toHaveTextContent('The two differ')
    // Case D: both DISPATCH
    await user.click(screen.getByRole('button', { name: 'Case D' }))
    expect(await screen.findByText('Matches the research article: p = 0.382, rule R7')).toBeInTheDocument()
    expect(screen.queryByTestId('cutoff-differs')).not.toBeInTheDocument()
  })

  it('blocks earlier failed orders above earlier orders without calling the API', async () => {
    const user = userEvent.setup()
    renderPage()
    await user.type(await screen.findByLabelText('Order value'), '1500')
    await user.selectOptions(screen.getByLabelText('Main category'), 'Books')
    await user.clear(screen.getByLabelText('Earlier orders'))
    await user.type(screen.getByLabelText('Earlier orders'), '1')
    await user.clear(screen.getByLabelText('Earlier failed orders'))
    await user.type(screen.getByLabelText('Earlier failed orders'), '2')
    await user.click(screen.getByRole('button', { name: 'Check order' }))

    expect(screen.getByText('Cannot be more than earlier orders')).toBeInTheDocument()
    expect(screen.getByLabelText('Earlier failed orders')).toHaveAttribute('aria-invalid', 'true')
    expect(scoreCalls()).toHaveLength(0)
  })

  it('shows the API 422 message', async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole('button', { name: 'Case A' })
    fetchMock.mockImplementationOnce(async () =>
      json({ detail: [{ loc: ['body', 'month'], msg: 'Input should be less than or equal to 12' }] }, 422))
    await user.click(screen.getByRole('button', { name: 'Case A' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The API rejected this order: month: Input should be less than or equal to 12')
  })
})
