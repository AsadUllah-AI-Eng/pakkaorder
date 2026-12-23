import { screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { mockApi, renderWithClient } from '@/test/mockApi'

afterEach(() => vi.unstubAllGlobals())

describe('About page (loaded lazily through the router)', () => {
  it('shows the project, the live check count and the repo link', async () => {
    mockApi()
    renderWithClient(<MemoryRouter initialEntries={['/about']}><App /></MemoryRouter>)
    expect(await screen.findByText('151/151')).toBeInTheDocument()
    expect(screen.getByText('Research question:').closest('p')).toHaveTextContent(
      'Research question: To what extent can interpretable machine-learning models, combined with a rule-based ' +
      'expert system, identify failed cash-on-delivery orders in Pakistani e-commerce and support fair, ' +
      'explainable dispatch decisions?',
    )
    expect(screen.getByText(/Sellers \(fewer wasted shipments\), customers .* couriers .* the marketplace/)).toBeInTheDocument()
    expect(screen.getByText(/Asad Ullah \(70202130\)/)).toBeInTheDocument()
    expect(screen.getByText(/Dr Muhammad Umar Nasir/)).toBeInTheDocument()
    expect(screen.getByText(/recommendation – the seller decides/)).toBeInTheDocument()
    expect(screen.getByText(/scikit-learn 1\.9\.1/)).toHaveTextContent('the pinned versions')
    expect(screen.getByText('Version 1.0.0')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Source code on GitHub/ })).toHaveAttribute('href', 'https://github.com/AsadUllah-AI-Eng/pakkaorder')
  })
})
