/** Shared Recharts styling so every chart follows the theme (light and dark) the same way. */

/** Tooltip box in the popover colours. Spread into <Tooltip {...TOOLTIP} />. */
export const TOOLTIP = {
  contentStyle: {
    background: 'var(--popover)', border: '1px solid var(--border)',
    borderRadius: 8, color: 'var(--popover-foreground)', fontSize: 12,
  },
  labelStyle: { color: 'var(--popover-foreground)', fontWeight: 500 },
  itemStyle: { color: 'var(--popover-foreground)' },
  cursor: { fill: 'var(--muted)', opacity: 0.5 },
}

/** Legend in the series' drawing order (not alphabetical), its text in the text colour. */
export const LEGEND = {
  itemSorter: null,
  wrapperStyle: { fontSize: 12, color: 'var(--foreground)' },
  formatter: (value: string) => <span style={{ color: 'var(--foreground)' }}>{value}</span>,
}

/** Axis tick text in the muted text colour. */
export const TICK = { fill: 'var(--muted-foreground)', fontSize: 12 }

/** Categorical colours in fixed order (never cycled; colour follows the entity). */
export const SERIES = ['var(--series-1)', 'var(--series-2)', 'var(--series-3)', 'var(--series-4)']

/** Policy name without its bracketed detail, e.g. "Expert system (9 rules)" -> "Expert system". */
export const shortName = (name: string) => name.replace(/\s*\(.*\)\s*$/, '')
