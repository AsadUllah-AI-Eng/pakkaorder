/** Overview: headline numbers of the study. Every number comes from GET /api/overview. */
import { Fragment } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight, Brain, CircleAlert, FlaskConical, Info, ListChecks, Package, ShoppingCart,
} from 'lucide-react'
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useOverview } from '@/api/hooks'
import type { Action, Overview as OverviewData } from '@/api/types'
import { ActionBadge } from '@/components/ActionBadge'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { KpiCard } from '@/components/KpiCard'
import { LR } from '@/components/ModelBadge'
import { RiskGauge } from '@/components/RiskGauge'
import { SectionCard } from '@/components/SectionCard'
import { ErrorState, LoadingSkeleton } from '@/components/States'
import { fmtInt, fmtPct, fmtScore } from '@/lib/format'

/** The no-skill baseline: always predicting "failed" gives PR-AUC = failed share. */
const BASELINE = "Dummy (always 'failed')"
const ACTIONS: Action[] = ['DISPATCH', 'CONFIRM_CALL', 'ADVANCE_PAYMENT']

/** data_funnel keys shown in the funnel, in order. */
const FUNNEL_STEPS = [
  { key: 'item_rows', label: 'Item rows' },
  { key: 'cod_item_rows', label: 'COD item rows' },
  { key: 'cod_orders', label: 'COD orders' },
  { key: 'final_orders', label: 'Final orders' },
] as const

type FunnelRow = { label: string; value: number }

export function Overview() {
  const { data, isPending, isError, refetch } = useOverview()
  if (isPending) return <LoadingSkeleton blocks={4} className="sm:grid-cols-2 lg:grid-cols-3" />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="grid gap-6"
    >
      <Kpis data={data} />
      <HowItWorks medium={data.risk_bands.medium} high={data.risk_bands.high} />
      <div className="grid gap-6 lg:grid-cols-5">
        <Funnel data={data} />
        <div className="grid gap-6 lg:col-span-2">
          <ModelResult data={data} />
          <ExpertSystemResult data={data} />
        </div>
      </div>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span><span className="font-medium text-foreground">Limitation:</span> {data.limitation}</span>
      </p>
    </motion.div>
  )
}

function Kpis({ data }: { data: OverviewData }) {
  return (
    <section aria-label="Headline numbers" className="grid gap-4 sm:grid-cols-3">
      <KpiCard
        label="COD orders studied"
        value={fmtInt(data.data_funnel.final_orders)}
        hint={`${fmtInt(data.data_funnel.customers)} customers`}
        icon={Package}
      />
      <KpiCard
        label="Orders that failed"
        value={fmtPct(data.failed_pct.all)}
        hint="Cancelled or refunded"
        icon={CircleAlert}
      />
      <KpiCard
        label="Test set (held out)"
        value={fmtInt(data.split_orders.test)}
        hint={`orders · ${fmtPct(data.failed_pct.test)} failed`}
        icon={FlaskConical}
      />
    </section>
  )
}

/** Order -> risk model -> expert system -> action. */
function HowItWorks({ medium, high }: { medium: number; high: number }) {
  const steps = [
    {
      icon: ShoppingCart, title: 'Order',
      body: <p>A cash-on-delivery order with what is known at checkout.</p>,
    },
    {
      icon: Brain, title: 'Risk model',
      body: (
        <>
          <p>{LR} gives the failure risk p.</p>
          <RiskGauge medium={medium} high={high} />
        </>
      ),
    },
    {
      icon: ListChecks, title: 'Expert system',
      body: <p>Rules are checked in order; the first rule that matches fires.</p>,
    },
    {
      icon: ArrowRight, title: 'Action',
      body: (
        <div className="flex flex-wrap gap-1.5">
          {ACTIONS.map((a) => <ActionBadge key={a} action={a} />)}
        </div>
      ),
    },
  ]
  return (
    <SectionCard title="How PakkaOrder works">
      <ol className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-stretch">
        {steps.map(({ icon: Icon, title, body }, i) => (
          <Fragment key={title}>
            {i > 0 && (
              <li aria-hidden className="flex items-center justify-center text-muted-foreground">
                <ArrowRight className="size-4 rotate-90 md:rotate-0" />
              </li>
            )}
            <li className="flex flex-col gap-2 rounded-lg bg-muted/50 p-3 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <span className="flex size-6 items-center justify-center rounded-md bg-primary/15 text-primary">
                  <Icon aria-hidden className="size-3.5" />
                </span>
                {i + 1}. {title}
              </span>
              <div className="space-y-3 text-muted-foreground">{body}</div>
            </li>
          </Fragment>
        ))}
      </ol>
    </SectionCard>
  )
}

function Funnel({ data }: { data: OverviewData }) {
  const reduceMotion = useReducedMotion()
  const rows: FunnelRow[] = FUNNEL_STEPS.map((s) => ({ label: s.label, value: data.data_funnel[s.key] }))
  return (
    <ChartCard
      className="lg:col-span-3"
      title="Data funnel"
      description="Cleaned item rows → cash-on-delivery rows → rows grouped into orders → orders with a final outcome and a known customer."
      table={
        <DataTable<FunnelRow>
          caption="Data funnel"
          rows={rows}
          rowKey={(r) => r.label}
          columns={[
            { header: 'Step', cell: (r) => r.label },
            { header: 'Count', align: 'right', cell: (r) => fmtInt(r.value) },
          ]}
        />
      }
    >
      <div
        role="img"
        aria-label={`Data funnel: ${rows.map((r) => `${r.label} ${fmtInt(r.value)}`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 72, top: 4, bottom: 4 }} barSize={26}>
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis
              type="category"
              dataKey="label"
              width={110}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              formatter={(v) => [fmtInt(Number(v)), 'Count']}
              contentStyle={{
                background: 'var(--popover)', border: '1px solid var(--border)',
                borderRadius: 8, color: 'var(--popover-foreground)', fontSize: 12,
              }}
              labelStyle={{ color: 'var(--popover-foreground)', fontWeight: 500 }}
              itemStyle={{ color: 'var(--popover-foreground)' }}
            />
            <Bar dataKey="value" fill="var(--chart-1)" radius={[0, 4, 4, 0]} isAnimationActive={!reduceMotion}>
              <LabelList
                dataKey="value"
                position="right"
                formatter={(v) => fmtInt(Number(v))}
                style={{ fill: 'var(--foreground)', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** One labelled horizontal bar on a 0-1 scale. */
function ScoreBar({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className={strong ? 'font-medium' : 'text-muted-foreground'}>{label}</span>
        <span className="font-semibold tabular-nums">{fmtScore(value)}</span>
      </div>
      <div className="h-2 rounded-full bg-muted" aria-hidden>
        <div
          className={strong ? 'h-full rounded-full bg-primary' : 'h-full rounded-full bg-muted-foreground/50'}
          style={{ width: `${value * 100}%` }}
        />
      </div>
    </div>
  )
}

function ModelResult({ data }: { data: OverviewData }) {
  return (
    <SectionCard
      title="Model result"
      description={`PR-AUC on the held-out test set (0–1, higher is better). ${LR}, ${data.chosen.LR}.`}
    >
      <div className="space-y-4">
        <ScoreBar label={LR} value={data.test_metrics[LR]['PR-AUC']} strong />
        <ScoreBar label="No-skill baseline (always “failed”)" value={data.test_metrics[BASELINE]['PR-AUC']} />
      </div>
    </SectionCard>
  )
}

function ExpertSystemResult({ data }: { data: OverviewData }) {
  const es = data.policies.find((p) => p.key === 'expert_system')
  if (!es) return null
  return (
    <SectionCard title="Expert system on the test set" description={es.name}>
      <dl className="grid grid-cols-3 gap-3">
        <Stat label="Orders acted on" value={fmtPct(es.acted_pct)} />
        <Stat label="Failed orders caught" value={fmtPct(es.failed_caught_pct)} />
        <Stat label="Advance payment" value={fmtPct(es.advance_payment_pct)} />
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">
        Acting means <ActionBadge action="CONFIRM_CALL" className="mx-0.5 align-middle" /> or{' '}
        <ActionBadge action="ADVANCE_PAYMENT" className="mx-0.5 align-middle" />. The cost: {fmtPct(es.good_burdened_pct)} of
        good orders are also checked.
      </p>
    </SectionCard>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse justify-end gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight tabular-nums">{value}</dd>
    </div>
  )
}
