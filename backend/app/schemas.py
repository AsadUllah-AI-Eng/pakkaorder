"""Pydantic request and response models of the PakkaOrder API (they also drive /docs)."""

from typing import Literal

from pydantic import BaseModel, Field, model_validator

Action = Literal["DISPATCH", "CONFIRM_CALL", "ADVANCE_PAYMENT"]
Band = Literal["low", "medium", "high"]


# ---------- health / overview ----------
class Health(BaseModel):
    """Service status, installed library versions and the artifact files loaded at startup."""

    status: str
    versions: dict[str, str]
    versions_match_pins: bool
    artifacts: list[str]
    checks_passed: int = Field(description="CLAUDE.md section 5 numbers the artifacts reproduce")
    checks_total: int


class Overview(BaseModel):
    """Headline numbers of the study, all read from the exported artifacts."""

    data_funnel: dict[str, int] = Field(description="Raw rows -> final orders (counts)")
    failed_pct: dict[str, float] = Field(description="Failed share (%) overall and per split")
    split_orders: dict[str, int] = Field(description="Orders in train / fit / validation / test")
    chosen: dict[str, str] = Field(description="Setting chosen per model family on validation")
    cutoff: float
    risk_bands: dict[str, float] = Field(description="LR probability cut-offs for medium / high")
    test_metrics: dict[str, dict[str, float]] = Field(description="Test-set metrics per model")
    policies: list["Policy"]
    limitation: str


# ---------- scoring ----------
class ScoreRequest(BaseModel):
    """One cash-on-delivery order as known at checkout."""

    order_value: float = Field(gt=0, description="Order total in Rs")
    discount_pct: float = Field(0, ge=0, le=100, description="Discount as % of the order value")
    n_items: int = Field(1, ge=1, description="Item lines in the order")
    total_qty: int = Field(1, ge=1, description="Total quantity over all lines")
    n_categories: int = Field(1, ge=1, description="Distinct categories in the order")
    main_category: str = Field(description="Category of the most valuable line (see /api/rules)")
    tenure_months: int = Field(0, ge=0, description="Months since the customer registered")
    prior_orders: int = Field(0, ge=0, description="Customer's resolved orders on earlier days")
    prior_failed: int = Field(0, ge=0, description="How many of those earlier orders failed")
    month: int = Field(3, ge=1, le=12)
    dayofweek: int = Field(2, ge=0, le=6, description="0 = Monday ... 6 = Sunday")

    @model_validator(mode="after")
    def failed_not_above_orders(self) -> "ScoreRequest":
        """A customer cannot have more failed orders than orders."""
        if self.prior_failed > self.prior_orders:
            raise ValueError("prior_failed must be <= prior_orders")
        return self


class Contribution(BaseModel):
    """LR coefficient x transformed feature value (log-odds pushed up or down)."""

    feature: str
    label: str
    contribution: float


class TracePart(BaseModel):
    """One part of a rule's condition; value is None when the rule was not checked."""

    text: str
    value: bool | None


class TraceStep(BaseModel):
    """One rule as the expert system walked it (R1..R9, stops at the first match)."""

    rule: str
    condition: str
    action: Action
    parts: list[TracePart]
    status: Literal["fired", "not_matched", "not_checked"]


class ScoreResponse(BaseModel):
    """Model risk, the expert-system decision and, for comparison, the single cut-off decision."""

    p: float = Field(description="Logistic Regression failure probability")
    band: Band
    rule: str
    action: Action
    reason: str
    single_cutoff_0_5: Action = Field(description="Decision of the plain rule p >= 0.5")
    top_contributions: list[Contribution]
    trace: list[TraceStep] = Field(description="R1..R9 in order; the 'fired' step is `rule`")


class Case(BaseModel):
    """A hand-made order from the notebook with the result the notebook printed."""

    name: str
    inputs: ScoreRequest
    p: float
    band: Band
    rule: str
    action: Action
    single_cutoff_0_5: Action


class Cases(BaseModel):
    """Test cases A-D and the startup-in-action order."""

    cases: list[Case]
    startup: Case


# ---------- model analytics ----------
class ModelMetrics(BaseModel):
    """Test-set metrics of one model at cut-off 0.5."""

    model: str
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float
    pr_auc: float
    train_pr_auc: float
    flagged_pct: float


class ValidationScore(BaseModel):
    """Validation PR-AUC of one candidate setting."""

    family: str
    setting: str
    val_pr_auc: float


class Metrics(BaseModel):
    """Test metrics, LR confusion matrix and validation tuning results."""

    cutoff: float
    test_metrics: list[ModelMetrics]
    lr_confusion_matrix: dict[Literal["TN", "FP", "FN", "TP"], int]
    validation: list[ValidationScore]
    chosen: dict[str, str]


class Curve(BaseModel):
    """Precision-recall curve of one model on the 2018 test set (thinned points)."""

    model: str
    pr_auc: float
    recall: list[float]
    precision: list[float]


class Curves(BaseModel):
    """PR curves; `no_skill` is the test failed share (baseline precision)."""

    no_skill: float
    models: list[Curve]


class Coefficient(BaseModel):
    """One LR coefficient on a standardised / one-hot feature."""

    feature: str
    label: str
    coef: float


class Coefficients(BaseModel):
    """LR intercept and coefficients, sorted from most negative to most positive."""

    intercept: float
    coefficients: list[Coefficient]


class TreeNode(BaseModel):
    """One node of the top of the decision tree."""

    id: int
    depth: int
    samples: int
    value_success_failed: list[float]
    is_leaf: bool
    feature: str | None = None
    threshold: float | None = None
    threshold_original: float | None = None
    left: int | None = None
    right: int | None = None


class Tree(BaseModel):
    """First levels of the decision tree."""

    levels: int
    note: str
    nodes: list[TreeNode]


class Rule(BaseModel):
    """One expert-system rule and how it did on the 2018 test set."""

    rule: str
    condition: str
    reason: str
    action: Action
    orders: int
    failed_pct: float


class Rules(BaseModel):
    """The nine rules (first match fires), risk cut-offs and the categories the model knows."""

    medium: float
    high: float
    basis: str
    high_fail_categories: list[str]
    categories: list[str]
    rules: list[Rule]


class Policy(BaseModel):
    """Workload and catch rate of one policy on the 2018 test set (% of orders)."""

    key: str
    name: str
    acted_pct: float
    failed_caught_pct: float
    good_burdened_pct: float
    advance_payment_pct: float


class Policies(BaseModel):
    """The four policies compared in the notebook."""

    same_volume_cut: float
    policies: list[Policy]


class FairnessRow(BaseModel):
    """Expert-system outcome for one customer / order group."""

    attribute: str
    group: str
    orders: int
    failed_pct: float
    failed_caught_pct: float
    good_burdened_pct: float
    good_prepay_pct: float


class Fairness(BaseModel):
    """Failed caught vs good orders burdened per group."""

    rows: list[FairnessRow]


class GroupRate(BaseModel):
    """Orders and failed % of one group."""

    group: str
    orders: int
    failed_pct: float


class MonthRate(BaseModel):
    """Failed % in one calendar month."""

    month: str
    failed_pct: float


class Eda(BaseModel):
    """Exploratory failure-rate tables."""

    overall_failed_pct: float
    by_category: list[GroupRate]
    by_value_band: list[GroupRate]
    by_history: list[GroupRate]
    by_month: list[MonthRate]


# ---------- cost model (illustrative) ----------
class Scenario(BaseModel):
    """Cost per order (Rs, 1 decimal) of each policy under one set of assumed costs."""

    L: float
    q: float
    a: float
    cost: dict[str, float]
    rules_cheapest: bool


class Scenarios(BaseModel):
    """The 27 illustrative cost scenarios."""

    illustrative: Literal[True] = True
    label: str
    assumptions: dict[str, float | str]
    policy_names: dict[str, str]
    scenarios: list[Scenario]
    rules_cheapest_count: int
    base_case: Scenario


class SimulateRequest(BaseModel):
    """Assumed costs for the illustrative simulator."""

    L: float = Field(gt=0, le=100_000, description="Rs lost per failed shipment")
    q: float = Field(ge=0, le=1, description="Share of called failures prevented")
    a: float = Field(ge=0, le=1, description="Share of good customers lost to advance payment")


class PolicyCost(BaseModel):
    """Illustrative cost per order of one policy."""

    key: str
    name: str
    cost_per_order: float


class SimulateResponse(BaseModel):
    """Illustrative cost per order of each policy on the 2018 test orders."""

    illustrative: Literal[True] = True
    label: str
    L: float
    q: float
    a: float
    call_cost: float
    margin: float
    costs: list[PolicyCost]
    cheapest: str
