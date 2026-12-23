/**
 * Accessibility: axe-core on every page, rendered through the real router and layout (landmarks, names,
 * labels, ARIA). The test fails on any "serious" or "critical" violation.
 * jsdom has no layout or computed colours, so colour contrast is checked in a real browser instead
 * (see the PR notes); here that rule is switched off rather than reported as "incomplete".
 */
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '@/App'
import { mockApi, renderWithClient } from '@/test/mockApi'

/** Path and a text that only appears once the page's data has loaded. */
const PAGES: [string, string][] = [
  ['/', 'Data funnel'],
  ['/order-check', 'Case A'],
  ['/models', 'Validation tuning'],
  ['/rules', 'Policy comparison'],
  ['/cost', 'Your assumptions'],
  ['/fairness', 'Findings'],
  ['/about', '151/151'],
]

/** Serious/critical violations as "rule: selector" lines (readable in a failing test). */
async function seriousViolations() {
  const { violations } = await axe.run(document.body, { rules: { 'color-contrast': { enabled: false } } })
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`))
}

async function renderAt(path: string, ready: string) {
  mockApi()
  renderWithClient(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>)
  await screen.findAllByText(ready, undefined, { timeout: 5000 })
  await waitFor(() => expect(document.querySelector('[data-slot=skeleton]')).toBeNull())
}

afterEach(() => vi.unstubAllGlobals())

// axe over a full page in jsdom takes a few seconds
describe('axe-core: no serious or critical accessibility issues', { timeout: 30_000 }, () => {
  it.each(PAGES)('%s', async (path, ready) => {
    await renderAt(path, ready)
    expect(await seriousViolations()).toEqual([])
  })

  it('/order-check with a scored order (result and rule trace)', async () => {
    await renderAt('/order-check', 'Case A')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Case A' }))
    await screen.findAllByText('R2', undefined, { timeout: 5000 })
    expect(await seriousViolations()).toEqual([])
  })
})
