import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Action } from '@/api/types'
import { ActionBadge } from './ActionBadge'

// action -> visible label, colour token class, lucide icon class
const CASES: [Action, string, string, string][] = [
  ['DISPATCH', 'Dispatch', 'text-dispatch', 'lucide-truck'],
  ['CONFIRM_CALL', 'Confirm call', 'text-confirm', 'lucide-phone-call'],
  ['ADVANCE_PAYMENT', 'Advance payment', 'text-advance', 'lucide-wallet'],
]

describe('ActionBadge', () => {
  it.each(CASES)('%s shows label, colour and icon', (action, label, colour, icon) => {
    render(<ActionBadge action={action} />)
    const badge = screen.getByText(label)
    expect(badge).toHaveAttribute('data-action', action)
    expect(badge).toHaveClass(colour)
    const svg = badge.querySelector('svg')
    expect(svg).toHaveClass(icon)
    expect(svg).toHaveAttribute('aria-hidden')
  })
})
