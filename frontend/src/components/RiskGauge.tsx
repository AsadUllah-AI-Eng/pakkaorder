/** Horizontal 0-1 risk scale with the medium / high cut-offs marked, and an optional marker at p. */
import { fmtScore } from '@/lib/format'

interface RiskGaugeProps {
  /** Failure probability p (0-1). Leave out to show only the bands. */
  value?: number
  /** Cut-offs from the API (/api/rules or /api/overview risk_bands). */
  medium: number
  high: number
}

const pct = (x: number) => `${Math.min(Math.max(x, 0), 1) * 100}%`

export function RiskGauge({ value, medium, high }: RiskGaugeProps) {
  const band = value === undefined ? null : value >= high ? 'high' : value >= medium ? 'medium' : 'low'
  const label =
    `Risk scale 0 to 1: low below ${fmtScore(medium)}, medium from ${fmtScore(medium)}, ` +
    `high from ${fmtScore(high)}` + (value === undefined ? '' : `. This order: ${fmtScore(value)} (${band}).`)
  return (
    <div role="img" aria-label={label} className="w-full">
      <div className="relative h-5 text-[11px] text-muted-foreground tabular-nums" aria-hidden>
        {/* Labels sit on the outer side of each tick so the two never overlap. */}
        <span className="absolute -translate-x-full pr-1" style={{ left: pct(medium) }}>{fmtScore(medium)}</span>
        <span className="absolute pl-1" style={{ left: pct(high) }}>{fmtScore(high)}</span>
      </div>
      <div className="relative flex h-2.5 gap-0.5" aria-hidden>
        <div className="rounded-l-full bg-dispatch/55" style={{ width: pct(medium) }} />
        <div className="bg-confirm/60" style={{ width: pct(high - medium) }} />
        <div className="flex-1 rounded-r-full bg-advance/60" />
        {value !== undefined && (
          <div
            className="absolute -top-1 h-4.5 w-1 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
            style={{ left: pct(value) }}
          />
        )}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted-foreground" aria-hidden>
        <span>0 · low</span>
        <span>medium</span>
        <span>high · 1</span>
      </div>
    </div>
  )
}
