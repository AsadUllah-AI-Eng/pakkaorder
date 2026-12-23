import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { ThemeToggle } from './ThemeToggle'

describe('ThemeToggle', () => {
  it('starts dark and switches the <html> class both ways, remembering the choice', async () => {
    const user = userEvent.setup()
    const html = document.documentElement
    render(<ThemeToggle />)
    expect(html).toHaveClass('dark')

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(html).not.toHaveClass('dark')
    expect(localStorage.getItem('pakkaorder-theme')).toBe('light')

    await user.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(html).toHaveClass('dark')
  })
})
