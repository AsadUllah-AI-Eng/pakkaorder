import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi, renderWithClient } from '@/test/mockApi'
import { Models } from './Models'

afterEach(() => vi.unstubAllGlobals())

describe('Models page', () => {
  it('shows the test metrics with LR as the winner', async () => {
    mockApi()
    renderWithClient(<Models />)
    const lrRow = (await screen.findByText('Best PR-AUC')).closest('tr')!
    expect(lrRow).toHaveTextContent('Logistic Regression')
    for (const v of ['0.570', '0.443', '0.722', '0.549', '0.663', '0.541', '0.476', '59.0%']) {
      expect(within(lrRow).getByText(v)).toBeInTheDocument()
    }
    const knn = screen.getAllByText('k-NN')[0].closest('tr')!
    expect(knn).toHaveTextContent('0.670')
    expect(knn).toHaveTextContent('0.244')
  })

  it('explains why accuracy misleads, from the API numbers', async () => {
    mockApi()
    renderWithClient(<Models />)
    const callout = await screen.findByRole('complementary', { name: 'Why accuracy misleads here' })
    expect(callout).toHaveTextContent('k-NN has the highest accuracy (0.670) but catches only 24.4% of failed orders')
    expect(callout).toHaveTextContent('F1 0.532')
  })

  it('shows the confusion matrix, validation choices, curves, coefficients and tree', async () => {
    mockApi()
    renderWithClient(<Models />)
    for (const n of ['9,683', '10,311', '3,155', '8,190']) expect(await screen.findByText(n)).toBeInTheDocument()
    expect(screen.getByText(/FP · 51\.6%/)).toBeInTheDocument() // 10,311 / (9,683 + 10,311)
    expect(screen.getByText(/TP · 72\.2%/)).toBeInTheDocument()
    expect(screen.getByText('0.5124').closest('tr')).toHaveTextContent('Chosen')
    expect(screen.getByText('0.5242').closest('tr')).toHaveTextContent('Chosen')
    expect(screen.getByText('0.5147').closest('tr')).toHaveTextContent('Chosen')
    expect(screen.getByText('0.5122').closest('tr')).not.toHaveTextContent('Chosen')
    expect(screen.getByRole('img', { name: /Logistic Regression PR-AUC 0\.541.*no-skill baseline 0\.362/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /strongest raise Category: Others 0\.677, strongest lower Category: Soghaat -0\.823/ })).toBeInTheDocument()
    expect(screen.getByText(/first question is “Order value > Rs [\d,]+\?”/)).toHaveTextContent('62.6% failed share vs 44.4%')
    expect(screen.getByText('149,720')).toBeInTheDocument()
  })
})
