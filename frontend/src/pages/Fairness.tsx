/** Fairness: per group, the share of failed orders the rules catch vs the share of good orders they burden. */
import { Info } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useReducedMotion } from 'motion/react'
import { useFairness } from '@/api/hooks'
import type { FairnessRow } from '@/api/types'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { SectionCard } from '@/components/SectionCard'
import { ErrorState, LoadingSkeleton } from '@/components/States'
import { LEGEND, SERIES, TICK, TOOLTIP } from '@/lib/chart'
import { fmtInt, fmtPct } from '@/lib/format'

/** Readable titles for the attributes in fairness.json; unknown ones show as-is. */
const TITLE: Record<string, string> = {
  'customer group': 'Customer type', 'discount group': 'Discount', 'value group': 'Order value',
  main_category: 'Main category',
}
/** The value bands are exported out of order; show them low -> high. */
const VALUE_ORDER = ['<=Rs 1k', 'Rs 1k-5k', '>Rs 5k']

export function Fairness() {
  const { data, isPending, isError, refetch } = useFairness()
  if (isPending) return <LoadingSkeleton blocks={4} className="lg:grid-cols-2" />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  // Group the rows by attribute, keeping the export order of attributes.
  const groups = new Map<string, FairnessRow[]>()
  for (const r of data.rows) groups.set(r.attribute, [...(groups.get(r.attribute) ?? []), r])
  const value = groups.get('value group')
  if (value) value.sort((x, y) => VALUE_ORDER.indexOf(x.group) - VALUE_ORDER.indexOf(y.group))
  const small = [...groups].filter(([attr]) => attr !== 'main_category')
  const category = groups.get('main_category')

  return (
    <div className="grid gap-6">
      <Findings rows={data.rows} />
      <div className="grid gap-6 lg:grid-cols-3">
        {small.map(([attr, rows]) => <GroupChart key={attr} attribute={attr} rows={rows} />)}
      </div>
      {category && <GroupChart attribute="main_category" rows={category} tall />}
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          <span className="font-medium text-foreground">What the data cannot show:</span> the dataset holds no gender,
          city or income field, so these groups cannot be checked directly. Order value and product category may act
          as proxies for them.
        </span>
      </p>
    </div>
  )
}

/** Plain-English findings; the wording ("more"/"less") follows the numbers. */
function Findings({ rows }: { rows: FairnessRow[] }) {
  const g = (name: string) => rows.find((r) => r.group === name)
  const [disc, full, newC, ret, low, high] = ['Discounted', 'Full price', 'New', 'Returning', '<=Rs 1k', '>Rs 5k'].map(g)
  const more = (x: number, y: number) => (x > y ? 'more' : 'less')
  const items: string[] = []
  if (disc && full) {
    items.push(
      `Discounted orders fail ${more(disc.failed_pct, full.failed_pct)} often than full-price orders (${fmtPct(disc.failed_pct)} vs ${fmtPct(full.failed_pct)}) ` +
      `yet ${fmtPct(disc.good_burdened_pct)} of their good orders are burdened, vs ${fmtPct(full.good_burdened_pct)}.`,
    )
  }
  if (newC && ret) {
    items.push(
      `The rules catch ${more(newC.failed_caught_pct, ret.failed_caught_pct) === 'less' ? 'fewer' : 'more'} failures for new customers (${fmtPct(newC.failed_caught_pct)}) than for returning ones (${fmtPct(ret.failed_caught_pct)}); ` +
      `returning customers’ good orders are burdened ${more(ret.good_burdened_pct, newC.good_burdened_pct)} (${fmtPct(ret.good_burdened_pct)} vs ${fmtPct(newC.good_burdened_pct)}).`,
    )
  }
  if (low && high) {
    items.push(
      `For orders ${high.group} the rules catch ${fmtPct(high.failed_caught_pct)} of failures but burden ${fmtPct(high.good_burdened_pct)} of good orders ` +
      `(${fmtPct(high.good_prepay_pct)} are asked to prepay); for orders ${low.group} it is ${fmtPct(low.failed_caught_pct)} and ${fmtPct(low.good_burdened_pct)}.`,
    )
  }
  return (
    <SectionCard title="Findings" description="Who carries the burden of the rules on the 2018 test orders.">
      <ul className="list-disc space-y-1.5 pl-5 text-sm">
        {items.map((t) => <li key={t}>{t}</li>)}
      </ul>
    </SectionCard>
  )
}

function GroupChart({ attribute, rows, tall }: { attribute: string; rows: FairnessRow[]; tall?: boolean }) {
  const reduceMotion = useReducedMotion()
  const title = TITLE[attribute] ?? attribute
  const summary = rows
    .map((r) => `${r.group}: caught ${fmtPct(r.failed_caught_pct)}, burdened ${fmtPct(r.good_burdened_pct)}`)
    .join('; ')
  return (
    <ChartCard
      title={title}
      description="Failed orders caught vs good orders burdened (call or advance payment), %."
      table={
        <div className="overflow-x-auto">
          <DataTable<FairnessRow>
            rows={rows}
            rowKey={(r) => r.group}
            columns={[
              { header: 'Group', cell: (r) => r.group },
              { header: 'Orders', align: 'right', cell: (r) => fmtInt(r.orders) },
              { header: 'Failed', align: 'right', cell: (r) => fmtPct(r.failed_pct) },
              { header: 'Failed caught', align: 'right', cell: (r) => fmtPct(r.failed_caught_pct) },
              { header: 'Good burdened', align: 'right', cell: (r) => fmtPct(r.good_burdened_pct) },
              { header: 'Good asked to prepay', align: 'right', cell: (r) => fmtPct(r.good_prepay_pct) },
            ]}
          />
        </div>
      }
    >
      <div role="img" aria-label={`${title}. ${summary}`}>
        <ResponsiveContainer width="100%" height={tall ? rows.length * 40 + 50 : 240}>
          <BarChart
            data={rows} layout={tall ? 'vertical' : 'horizontal'} barGap={2}
            margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
          >
            <CartesianGrid stroke="var(--border)" vertical={!!tall} horizontal={!tall} />
            {tall ? (
              <>
                <XAxis type="number" domain={[0, 100]} unit="%" tick={TICK} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="group" width={130} interval={0} tickLine={false} axisLine={false} tick={TICK} />
              </>
            ) : (
              <>
                <XAxis dataKey="group" tick={TICK} tickLine={false} interval={0} />
                <YAxis domain={[0, 100]} unit="%" tick={TICK} tickLine={false} axisLine={false} width={44} />
              </>
            )}
            <Tooltip {...TOOLTIP} formatter={(v) => fmtPct(Number(v))} />
            <Legend {...LEGEND} />
            <Bar dataKey="failed_caught_pct" name="Failed caught" fill={SERIES[0]} radius={4} isAnimationActive={!reduceMotion} />
            <Bar dataKey="good_burdened_pct" name="Good burdened" fill={SERIES[1]} radius={4} isAnimationActive={!reduceMotion} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}
