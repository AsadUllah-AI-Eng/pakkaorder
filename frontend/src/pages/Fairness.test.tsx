import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderWithClient } from '@/test/mockApi'
import { Fairness } from './Fairness'

afterEach(() => vi.unstubAllGlobals())

describe('Fairness page', () => {
  it('shows findings and group charts that match the data', async () => {
    mockApi()
    renderWithClient(<Fairness />)
    expect(await screen.findByText(/Discounted orders fail less often than full-price orders \(22\.6% vs 37\.7%\) yet 46\.5% of their good orders are burdened, vs 30\.6%/)).toBeInTheDocument()
    expect(screen.getByText(/catch fewer failures for new customers \(48\.7%\) than for returning ones \(64\.6%\).*burdened more \(36\.6% vs 28\.7%\)/)).toBeInTheDocument()
    expect(screen.getByText(/For orders >Rs 5k the rules catch 89\.3% of failures but burden 81\.8%/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Customer type\. New: caught 48\.7%, burdened 28\.7%; Returning: caught 64\.6%, burdened 36\.6%/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Order value\. <=Rs 1k: caught 38\.7%, burdened 20\.2%; Rs 1k-5k: .*; >Rs 5k: caught 89\.3%, burdened 81\.8%/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Main category\. Appliances: caught 70\.2%/ })).toBeInTheDocument()
    expect(screen.getByText(/no gender, city or income field/)).toBeInTheDocument()
  })
})
