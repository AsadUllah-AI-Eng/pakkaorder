import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderWithClient } from '@/test/mockApi'
import { CostSimulator } from './CostSimulator'

afterEach(() => vi.unstubAllGlobals())

/** Body of the last POST /api/cost/simulate. */
const lastSimulate = (fetchMock: ReturnType<typeof mockApi>) => {
  const calls = fetchMock.mock.calls.filter(([url]) => url === '/api/cost/simulate')
  return JSON.parse(String(calls[calls.length - 1][1]?.body))
}

describe('Cost Simulator page', () => {
  it('shows the illustrative banner and the base-case costs', async () => {
    const fetchMock = mockApi()
    renderWithClient(<CostSimulator />)
    expect(screen.getByRole('note')).toHaveTextContent('Illustrative – assumed costs, not observed')
    expect(await screen.findByTestId('cheapest')).toHaveTextContent('Cheapest: Expert system (9 rules)Rs 125.9')
    expect(lastSimulate(fetchMock)).toEqual({ L: 400, q: 0.25, a: 0.2 })
    expect(screen.getByRole('img', { name: /Rs 125\.9.*Rs 132\.7.*Rs 130\.5.*Rs 144\.8/ })).toBeInTheDocument()
  })

  it('sends the slider values and highlights the cheapest policy; Base case restores 400 / 0.25 / 0.2', async () => {
    const fetchMock = mockApi()
    renderWithClient(<CostSimulator />)
    await screen.findByTestId('cheapest')
    const [L, q, a] = screen.getAllByRole('slider')
    expect([L, q, a].map((s) => (s as HTMLInputElement).value)).toEqual(['400', '0.25', '0.2'])
    // Slider ranges are the notebook's scenario levels.
    expect([L.getAttribute('min'), L.getAttribute('max'), a.getAttribute('max')]).toEqual(['250', '600', '0.4'])

    fireEvent.change(a, { target: { value: '0.4' } })
    await waitFor(() => expect(screen.getByTestId('cheapest')).toHaveTextContent('Cheapest: Single cut-off p >= 0.5Rs 130.5'))
    expect(lastSimulate(fetchMock)).toEqual({ L: 400, q: 0.25, a: 0.4 })

    fireEvent.change(L, { target: { value: '600' } })
    await waitFor(() => expect(lastSimulate(fetchMock)).toEqual({ L: 600, q: 0.25, a: 0.4 }))

    fireEvent.click(screen.getByRole('button', { name: 'Base case (L 400, q 0.25, a 0.2)' }))
    expect([L, q, a].map((s) => (s as HTMLInputElement).value)).toEqual(['400', '0.25', '0.2'])
    await waitFor(() => expect(screen.getByTestId('cheapest')).toHaveTextContent('Expert system (9 rules)Rs 125.9'))
  })

  it('summarises the 27 scenarios from the data', async () => {
    mockApi()
    const { container } = renderWithClient(<CostSimulator />)
    expect(await screen.findByText('The 27 scenarios: rules cheapest in 15 of 27')).toBeInTheDocument()
    expect(screen.getByText(/When a = 0\.4, the rules are cheapest in only 1 of 9/)).toBeInTheDocument()
    expect(container.querySelectorAll('td[data-rules-cheapest="true"]')).toHaveLength(15)
  })
})
