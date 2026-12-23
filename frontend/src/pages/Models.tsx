/**
 * Models: test metrics, PR curves, LR confusion matrix, validation tuning, why accuracy misleads,
 * LR coefficients and the top of the decision tree. Every number comes from the API.
 */
import { Check, Lightbulb } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts'
import { useReducedMotion } from 'motion/react'
import { useCoefficients, useCurves, useMetrics, useTree } from '@/api/hooks'
import type { Coefficient, Curves, Metrics, ModelMetrics, Tree, TreeNode, ValidationScore } from '@/api/types'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { SectionCard } from '@/components/SectionCard'
import { ErrorState, LoadingSkeleton } from '@/components/States'
import { LEGEND, SERIES, TICK, TOOLTIP } from '@/lib/chart'
import { fmtInt, fmtPct, fmtScore } from '@/lib/format'
import { cn } from '@/lib/utils'

/** The always-"failed" dummy: the no-skill baseline. */
const ALWAYS_FAILED = "Dummy (always 'failed')"
/** Validation `family` codes -> model names used in the test table. */
const FAMILY: Record<string, string> = { LR: 'Logistic Regression', DT: 'Decision Tree', kNN: 'k-NN' }

export function Models() {
  const metrics = useMetrics()
  const curves = useCurves()
  const coefs = useCoefficients()
  const tree = useTree()
  const all = [metrics, curves, coefs, tree]
  if (all.some((q) => q.isError)) return <ErrorState onRetry={() => all.forEach((q) => void q.refetch())} />
  if (!metrics.data || !curves.data || !coefs.data || !tree.data) return <LoadingSkeleton blocks={4} />

  const m = metrics.data
  // The winner is the model with the highest test PR-AUC (Logistic Regression in the notebook).
  const best = m.test_metrics.reduce((a, b) => (b.pr_auc > a.pr_auc ? b : a))
  const labels = Object.fromEntries(coefs.data.coefficients.map((c) => [c.feature, c.label]))
  return (
    <div className="grid gap-6">
      <MetricsTable data={m} best={best.model} />
      <AccuracyCallout rows={m.test_metrics} best={best} />
      <div className="grid gap-6 lg:grid-cols-5">
        <PrCurves data={curves.data} />
        <ConfusionMatrix cm={m.lr_confusion_matrix} cutoff={m.cutoff} model={best.model} />
      </div>
      {/* auto column: the tuning table always gets its full width, the chart takes the rest */}
      <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)]">
        <Validation rows={m.validation} chosen={m.chosen} />
        <Coefficients rows={coefs.data.coefficients} intercept={coefs.data.intercept} />
      </div>
      <TreeTop data={tree.data} labels={labels} />
    </div>
  )
}

function MetricsTable({ data, best }: { data: Metrics; best: string }) {
  const score = (k: keyof typeof HEADERS) => ({
    header: HEADERS[k], align: 'right' as const, cell: (r: ModelMetrics) => fmtScore(r[k]),
  })
  return (
    <SectionCard
      title="Test-set metrics (2018 orders)"
      description={`All five models at cut-off ${data.cutoff}. Models are ranked by PR-AUC, which suits an imbalanced “failed” class.`}
    >
      <div className="overflow-x-auto">
        <DataTable<ModelMetrics>
          caption="Test-set metrics. Flagged % = share of orders the model calls “failed”."
          rows={data.test_metrics}
          rowKey={(r) => r.model}
          rowClassName={(r) => (r.model === best ? 'bg-primary/8 font-medium hover:bg-primary/12' : undefined)}
          columns={[
            {
              header: 'Model',
              cell: (r) => (
                <span className="flex items-center gap-2 whitespace-nowrap">
                  {r.model}
                  {r.model === best && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">Best PR-AUC</span>
                  )}
                </span>
              ),
            },
            score('accuracy'), score('precision'), score('recall'), score('f1'), score('roc_auc'),
            score('pr_auc'), score('train_pr_auc'),
            { header: 'Flagged %', align: 'right', cell: (r) => fmtPct(r.flagged_pct) },
          ]}
        />
      </div>
    </SectionCard>
  )
}

const HEADERS = {
  accuracy: 'Accuracy', precision: 'Precision', recall: 'Recall', f1: 'F1', roc_auc: 'ROC-AUC',
  pr_auc: 'PR-AUC', train_pr_auc: 'Train PR-AUC',
} satisfies Partial<Record<keyof ModelMetrics, string>>

/** Highest accuracy is not the best model: built from the test metrics. */
function AccuracyCallout({ rows, best }: { rows: ModelMetrics[]; best: ModelMetrics }) {
  const topAcc = rows.reduce((a, b) => (b.accuracy > a.accuracy ? b : a))
  const dummy = rows.find((r) => r.model === ALWAYS_FAILED)
  return (
    <aside
      aria-label="Why accuracy misleads here"
      className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm"
    >
      <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
      <div className="space-y-1.5">
        <p className="font-semibold">Why accuracy misleads here</p>
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">{topAcc.model}</span> has the highest accuracy (
          {fmtScore(topAcc.accuracy)}) but catches only{' '}
          <span className="font-medium text-foreground">{fmtPct(topAcc.recall * 100)}</span> of failed orders
          (it flags just {fmtPct(topAcc.flagged_pct)} of orders).
          {dummy && (
            <>
              {' '}A dummy that calls every order “failed” reaches F1{' '}
              <span className="font-medium text-foreground">{fmtScore(dummy.f1)}</span> with no skill at all.
            </>
          )}{' '}
          So models are compared on PR-AUC: {best.model} {fmtScore(best.pr_auc)}
          {dummy && <> vs {fmtScore(dummy.pr_auc)} for no skill</>}.
        </p>
      </div>
    </aside>
  )
}

function PrCurves({ data }: { data: Curves }) {
  const reduceMotion = useReducedMotion()
  const series = data.models.map((c) => ({
    name: `${c.model} (PR-AUC ${fmtScore(c.pr_auc)})`,
    model: c.model,
    points: c.recall.map((r, i) => ({ recall: r, precision: c.precision[i] })),
  }))
  const summary = data.models.map((c) => `${c.model} PR-AUC ${fmtScore(c.pr_auc)}`).join(', ')
  return (
    <ChartCard
      className="lg:col-span-3"
      title="Precision–recall curves (test set)"
      description="Each point is one cut-off: how many failed orders are caught (recall) vs how many flagged orders really fail (precision)."
      table={
        <DataTable
          caption={`No-skill baseline precision = ${fmtScore(data.no_skill)} (the test failed share).`}
          rows={data.models}
          rowKey={(c) => c.model}
          columns={[
            { header: 'Model', cell: (c) => c.model },
            { header: 'PR-AUC', align: 'right', cell: (c) => fmtScore(c.pr_auc) },
            { header: 'Curve points', align: 'right', cell: (c) => fmtInt(c.recall.length) },
          ]}
        />
      }
    >
      <div role="img" aria-label={`Precision-recall curves: ${summary}; no-skill baseline ${fmtScore(data.no_skill)}`}>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart margin={{ left: 0, right: 16, top: 8, bottom: 16 }}>
            <CartesianGrid stroke="var(--border)" vertical={false} />
            <XAxis
              type="number" dataKey="recall" domain={[0, 1]} tick={TICK} tickLine={false}
              label={{ value: 'Recall', position: 'insideBottom', offset: -8, fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <YAxis
              type="number" domain={[0, 1]} tick={TICK} tickLine={false} axisLine={false} width={44}
              label={{ value: 'Precision', angle: -90, position: 'insideLeft', fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <Tooltip
              {...TOOLTIP}
              cursor={{ stroke: 'var(--border)' }}
              labelFormatter={(r) => `Recall ${fmtScore(Number(r))}`}
              formatter={(v) => fmtScore(Number(v))}
            />
            <Legend {...LEGEND} wrapperStyle={{ ...LEGEND.wrapperStyle, paddingTop: 16 }} />
            <ReferenceLine
              y={data.no_skill} stroke="var(--muted-foreground)" strokeDasharray="4 4"
              label={{ value: `No skill ${fmtScore(data.no_skill)}`, position: 'insideBottomLeft', fill: 'var(--muted-foreground)', fontSize: 11 }}
            />
            {series.map((s, i) => (
              <Line
                key={s.model} data={s.points} dataKey="precision" name={s.name} type="monotone"
                stroke={SERIES[i]} strokeWidth={i === 0 ? 2.5 : 2} dot={false}
                isAnimationActive={!reduceMotion}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

/** 2 x 2 grid: rows = actual outcome, columns = prediction; each cell shows count and row %. */
function ConfusionMatrix({ cm, cutoff, model }: { cm: Metrics['lr_confusion_matrix']; cutoff: number; model: string }) {
  const rows = [
    { actual: 'Actually successful', cells: [['TN', 'Correctly dispatched'], ['FP', 'Good order flagged']] },
    { actual: 'Actually failed', cells: [['FN', 'Failure missed'], ['TP', 'Failure caught']] },
  ] as const
  return (
    <SectionCard
      className="lg:col-span-2"
      title={`${model}: confusion matrix`}
      description={`2018 test orders at cut-off ${cutoff}. Row % = share of that actual outcome.`}
    >
      <table className="w-full table-fixed border-separate border-spacing-1.5 text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="w-[30%]" />
            <th className="font-medium">Predicted success</th>
            <th className="font-medium">Predicted failed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ actual, cells }) => {
            const total = cells.reduce((s, [k]) => s + cm[k], 0)
            return (
              <tr key={actual}>
                <th scope="row" className="pr-1 text-left text-xs font-medium text-muted-foreground">{actual}</th>
                {cells.map(([k, meaning]) => {
                  const share = (100 * cm[k]) / total
                  return (
                    <td
                      key={k}
                      className="rounded-lg p-3 text-center"
                      // Shade by row share so the eye finds the big cells; text stays in text colours.
                      style={{ background: `color-mix(in oklab, var(--primary) ${Math.round(share * 0.35)}%, var(--muted))` }}
                    >
                      <p className="text-lg font-semibold tabular-nums">{fmtInt(cm[k])}</p>
                      <p className="text-xs tabular-nums">{k} · {fmtPct(share)}</p>
                      <p className="mt-0.5 text-[11px]">{meaning}</p>
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </SectionCard>
  )
}

function Validation({ rows, chosen }: { rows: ValidationScore[]; chosen: Record<string, string> }) {
  const isChosen = (r: ValidationScore) => chosen[r.family] === r.setting
  return (
    <SectionCard
      className="lg:w-min"
      title="Validation tuning"
      description="Fit on Jul 2016–Jun 2017, scored on Jul–Dec 2017. The chosen setting of each model is marked."
    >
      <DataTable<ValidationScore>
        rows={rows}
        rowKey={(r) => r.family + r.setting}
        rowClassName={(r) => (isChosen(r) ? 'bg-primary/8 font-medium hover:bg-primary/12' : undefined)}
        columns={[
          { header: 'Model', cell: (r) => FAMILY[r.family] ?? r.family },
          { header: 'Setting', cell: (r) => r.setting },
          { header: 'Val. PR-AUC', align: 'right', cell: (r) => r.val_pr_auc.toFixed(4) },
          {
            header: 'Chosen',
            cell: (r) => isChosen(r) && (
              <span className="inline-flex items-center gap-1 text-primary"><Check aria-hidden className="size-3.5" />Chosen</span>
            ),
          },
        ]}
      />
    </SectionCard>
  )
}

function Coefficients({ rows, intercept }: { rows: Coefficient[]; intercept: number }) {
  const reduceMotion = useReducedMotion()
  const data = [...rows].sort((a, b) => b.coef - a.coef) // biggest risk-raisers on top
  const top = data[0]
  const bottom = data[data.length - 1]
  return (
    <ChartCard
      title="What moves the risk (LR coefficients)"
      description="Log-odds change per 1 standard deviation (numbers) or for being in a category. Red raises the failure risk, blue lowers it."
      table={
        <DataTable<Coefficient>
          caption={`Intercept ${fmtScore(intercept)}.`}
          rows={data}
          rowKey={(c) => c.feature}
          columns={[
            { header: 'Feature', cell: (c) => c.label },
            { header: 'Coefficient', align: 'right', cell: (c) => fmtScore(c.coef) },
            { header: 'Effect', cell: (c) => (c.coef > 0 ? 'Raises risk' : 'Lowers risk') },
          ]}
        />
      }
    >
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-risk-up" />Raises risk</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-risk-down" />Lowers risk</span>
      </div>
      <div
        role="img"
        aria-label={`LR coefficients: strongest raise ${top.label} ${fmtScore(top.coef)}, strongest lower ${bottom.label} ${fmtScore(bottom.coef)}`}
      >
        <ResponsiveContainer width="100%" height={data.length * 22 + 30}>
          <BarChart data={data} layout="vertical" margin={{ left: 0, right: 16, top: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid stroke="var(--border)" horizontal={false} />
            <XAxis type="number" tick={TICK} tickLine={false} axisLine={false} />
            <YAxis
              type="category" dataKey="label" width={200} interval={0} tickLine={false} axisLine={false}
              tick={{ ...TICK, fontSize: 11 }}
            />
            <Tooltip {...TOOLTIP} formatter={(v) => [fmtScore(Number(v)), 'Coefficient']} />
            <ReferenceLine x={0} stroke="var(--muted-foreground)" />
            <Bar dataKey="coef" radius={3} isAnimationActive={!reduceMotion}>
              {data.map((c) => <Cell key={c.feature} fill={c.coef > 0 ? 'var(--risk-up)' : 'var(--risk-down)'} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

// ---------- decision tree (first levels) ----------
const CAT = 'main_category_'
/** Readable split threshold, in original units. log_value is log(1 + Rs), so it is turned back into rupees. */
function threshold(n: TreeNode): string {
  const t = n.threshold_original ?? n.threshold ?? 0
  if (n.feature === 'log_value') return `Rs ${fmtInt(Math.round(Math.expm1(t)))}`
  return String(Number(t.toFixed(2)))
}

/** The condition on the branch to the left (<= threshold) or right (> threshold) child. */
function branch(n: TreeNode, side: 'left' | 'right', labels: Record<string, string>): string {
  const f = n.feature ?? ''
  if (f.startsWith(CAT)) return `Category ${side === 'left' ? 'is not' : 'is'} ${f.slice(CAT.length)}`
  return `${labels[f] ?? f} ${side === 'left' ? '≤' : '>'} ${threshold(n)}`
}

/** The node's split as a yes/no question; "yes" goes to the right child. */
function question(n: TreeNode, labels: Record<string, string>): string {
  const f = n.feature ?? ''
  if (f.startsWith(CAT)) return `Category is ${f.slice(CAT.length)}?`
  return `${labels[f] ?? f} > ${threshold(n)}?`
}

/** Weighted failed share (%) of a node: the tree uses balanced class weights, so the root is 50 %. */
const failedShare = (n: TreeNode) => 100 * n.value_success_failed[1]

function TreeTop({ data, labels }: { data: Tree; labels: Record<string, string> }) {
  const byId = new Map(data.nodes.map((n) => [n.id, n]))
  const root = data.nodes.find((n) => n.depth === 0)
  if (!root) return null
  const kids = (n: TreeNode) =>
    (['left', 'right'] as const).flatMap((side) => {
      const id = n[side]
      const child = id == null ? undefined : byId.get(id)
      return child ? [{ node: child, edge: branch(n, side, labels) }] : []
    })
  const level1 = kids(root)
  const level2 = level1.flatMap((k) => kids(k.node))
  const [left, right] = level1
  return (
    <SectionCard
      title="Decision Tree: the first three levels"
      description={`Each box: training orders that reach it and their failed share (weighted by class, so the root is 50 %). Numeric thresholds are shown in original units.`}
    >
      {left && right && (
        <p className="mb-4 text-sm">
          <span className="font-medium">Reading:</span> the first question is “{question(root, labels)}” — orders
          where the answer is yes lean to failure ({fmtPct(failedShare(right.node))} failed share vs{' '}
          {fmtPct(failedShare(left.node))} for no).
        </p>
      )}
      {/* 2 columns on phones, a 1-2-4 tree from md up */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-4">
        <TreeBox node={root} labels={labels} className="col-span-2 md:col-start-2" />
        {level1.map((k) => <TreeBox key={k.node.id} {...k} labels={labels} className="md:col-span-2 md:mx-auto md:w-1/2 md:min-w-52" />)}
        {level2.map((k) => <TreeBox key={k.node.id} {...k} labels={labels} />)}
      </div>
    </SectionCard>
  )
}

function TreeBox({ node, edge, labels, className }: { node: TreeNode; edge?: string; labels: Record<string, string>; className?: string }) {
  const share = failedShare(node)
  const nextSplit = !node.is_leaf && node.feature ? question(node, labels) : null
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <p className="text-center text-xs font-medium text-primary">{edge ?? 'All training orders'}</p>
      <div className="rounded-lg border bg-muted/40 p-2.5 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-muted-foreground">Orders</span>
          <span className="font-medium tabular-nums">{fmtInt(node.samples)}</span>
        </div>
        <div className="mt-1 flex justify-between gap-2">
          <span className="text-muted-foreground">Failed share</span>
          <span className="font-medium tabular-nums">{fmtPct(share)}</span>
        </div>
        <div className="mt-1.5 h-1.5 rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-risk-up" style={{ width: `${share}%` }} />
        </div>
        {nextSplit && <p className="mt-2 border-t pt-1.5 text-muted-foreground">Next question: {nextSplit}</p>}
      </div>
    </div>
  )
}
