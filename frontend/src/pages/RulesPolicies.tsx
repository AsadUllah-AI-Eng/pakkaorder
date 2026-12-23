/** Rules & Policies: the nine rules (first match fires) and the four policies on the 2018 test set. */
import { Info, Lightbulb } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import { usePolicies, useRules } from '@/api/hooks'
import type { Policies, Policy, Rule, Rules } from '@/api/types'
import { ActionBadge } from '@/components/ActionBadge'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { SectionCard } from '@/components/SectionCard'
import { ErrorState, LoadingSkeleton } from '@/components/States'
import { LEGEND, SERIES, TICK, TOOLTIP } from '@/lib/chart'
import { fmtInt, fmtPct, fmtScore } from '@/lib/format'

/** Policy fields compared, in chart order. */
const MEASURES = [
  { key: 'acted_pct', label: 'Acted on' },
  { key: 'failed_caught_pct', label: 'Failed caught' },
  { key: 'good_burdened_pct', label: 'Good burdened' },
  { key: 'advance_payment_pct', label: 'Advance payment' },
] as const

export function RulesPolicies() {
  const rules = useRules()
  const policies = usePolicies()
  if (rules.isError || policies.isError) {
    return <ErrorState onRetry={() => { void rules.refetch(); void policies.refetch() }} />
  }
  if (!rules.data || !policies.data) return <LoadingSkeleton blocks={3} />
  return (
    <div className="grid gap-6">
      <RuleBase data={rules.data} />
      <KeyMessage data={policies.data} />
      <PolicyTable data={policies.data} />
      <PolicyChart policies={policies.data.policies} />
    </div>
  )
}

function RuleBase({ data }: { data: Rules }) {
  const total = data.rules.reduce((s, r) => s + r.orders, 0)
  return (
    <SectionCard
      title="The rule base (R1–R9)"
      description={`How each rule did on the ${fmtInt(total)} test orders of 2018: orders it fired on and how many of them failed.`}
    >
      <p className="mb-4 flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-medium text-foreground">Forward chaining, first match fires.</span> The rules are
          checked from R1 down; the first rule whose condition holds fires and gives the action, so every order gets
          exactly one rule (R9 is the default). Risk bands use the model’s p: medium p ≥ {fmtScore(data.medium)}, high
          p ≥ {fmtScore(data.high)} ({data.basis}). High-failure categories: {data.high_fail_categories.join(', ')}.
        </span>
      </p>
      <div className="overflow-x-auto">
        <DataTable<Rule>
          rows={data.rules}
          rowKey={(r) => r.rule}
          columns={[
            { header: 'Rule', cell: (r) => <span className="font-medium">{r.rule}</span> },
            { header: 'Condition', cell: (r) => <span className="block min-w-56 whitespace-normal">{r.condition}</span> },
            { header: 'Action', cell: (r) => <ActionBadge action={r.action} /> },
            { header: 'Orders', align: 'right', cell: (r) => fmtInt(r.orders) },
            { header: 'Failed %', align: 'right', cell: (r) => fmtPct(r.failed_pct) },
          ]}
        />
      </div>
    </SectionCard>
  )
}

/** The rules act on as many orders as a same-volume cut-off and catch about the same share. */
function KeyMessage({ data }: { data: Policies }) {
  const es = data.policies.find((p) => p.key === 'expert_system')
  const sv = data.policies.find((p) => p.key === 'same_volume')
  if (!es || !sv) return null
  return (
    <aside aria-label="Key message" className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm">
      <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="space-y-1.5">
        <p className="font-semibold">The rules catch the same share as a same-volume cut-off</p>
        <p className="text-muted-foreground">
          Both act on {fmtPct(es.acted_pct)} of orders and catch {fmtPct(es.failed_caught_pct)} vs{' '}
          {fmtPct(sv.failed_caught_pct)} of failed orders (cut-off p ≥ {fmtScore(data.same_volume_cut)}). The rules’
          value is not a higher catch rate: it is the <span className="font-medium text-foreground">targeted
          action</span> (advance payment for {fmtPct(es.advance_payment_pct)} of orders, a call for the rest) and
          the <span className="font-medium text-foreground">stated reason</span> for every decision.
        </p>
      </div>
    </aside>
  )
}

function PolicyTable({ data }: { data: Policies }) {
  return (
    <SectionCard title="Policy comparison" description="Share of the 2018 test orders (acted on, advance payment), of failed orders (caught) and of good orders (burdened).">
      <div className="overflow-x-auto">
        <DataTable<Policy>
          rows={data.policies}
          rowKey={(p) => p.key}
          rowClassName={(p) => (p.key === 'expert_system' ? 'bg-primary/8 font-medium hover:bg-primary/12' : undefined)}
          columns={[
            { header: 'Policy', cell: (p) => <span className="block min-w-40 whitespace-normal">{p.name}</span> },
            ...MEASURES.map((m) => ({
              header: m.label, align: 'right' as const, cell: (p: Policy) => fmtPct(p[m.key]),
            })),
          ]}
        />
      </div>
    </SectionCard>
  )
}

function PolicyChart({ policies }: { policies: Policy[] }) {
  const reduceMotion = useReducedMotion()
  // One group per measure, one bar per policy (colour follows the policy).
  const rows = MEASURES.map((m) => ({
    measure: m.label, ...Object.fromEntries(policies.map((p) => [p.key, p[m.key]])),
  }))
  const summary = policies
    .map((p) => `${p.name}: ${MEASURES.map((m) => `${m.label} ${fmtPct(p[m.key])}`).join(', ')}`)
    .join('; ')
  return (
    <ChartCard
      title="Policies side by side"
      description="Percent of orders per measure. Dispatch-all acts on nothing, so its bars are zero."
      table={
        <DataTable
          rows={rows}
          rowKey={(r) => r.measure}
          columns={[
            { header: 'Measure', cell: (r) => r.measure },
            ...policies.map((p) => ({
              header: p.name, align: 'right' as const,
              cell: (r: Record<string, string | number>) => fmtPct(Number(r[p.key])),
            })),
          ]}
        />
      }
    >
      <div role="img" aria-label={`Policy comparison. ${summary}`}>
        {/* Horizontal bars: the measure names fit on narrow screens too. */}
        <ResponsiveContainer width="100%" height={380}>
          <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 16, top: 8, bottom: 0 }} barGap={2}>
            <CartesianGrid stroke="var(--border)" horizontal={false} />
            <XAxis type="number" tick={TICK} tickLine={false} axisLine={false} unit="%" domain={[0, 100]} />
            <YAxis type="category" dataKey="measure" tick={TICK} tickLine={false} width={110} interval={0} />
            <Tooltip {...TOOLTIP} formatter={(v) => fmtPct(Number(v))} />
            <Legend {...LEGEND} />
            {policies.map((p, i) => (
              <Bar
                key={p.key} dataKey={p.key} name={p.name} fill={SERIES[i]} radius={[0, 4, 4, 0]}
                isAnimationActive={!reduceMotion}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}
