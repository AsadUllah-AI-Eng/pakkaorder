/**
 * Response and request types of the PakkaOrder API.
 * They mirror backend/app/schemas.py field by field: change both together.
 */

export type Action = 'DISPATCH' | 'CONFIRM_CALL' | 'ADVANCE_PAYMENT'
export type Band = 'low' | 'medium' | 'high'

// ---------- health / overview ----------
export interface Health {
  status: string
  versions: Record<string, string>
  versions_match_pins: boolean
  artifacts: string[]
  /** CLAUDE.md section 5 numbers the loaded artifacts reproduce (checked at API startup). */
  checks_passed: number
  checks_total: number
}

export interface Overview {
  /** Raw rows -> final orders (counts), e.g. item_rows, cod_orders, final_orders. */
  data_funnel: Record<string, number>
  /** Failed share (%) overall ("all") and per split (train, fit, validation, test). */
  failed_pct: Record<string, number>
  split_orders: Record<string, number>
  chosen: Record<string, string>
  cutoff: number
  risk_bands: Record<string, number>
  /** Model name -> metric name ("PR-AUC", "Accuracy", ...) -> value. */
  test_metrics: Record<string, Record<string, number>>
  policies: Policy[]
  limitation: string
}

// ---------- scoring ----------
export interface ScoreRequest {
  order_value: number
  discount_pct?: number
  n_items?: number
  total_qty?: number
  n_categories?: number
  main_category: string
  tenure_months?: number
  prior_orders?: number
  prior_failed?: number
  month?: number
  /** 0 = Monday ... 6 = Sunday */
  dayofweek?: number
}

export interface Contribution {
  feature: string
  label: string
  contribution: number
}

/** One part of a rule's condition; value is null when the rule was not checked. */
export interface TracePart {
  text: string
  value: boolean | null
}

/** One rule as the expert system walked it (R1..R9, stops at the first match). */
export interface TraceStep {
  rule: string
  condition: string
  action: Action
  parts: TracePart[]
  status: 'fired' | 'not_matched' | 'not_checked'
}

export interface ScoreResponse {
  p: number
  band: Band
  rule: string
  action: Action
  reason: string
  single_cutoff_0_5: Action
  top_contributions: Contribution[]
  /** R1..R9 in order; the "fired" step is `rule`. */
  trace: TraceStep[]
}

export interface Case {
  name: string
  inputs: Required<ScoreRequest>
  p: number
  band: Band
  rule: string
  action: Action
  single_cutoff_0_5: Action
}

export interface Cases {
  cases: Case[]
  startup: Case
}

// ---------- model analytics ----------
export interface ModelMetrics {
  model: string
  accuracy: number
  precision: number
  recall: number
  f1: number
  roc_auc: number
  pr_auc: number
  train_pr_auc: number
  flagged_pct: number
}

export interface ValidationScore {
  family: string
  setting: string
  val_pr_auc: number
}

export interface Metrics {
  cutoff: number
  test_metrics: ModelMetrics[]
  lr_confusion_matrix: Record<'TN' | 'FP' | 'FN' | 'TP', number>
  validation: ValidationScore[]
  chosen: Record<string, string>
}

export interface Curve {
  model: string
  pr_auc: number
  recall: number[]
  precision: number[]
}

export interface Curves {
  no_skill: number
  models: Curve[]
}

export interface Coefficient {
  feature: string
  label: string
  coef: number
}

export interface Coefficients {
  intercept: number
  coefficients: Coefficient[]
}

export interface TreeNode {
  id: number
  depth: number
  samples: number
  value_success_failed: number[]
  is_leaf: boolean
  feature?: string | null
  threshold?: number | null
  threshold_original?: number | null
  left?: number | null
  right?: number | null
}

export interface Tree {
  levels: number
  note: string
  nodes: TreeNode[]
}

export interface Rule {
  rule: string
  condition: string
  reason: string
  action: Action
  orders: number
  failed_pct: number
}

export interface Rules {
  medium: number
  high: number
  basis: string
  high_fail_categories: string[]
  categories: string[]
  rules: Rule[]
}

export interface Policy {
  key: string
  name: string
  acted_pct: number
  failed_caught_pct: number
  good_burdened_pct: number
  advance_payment_pct: number
}

export interface Policies {
  same_volume_cut: number
  policies: Policy[]
}

export interface FairnessRow {
  attribute: string
  group: string
  orders: number
  failed_pct: number
  failed_caught_pct: number
  good_burdened_pct: number
  good_prepay_pct: number
}

export interface Fairness {
  rows: FairnessRow[]
}

export interface GroupRate {
  group: string
  orders: number
  failed_pct: number
}

export interface MonthRate {
  month: string
  failed_pct: number
}

export interface Eda {
  overall_failed_pct: number
  by_category: GroupRate[]
  by_value_band: GroupRate[]
  by_history: GroupRate[]
  by_month: MonthRate[]
}

// ---------- cost model (illustrative) ----------
export interface Scenario {
  L: number
  q: number
  a: number
  cost: Record<string, number>
  rules_cheapest: boolean
}

export interface Scenarios {
  illustrative: true
  label: string
  assumptions: Record<string, number | string>
  policy_names: Record<string, string>
  scenarios: Scenario[]
  rules_cheapest_count: number
  base_case: Scenario
}

export interface SimulateRequest {
  /** Rs lost per failed shipment */
  L: number
  /** Share of called failures prevented (0-1) */
  q: number
  /** Share of good customers lost to advance payment (0-1) */
  a: number
}

export interface PolicyCost {
  key: string
  name: string
  cost_per_order: number
}

export interface SimulateResponse {
  illustrative: true
  label: string
  L: number
  q: number
  a: number
  call_cost: number
  margin: number
  costs: PolicyCost[]
  cheapest: string
}
