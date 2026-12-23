/**
 * Order Check: score one COD order. POST /api/score gives the LR risk p, the rule that fired
 * (with the full R1..R9 trace), the action and the top-5 feature contributions.
 * Presets come from GET /api/cases, categories and risk cut-offs from GET /api/rules.
 */
import { useState, type FormEvent, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { Check, CircleAlert, CircleCheck, Info, Minus, X } from 'lucide-react'
import {
  Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { ApiError } from '@/api/client'
import { useCases, useRules, useScore } from '@/api/hooks'
import type { Case, Contribution, ScoreRequest, ScoreResponse, TraceStep } from '@/api/types'
import { ActionBadge } from '@/components/ActionBadge'
import { ChartCard } from '@/components/ChartCard'
import { DataTable } from '@/components/DataTable'
import { RiskGauge } from '@/components/RiskGauge'
import { SectionCard } from '@/components/SectionCard'
import { EmptyState, ErrorState, LoadingSkeleton } from '@/components/States'
import { Button } from '@/components/ui/button'
import { fmtInt, fmtScore } from '@/lib/format'
import { cn } from '@/lib/utils'

// ---------- form model ----------
type Key = keyof Required<ScoreRequest>
/** Form values are kept as the strings the inputs hold; converted only when scoring. */
type FormValues = Record<Key, string>
type Errors = Partial<Record<Key, string>>

interface NumberField {
  key: Exclude<Key, 'main_category' | 'month' | 'dayofweek'>
  label: string
  unit?: string
  min: number
  /** order_value must be > 0, the others >= min (same as backend/app/schemas.py). */
  exclusiveMin?: boolean
  max?: number
  integer: boolean
}

const NUMBER_FIELDS: NumberField[] = [
  { key: 'order_value', label: 'Order value', unit: 'Rs', min: 0, exclusiveMin: true, integer: false },
  { key: 'discount_pct', label: 'Discount', unit: '%', min: 0, max: 100, integer: false },
  { key: 'n_items', label: 'Items (order lines)', min: 1, integer: true },
  { key: 'total_qty', label: 'Total quantity', unit: 'pcs', min: 1, integer: true },
  { key: 'n_categories', label: 'Categories in the order', min: 1, integer: true },
  { key: 'tenure_months', label: 'Customer tenure', unit: 'months', min: 0, integer: true },
  { key: 'prior_orders', label: 'Earlier orders', min: 0, integer: true },
  { key: 'prior_failed', label: 'Earlier failed orders', min: 0, integer: true },
]
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December']
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The API's defaults (ScoreRequest), with value and category left for the user. */
const EMPTY: FormValues = {
  order_value: '', discount_pct: '0', n_items: '1', total_qty: '1', n_categories: '1',
  main_category: '', tenure_months: '0', prior_orders: '0', prior_failed: '0', month: '3',
  dayofweek: '2',
}

/** Same checks as the API (backend/app/schemas.py), so bad input never leaves the browser. */
function validate(f: FormValues, categories: string[]): Errors {
  const errors: Errors = {}
  for (const { key, min, exclusiveMin, max, integer } of NUMBER_FIELDS) {
    const raw = f[key].trim()
    const n = Number(raw)
    if (raw === '' || Number.isNaN(n)) errors[key] = 'Enter a number'
    else if (integer && !Number.isInteger(n)) errors[key] = 'Enter a whole number'
    else if (exclusiveMin ? n <= min : n < min) errors[key] = `Must be ${exclusiveMin ? 'more than' : 'at least'} ${min}`
    else if (max !== undefined && n > max) errors[key] = `Must be at most ${max}`
  }
  if (!errors.prior_failed && !errors.prior_orders && Number(f.prior_failed) > Number(f.prior_orders)) {
    errors.prior_failed = 'Cannot be more than earlier orders'
  }
  if (!categories.includes(f.main_category)) errors.main_category = 'Choose a category'
  return errors
}

const toRequest = (f: FormValues): Required<ScoreRequest> => ({
  ...(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Number(v)])) as Record<Key, number>),
  main_category: f.main_category,
})
const toForm = (inputs: Required<ScoreRequest>) =>
  Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, String(v)])) as FormValues

/** A preset result "matches the article" when p (±0.0005), band, rule and action are equal. */
const matchesCase = (r: ScoreResponse, c: Case) =>
  Math.abs(r.p - c.p) <= 0.0005 && r.band === c.band && r.rule === c.rule && r.action === c.action

const presetLabel = (c: Case, isStartup: boolean) => (isStartup ? 'Startup order' : `Case ${c.name[0]}`)
const rs = (n: number) => `Rs ${fmtInt(n)}`

interface Scored {
  id: number
  req: Required<ScoreRequest>
  res: ScoreResponse
  preset: Case | null
}

// ---------- page ----------
export function OrderCheck() {
  const rules = useRules()
  const cases = useCases()
  const score = useScore()
  const [form, setForm] = useState<FormValues>(EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [preset, setPreset] = useState<Case | null>(null)
  // Session history (newest first); lives only in this component, never saved.
  const [session, setSession] = useState<Scored[]>([])

  if (rules.isPending || cases.isPending) return <LoadingSkeleton blocks={3} className="lg:grid-cols-2" />
  if (rules.isError || cases.isError) {
    return <ErrorState onRetry={() => { void rules.refetch(); void cases.refetch() }} />
  }
  const presets = [...cases.data.cases, cases.data.startup]
  const { categories, medium, high } = rules.data
  const result = session[0]

  /** Validate, then score; a successful result goes to the top of the session table. */
  function run(values: FormValues, from: Case | null) {
    const errs = validate(values, categories)
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    const req = toRequest(values)
    score.mutate(req, {
      onSuccess: (res) => setSession((s) => [{ id: s.length + 1, req, res, preset: from }, ...s]),
    })
  }

  function applyPreset(c: Case) {
    const values = toForm(c.inputs)
    setForm(values)
    setPreset(c)
    run(values, c)
  }

  function change(key: Key, value: string) {
    setForm((f) => ({ ...f, [key]: value }))
    setPreset(null) // edited by hand: no longer the article's case
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    run(form, preset)
  }

  return (
    <div className="grid gap-6">
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <SectionCard
          className="lg:col-span-2"
          title="Order"
          description="What the seller knows at checkout. Customer history counts earlier days only."
        >
          <div className="mb-5 space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Fill from the research article</p>
            <div className="flex flex-wrap gap-2">
              {presets.map((c) => (
                <Button
                  key={c.name}
                  type="button"
                  variant={preset === c ? 'default' : 'outline'}
                  size="sm"
                  title={c.name}
                  aria-pressed={preset === c}
                  disabled={score.isPending}
                  onClick={() => applyPreset(c)}
                >
                  {presetLabel(c, c === cases.data.startup)}
                </Button>
              ))}
            </div>
          </div>
          <OrderForm
            form={form}
            errors={errors}
            categories={categories}
            pending={score.isPending}
            apiError={score.error}
            onChange={change}
            onSubmit={submit}
          />
        </SectionCard>

        <SectionCard className="lg:col-span-3" title="Result">
          <div aria-live="polite">
          {result ? (
            <ResultPanel scored={result} medium={medium} high={high} />
          ) : (
            <EmptyState
              title="No order checked yet"
              description="Pick an example above the form, or fill it in and press Check order."
            />
          )}
          </div>
        </SectionCard>
      </div>

      {result && (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <WhyThisRisk contributions={result.res.top_contributions} />
          <RulePath trace={result.res.trace} />
        </div>
      )}

      <SessionTable rows={session} />
    </div>
  )
}

// ---------- form ----------
const inputClass =
  'h-9 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm tabular-nums ' +
  'outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 ' +
  'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-input/30'

interface OrderFormProps {
  form: FormValues
  errors: Errors
  categories: string[]
  pending: boolean
  apiError: Error | null
  onChange: (key: Key, value: string) => void
  onSubmit: (e: FormEvent) => void
}

function OrderForm({ form, errors, categories, pending, apiError, onChange, onSubmit }: OrderFormProps) {
  const select = (key: Key, label: string, options: { value: string; label: string }[], className?: string) => (
    <Field id={key} label={label} error={errors[key]} className={className}>
      <select
        id={key}
        className={inputClass}
        value={form[key]}
        aria-invalid={!!errors[key]}
        aria-describedby={errors[key] ? `${key}-error` : undefined}
        onChange={(e) => onChange(key, e.target.value)}
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  )
  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-4">
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        {NUMBER_FIELDS.map(({ key, label, unit, min, max, integer }) => (
          <Field key={key} id={key} label={label} unit={unit} error={errors[key]}>
            <input
              id={key}
              type="number"
              inputMode={integer ? 'numeric' : 'decimal'}
              min={min}
              max={max}
              step={integer ? 1 : 'any'}
              className={cn(inputClass, unit && 'pr-16')}
              value={form[key]}
              aria-invalid={!!errors[key]}
              aria-describedby={errors[key] ? `${key}-error` : undefined}
              onChange={(e) => onChange(key, e.target.value)}
            />
          </Field>
        ))}
        {select('main_category', 'Main category', [
          { value: '', label: 'Choose a category' },
          ...categories.map((c) => ({ value: c, label: c })),
        ], 'sm:col-span-2')}
        {select('month', 'Month', MONTHS.map((m, i) => ({ value: String(i + 1), label: m })))}
        {select('dayofweek', 'Day of week', DAYS.map((d, i) => ({ value: String(i), label: d })))}
      </div>
      {apiError && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            {apiError instanceof ApiError && apiError.status === 422
              ? 'The API rejected this order: '
              : 'Could not score the order: '}
            {apiError.message}
          </span>
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending} className="justify-self-start">
        {pending ? 'Checking…' : 'Check order'}
      </Button>
    </form>
  )
}

function Field({ id, label, unit, error, className, children }: {
  id: string; label: string; unit?: string; error?: string; className?: string; children: ReactNode
}) {
  return (
    <div className={cn('grid content-start gap-1.5', className)}>
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      <div className="relative">
        {children}
        {unit && (
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted-foreground">
            {unit}
          </span>
        )}
      </div>
      {error && <p id={`${id}-error`} className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

// ---------- result ----------
const BAND_TEXT = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' } as const

function ResultPanel({ scored, medium, high }: { scored: Scored; medium: number; high: number }) {
  const { res, preset } = scored
  const differs = res.single_cutoff_0_5 !== res.action
  const fired = res.trace.find((t) => t.status === 'fired')
  return (
    <div className="grid gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">Failure risk (model estimate)</p>
          <p className="flex items-baseline gap-2">
            <span className="text-4xl font-semibold tracking-tight tabular-nums" data-testid="risk-p">{fmtScore(res.p)}</span>
            <span className="text-sm font-medium text-muted-foreground">{BAND_TEXT[res.band]}</span>
          </p>
          <RiskGauge value={res.p} medium={medium} high={high} />
        </div>
        <div className="space-y-3">
          <p className="text-xs font-medium text-muted-foreground">Recommended action</p>
          <ActionBadge action={res.action} className="px-4 py-1.5 text-base [&_svg]:size-5" />
          <p className="text-sm">
            <span className="mr-1.5 rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">{res.rule}</span>
            {res.reason}
          </p>
        </div>
      </div>

      <div className="rounded-lg bg-muted/50 p-3 text-sm">
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Single cut-off (p ≥ 0.5) would say:</span>
          <ActionBadge action={res.single_cutoff_0_5} />
        </p>
        {differs && (
          <p className="mt-2 text-muted-foreground" data-testid="cutoff-differs">
            The two differ: the cut-off looks only at p, while the rules also weigh order value,
            customer history and category ({res.rule}: {fired?.condition}).
          </p>
        )}
      </div>

      {preset && <PresetCheck res={res} preset={preset} />}

      <p className="flex items-start gap-2 border-t pt-4 text-xs text-muted-foreground">
        <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
        Risk is a model estimate from 2016–2018 Pakistani marketplace data; the action is a
        recommendation – the seller decides.
      </p>
    </div>
  )
}

/** Shows whether the API reproduced the result printed in the notebook for this preset. */
function PresetCheck({ res, preset }: { res: ScoreResponse; preset: Case }) {
  const ok = matchesCase(res, preset)
  return (
    <p className={cn('flex items-start gap-2 text-sm', ok ? 'text-dispatch' : 'text-destructive')}>
      {ok ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0" /> : <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />}
      {ok
        ? `Matches the research article: p = ${fmtScore(preset.p)}, rule ${preset.rule}`
        : `Differs from the research article (p = ${fmtScore(preset.p)}, rule ${preset.rule}, ${preset.action})`}
    </p>
  )
}

/** Top-5 log-odds contributions; positive raises the failure risk, negative lowers it. */
function WhyThisRisk({ contributions }: { contributions: Contribution[] }) {
  const reduceMotion = useReducedMotion()
  const signed = (c: number) => `${c > 0 ? '+' : ''}${c.toFixed(3)}`
  const effect = (c: number) => (c > 0 ? 'raises risk' : 'lowers risk')
  return (
    <ChartCard
      title="Why this risk?"
      description="The five inputs that moved the model's log-odds most for this order (coefficient × scaled value)."
      table={
        <DataTable<Contribution>
          caption="Top-5 feature contributions"
          rows={contributions}
          rowKey={(c) => c.feature}
          columns={[
            { header: 'Input', cell: (c) => c.label },
            { header: 'Effect', cell: (c) => effect(c.contribution) },
            { header: 'Log-odds', align: 'right', cell: (c) => signed(c.contribution) },
          ]}
        />
      }
    >
      <div className="mb-2 flex gap-4 text-xs text-muted-foreground" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-advance" />Raises risk</span>
        <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-dispatch" />Lowers risk</span>
      </div>
      <div
        role="img"
        aria-label={`Why this risk: ${contributions.map((c) => `${c.label} ${effect(c.contribution)} (${signed(c.contribution)})`).join(', ')}`}
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={contributions} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }} barSize={22}>
            <XAxis
              type="number"
              tickFormatter={(v) => Number(v).toFixed(2)}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="label"
              width={150}
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <ReferenceLine x={0} stroke="var(--border)" />
            <Tooltip
              cursor={{ fill: 'var(--muted)', opacity: 0.5 }}
              formatter={(v) => [signed(Number(v)), 'Log-odds']}
              contentStyle={{
                background: 'var(--popover)', border: '1px solid var(--border)',
                borderRadius: 8, color: 'var(--popover-foreground)', fontSize: 12,
              }}
              labelStyle={{ color: 'var(--popover-foreground)', fontWeight: 500 }}
              itemStyle={{ color: 'var(--popover-foreground)' }}
            />
            <Bar dataKey="contribution" radius={4} isAnimationActive={!reduceMotion}>
              {contributions.map((c) => (
                <Cell key={c.feature} fill={c.contribution > 0 ? 'var(--advance)' : 'var(--dispatch)'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  )
}

const STATUS = {
  fired: { text: 'Fired', className: 'border-primary bg-primary/8 ring-1 ring-primary' },
  not_matched: { text: 'Checked – no match', className: 'border-border' },
  not_checked: { text: 'Not checked', className: 'border-dashed border-border opacity-60' },
} as const

/** R1..R9 top to bottom: checked until the first match fires; the rest are not checked. */
function RulePath({ trace }: { trace: TraceStep[] }) {
  return (
    <SectionCard title="Rule path" description="Rules are checked from R1 down; the first rule whose conditions are all true fires.">
      <ol className="grid gap-2">
        {trace.map((t) => (
          <li
            key={t.rule}
            data-status={t.status}
            aria-current={t.status === 'fired' ? 'step' : undefined}
            className={cn('rounded-lg border p-3 text-sm', STATUS[t.status].className)}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold">{t.rule}</span>
                <span className="font-medium">{t.condition}</span>
              </span>
              <span className="flex items-center gap-2">
                {t.status === 'fired' && <ActionBadge action={t.action} />}
                <span className={cn('text-xs', t.status === 'fired' ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                  {STATUS[t.status].text}
                </span>
              </span>
            </div>
            <ul className="mt-2 grid gap-1">
              {t.parts.map((p) => (
                <li key={p.text} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <PartIcon value={p.value} />
                  {p.text}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </SectionCard>
  )
}

function PartIcon({ value }: { value: boolean | null }) {
  if (value === null) return <Minus aria-label="not evaluated" className="size-3.5 shrink-0" />
  return value
    ? <Check aria-label="true" className="size-3.5 shrink-0 text-dispatch" />
    : <X aria-label="false" className="size-3.5 shrink-0 text-advance" />
}

// ---------- session ----------
function SessionTable({ rows }: { rows: Scored[] }) {
  return (
    <SectionCard title="Orders checked on this page" description="Kept only while this page is open; nothing is saved.">
      <DataTable<Scored>
        caption="Orders checked in this session, newest first"
        rows={rows}
        rowKey={(r) => String(r.id)}
        columns={[
          { header: '#', align: 'right', cell: (r) => r.id },
          { header: 'Order value', align: 'right', cell: (r) => rs(r.req.order_value) },
          { header: 'Category', cell: (r) => r.req.main_category },
          { header: 'Earlier (failed)', align: 'right', cell: (r) => `${r.req.prior_orders} (${r.req.prior_failed})` },
          { header: 'p', align: 'right', cell: (r) => fmtScore(r.res.p) },
          { header: 'Rule', cell: (r) => r.res.rule },
          { header: 'Action', cell: (r) => <ActionBadge action={r.res.action} /> },
          { header: 'Cut-off 0.5', cell: (r) => <ActionBadge action={r.res.single_cutoff_0_5} /> },
        ]}
      />
    </SectionCard>
  )
}
