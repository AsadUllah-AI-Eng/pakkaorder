import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderWithClient } from '@/test/mockApi'
import { RulesPolicies } from './RulesPolicies'

afterEach(() => vi.unstubAllGlobals())

describe('Rules & Policies page', () => {
  it('lists the nine rules with orders and failed % on the test set', async () => {
    mockApi()
    renderWithClient(<RulesPolicies />)
    const row = async (rule: string) => (await screen.findByText(rule)).closest('tr')!
    expect(await row('R1')).toHaveTextContent(/984.*61\.1%/)
    expect(await row('R2')).toHaveTextContent(/Advance payment.*3,757.*57\.9%/)
    expect(await row('R8')).toHaveTextContent(/978.*20\.2%/)
    expect(await row('R9')).toHaveTextContent(/Dispatch.*15,100.*26\.7%/)
    expect(screen.getByText(/first match fires/i)).toBeInTheDocument()
    expect(screen.getByText(/31,339 test orders/)).toBeInTheDocument()
  })

  it('compares the policies and states the key message', async () => {
    mockApi()
    renderWithClient(<RulesPolicies />)
    const msg = await screen.findByRole('complementary', { name: 'Key message' })
    expect(msg).toHaveTextContent('Both act on 41.1% of orders and catch 56.1% vs 56.2%')
    expect(msg).toHaveTextContent('p ≥ 0.546')
    expect(msg).toHaveTextContent('advance payment for 15.1%')
    expect(screen.getByText('Single cut-off p >= 0.5').closest('tr')).toHaveTextContent(/59\.0%.*72\.2%.*51\.6%.*0\.0%/)
    expect(screen.getByText('Expert system (9 rules)').closest('tr')).toHaveTextContent(/41\.1%.*56\.1%.*32\.5%.*15\.1%/)
  })
})
