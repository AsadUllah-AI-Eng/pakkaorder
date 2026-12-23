/**
 * Cost Simulator: illustrative cost per order of each policy for assumed L, q, a.
 * Slider ranges, the base case and the 27 scenarios all come from GET /api/cost/scenarios;
 * the costs come from POST /api/cost/simulate. Nothing here is observed data.
 */
import { useState } from 'react'
import { Check, RotateCcw, TriangleAlert } from 'lucide-react'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useReducedMotion } from 'motion/react'
import { useCostScenarios, useCostSimulate } from '@/api/hooks'
import type { PolicyCost, Scenario, Scenarios, SimulateRequest } from '@/api/types'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { SectionCard } from '@/components/SectionCard'
import { ErrorState, LoadingSkeleton } from '@/components/States'
import { Button } from '@/components/ui/button'
import { TICK, TOOLTIP, shortName } from '@/lib/chart'
import { cn } from '@/lib/utils'

/** Rs with one decimal, e.g. "Rs 125.9". */
const rs = (n: number) => `Rs ${n.toFixed(1)}`
/** Sorted distinct values of one assumption across the scenarios, e.g. a -> [0.1, 0.2, 0.4]. */
const levels = (s: Scenario[], k: 'L' | 'q' | 'a') => [...new Set(s.map((x) => x[k]))].sort((x, y) => x - y)

export function CostSimulator() {
  const { data, isError, refetch } = useCostScenarios()
  return (
    <div className="grid gap-6">
      <p
        role="note"
        className="flex items-center gap-2 rounded-xl border border-confirm/40 bg-confirm/10 p-3 text-sm font-medium"
      >
        <TriangleAlert aria-hidden className="size-4 shrink-0 text-confirm" />
        Illustrative – assumed costs, not observed
      </p>
      {isError ? <ErrorState onRetry={() => void refetch()} /> : !data ? <LoadingSkeleton blocks={2} /> : (
        <>
          <Simulator data={data} />
          <ScenarioGrid data={data} />
        </>
      )}
    </div>
  )
}

function Simulator({ data }: { data: Scenarios }) {
  const base: SimulateRequest = { L: data.base_case.L, q: data.base_case.q, a: data.base_case.a }
  const [costs, setCosts] = useState<SimulateRequest>(base)
  const sim = useCostSimulate(costs)
  const isBase = costs.L === base.L && costs.q === base.q && costs.a === base.a
  const { call_cost, margin } = data.assumptions

  // Slider range = the notebook's scenario grid (lowest to highest level of each assumption).
  const sliders = [
    { key: 'L', step: 50, fmt: (v: number) => `Rs ${v}` },
    { key: 'q', step: 0.05, fmt: (v: number) => v.toFixed(2) },
    { key: 'a', step: 0.05, fmt: (v: number) => v.toFixed(2) },
  ] as const

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <SectionCard
        className="lg:col-span-2"
        title="Your assumptions"
        description={`Fixed as in the notebook: Rs ${call_cost} per confirmation call; a good customer lost to an advance-payment request costs margin ${margin} × order value.`}
      >
        <div className="grid gap-5">
          {sliders.map(({ key, step, fmt }) => {
            const lv = levels(data.scenarios, key)
            return (
              <label key={key} className="grid gap-2 text-sm">
                <span className="flex justify-between gap-3">
                  <span><span className="font-semibold">{key}</span> – {String(data.assumptions[key])}</span>
                  <span className="font-semibold tabular-nums">{fmt(costs[key])}</span>
                </span>
                <input
                  type="range"
                  className="w-full accent-primary"
                  min={lv[0]} max={lv[lv.length - 1]} step={step} value={costs[key]}
                  // Round away float noise from the step arithmetic (0.1 + 3 x 0.05).
                  onChange={(e) => setCosts((c) => ({ ...c, [key]: Number(Number(e.target.value).toFixed(2)) }))}
                />
                <span className="flex justify-between text-xs text-muted-foreground tabular-nums">
                  <span>{fmt(lv[0])}</span><span>{fmt(lv[lv.length - 1])}</span>
                </span>
              </label>
            )
          })}
          <Button variant="outline" onClick={() => setCosts(base)} disabled={isBase} className="justify-self-start">
            <RotateCcw aria-hidden /> Base case (L {base.L}, q {base.q}, a {base.a})
          </Button>
        </div>
      </SectionCard>
      {sim.isError ? (
        <div className="lg:col-span-3"><ErrorState onRetry={() => void sim.refetch()} /></div>
      ) : !sim.data ? (
        <LoadingSkeleton blocks={1} className="lg:col-span-3" />
      ) : (
        <CostChart costs={sim.data.costs} cheapest={sim.data.cheapest} stale={sim.isPlaceholderData} />
      )}
    </div>
  )
}

function CostChart({ costs, cheapest, stale }: { costs: PolicyCost[]; cheapest: string; stale: boolean }) {
  const reduceMotion = useReducedMotion()
  const best = costs.find((c) => c.key === cheapest)
  const rows = costs.map((c) => ({ ...c, label: shortName(c.name) }))
  return (
    <ChartCard
      className={cn('lg:col-span-3 transition-opacity', stale && 'opacity-60')}
      title="Cost per order (Rs) on the 2018 test orders"
      description="Lower is better. The cheapest policy is highlighted."
      table={
        <DataTable<PolicyCost>
          rows={costs}
          rowKey={(c) => c.key}
          rowClassName={(c) => (c.key === cheapest ? 'bg-primary/8 font-medium' : undefined)}
          columns={[
            { header: 'Policy', cell: (c) => c.name },
            { header: 'Cost per order', align: 'right', cell: (c) => rs(c.cost_per_order) },
          ]}
        />
      }
    >
      {best && (
        <p className="mb-3 flex items-center gap-2 text-sm" data-testid="cheapest">
          <Check aria-hidden className="size-4 text-primary" />
          Cheapest: <span className="font-semibold">{best.name}</span>
          <span className="tabular-nums">{rs(best.cost_per_order)}</span>
        </p>
      )}
      <div role="img" aria-label={`Cost per order: ${costs.map((c) => `${c.name} ${rs(c.cost_per_order)}`).join(', ')}`}>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 72, top: 0, bottom: 0 }} barSize={26}>
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis type="category" dataKey="label" width={170} interval={0} tickLine={false} axisLine={false} tick={TICK} />
            <Tooltip {...TOOLTIP} formatter={(v) => [rs(Number(v)), 'Cost per order']} />
            <Bar dataKey="cost_per_order" radius={[0, 4, 4, 0]} isAnimationActive={!reduceMotion}>
              {rows.map((c) => <Cell key={c.key} fill={c.key === cheapest ? 'var(--chart-1)' : 'var(--chart-2)'} />)}
              <LabelList
                dataKey="cost_per_order" position="right" formatter={(v) => rs(Number(v))}
                style={{ fill: 'var(--foreground)', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** The 27 scenarios as three L x q grids (one per a); a cell is tinted when the rules are cheapest. */
function ScenarioGrid({ data }: { data: Scenarios }) {
  const s = data.scenarios
  const won = s.filter((x) => x.rules_cheapest).length
  const [Ls, qs, as] = [levels(s, 'L'), levels(s, 'q'), levels(s, 'a')]
  const aMax = as[as.length - 1]
  const atMax = s.filter((x) => x.a === aMax)
  const wonAtMax = atMax.filter((x) => x.rules_cheapest).length
  const find = (L: number, q: number, a: number) => s.find((x) => x.L === L && x.q === q && x.a === a)
  const cheapestOther = (x: Scenario) => Object.entries(x.cost).reduce((m, e) => (e[1] < m[1] ? e : m))[0]
  const policyKeys = Object.keys(data.policy_names)

  return (
    <ChartCard
      title={`The ${s.length} scenarios: rules cheapest in ${won} of ${s.length}`}
      description={`Cost per order of the expert system (Rs) for every combination of L, q and a used in the notebook. When a = ${aMax}, the rules are cheapest in only ${wonAtMax} of ${atMax.length}: asking good customers to prepay then costs more than the failures it prevents.`}
      table={
        <div className="overflow-x-auto">
          <DataTable<Scenario>
            rows={s}
            rowKey={(x) => `${x.L}-${x.q}-${x.a}`}
            rowClassName={(x) => (x.rules_cheapest ? 'bg-primary/8' : undefined)}
            columns={[
              { header: 'L', align: 'right', cell: (x) => x.L },
              { header: 'q', align: 'right', cell: (x) => x.q },
              { header: 'a', align: 'right', cell: (x) => x.a },
              ...policyKeys.map((k) => ({
                header: shortName(data.policy_names[k]), align: 'right' as const,
                cell: (x: Scenario) => x.cost[k].toFixed(1),
              })),
              { header: 'Rules cheapest', cell: (x) => (x.rules_cheapest ? 'Yes' : 'No') },
            ]}
          />
        </div>
      }
    >
      <div className="grid gap-4 md:grid-cols-3">
        {as.map((a) => (
          <table key={a} className="w-full table-fixed border-separate border-spacing-1 text-xs">
            <caption className="pb-1 text-left text-sm font-medium">a = {a}</caption>
            <thead>
              <tr className="text-muted-foreground">
                <th className="w-12 text-left font-normal">L \ q</th>
                {qs.map((q) => <th key={q} className="font-normal">q {q}</th>)}
              </tr>
            </thead>
            <tbody>
              {Ls.map((L) => (
                <tr key={L}>
                  <th scope="row" className="text-left font-normal text-muted-foreground">Rs {L}</th>
                  {qs.map((q) => {
                    const x = find(L, q, a)
                    if (!x) return <td key={q} />
                    return (
                      <td
                        key={q}
                        data-rules-cheapest={x.rules_cheapest}
                        className={cn(
                          'rounded-md p-1.5 text-center align-top',
                          x.rules_cheapest ? 'bg-primary/15 ring-1 ring-primary/40' : 'bg-muted/60',
                        )}
                      >
                        <p className="font-semibold tabular-nums">{x.cost.expert_system.toFixed(1)}</p>
                        <p className={cn('mt-0.5 leading-tight', x.rules_cheapest ? 'text-primary' : 'text-muted-foreground')}>
                          {x.rules_cheapest ? 'Rules cheapest' : shortName(data.policy_names[cheapestOther(x)])}
                        </p>
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Each cell: the expert system’s cost per order, and which policy is cheapest. Tinted = the rules are cheapest.
      </p>
    </ChartCard>
  )
}
