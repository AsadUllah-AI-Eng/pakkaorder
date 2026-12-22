"""Data engine: notebook Section 2 (load, clean, COD orders, target, features, EDA tables).

Every step is copied from the final notebook; only the CSV comes from data/ instead of kagglehub.
"""

from pathlib import Path

import numpy as np
import pandas as pd

from ml.config import DATA_CSV

COD_METHODS = ["cod", "cashatdoorstep"]
STATUS_TO_OUTCOME = {"complete": "success", "received": "success",
                     "canceled": "failed", "order_refunded": "failed", "refund": "failed"}
NUM = ["log_value", "discount_pct", "n_items", "total_qty", "n_categories", "tenure_months",
       "prior_orders", "prior_failed", "prior_fail_rate", "new_customer", "month", "dayofweek"]
CAT = ["main_category"]
FEATURES = NUM + CAT


def load_raw(path: Path = DATA_CSV) -> pd.DataFrame:
    """Read the Kaggle CSV exactly as the notebook does (2.1)."""
    return pd.read_csv(path, low_memory=False)


def clean_items(raw: pd.DataFrame) -> pd.DataFrame:
    """Drop blank rows and empty 'Unnamed' columns, strip names, turn '\\N' into NaN (2.2, 2.4)."""
    df = raw.dropna(how="all")
    df = df.loc[:, ~df.columns.str.startswith("Unnamed")].copy()
    df.columns = df.columns.str.strip()
    return df.replace("\\N", np.nan)


def cod_items(df: pd.DataFrame) -> pd.DataFrame:
    """Keep cash-on-delivery item rows and add outcome, filled category and line value (2.5-2.6)."""
    df = df.copy()
    df["is_cod"] = df["payment_method"].isin(COD_METHODS)
    cod = df[df.is_cod].copy()
    cod["created_at"] = pd.to_datetime(cod["created_at"], format="%m/%d/%Y")
    cod["outcome"] = cod["status"].map(STATUS_TO_OUTCOME).fillna("other")
    cod["category_name_1"] = cod["category_name_1"].fillna("Unknown")
    cod["line_value"] = cod["price"] * cod["qty_ordered"]
    return cod


def build_orders(cod: pd.DataFrame) -> pd.DataFrame:
    """Group item rows into one row per order; grand_total is the order total, taken once (2.8)."""
    outcome_per_order = cod.groupby("increment_id")["outcome"].agg(
        lambda s: s.iloc[0] if s.nunique() == 1 else "mixed")
    main_category = (cod.sort_values("line_value", ascending=False)
                        .drop_duplicates("increment_id").set_index("increment_id")["category_name_1"])
    orders = cod.groupby("increment_id").agg(
        order_date=("created_at", "first"), customer_id=("Customer ID", "first"),
        customer_since=("Customer Since", "first"), order_value=("grand_total", "first"),
        gross_value=("line_value", "sum"), discount=("discount_amount", "sum"),
        n_items=("sku", "size"), total_qty=("qty_ordered", "sum"),
        n_categories=("category_name_1", "nunique"))
    orders["main_category"] = main_category
    orders["outcome"] = outcome_per_order
    return orders


def final_orders(orders: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    """Drop unresolved, missing-customer and zero-value orders; add the target (2.9).

    Returns the cleaned orders and the number of resolved orders (before the second filter).
    """
    orders = orders[orders["outcome"].isin(["success", "failed"])]
    n_resolved = len(orders)
    orders = orders[orders["customer_id"].notna() & (orders["order_value"] > 0)].copy()
    orders["failed"] = (orders["outcome"] == "failed").astype(int)
    orders["customer_id"] = orders["customer_id"].astype(int)
    return orders, n_resolved


def add_customer_history(data: pd.DataFrame) -> pd.DataFrame:
    """Count each customer's orders and failures on EARLIER days only (no leakage)."""
    day = (data.groupby(["customer_id", "order_date"])
               .agg(n=("failed", "size"), f=("failed", "sum")).reset_index()
               .sort_values(["customer_id", "order_date"]))
    day["prior_orders"] = day.groupby("customer_id")["n"].cumsum() - day["n"]
    day["prior_failed"] = day.groupby("customer_id")["f"].cumsum() - day["f"]
    return data.reset_index().merge(
        day[["customer_id", "order_date", "prior_orders", "prior_failed"]],
        on=["customer_id", "order_date"], how="left")


def add_features(orders: pd.DataFrame) -> pd.DataFrame:
    """Build the 13 checkout-time model features (2.10)."""
    since = pd.to_datetime(orders["customer_since"].astype(str) + "-1", format="%Y-%m-%d")
    orders["tenure_months"] = ((orders.order_date.dt.year - since.dt.year) * 12 +
                               (orders.order_date.dt.month - since.dt.month)).clip(lower=0)
    orders = add_customer_history(orders)
    orders["prior_fail_rate"] = np.where(
        orders.prior_orders > 0, orders.prior_failed / orders.prior_orders.clip(lower=1), 0.0)
    orders["new_customer"] = (orders.prior_orders == 0).astype(int)
    orders["discount_pct"] = np.where(
        orders.gross_value > 0, 100 * orders.discount / orders.gross_value, 0).clip(0, 100)
    orders["log_value"] = np.log1p(orders.order_value)
    orders["month"] = orders.order_date.dt.month
    orders["dayofweek"] = orders.order_date.dt.dayofweek
    return orders


def failure_table(data: pd.DataFrame, column: str) -> pd.DataFrame:
    """Orders and failed share (%) for each group of `column` (2.11)."""
    return (data.groupby(column, observed=True)["failed"].agg(orders="size", failed_pct="mean")
                .assign(failed_pct=lambda t: (100 * t.failed_pct).round(1)))


def history_group(row: pd.Series) -> str:
    """Label a customer by past behaviour (2.11)."""
    if row.prior_orders == 0:
        return "1 New"
    elif row.prior_fail_rate == 0:
        return "2 Returning, 0% past failed"
    elif row.prior_fail_rate < 0.5:
        return "3 Returning, <50% past failed"
    else:
        return "4 Returning, >=50% past failed"


def eda_tables(orders: pd.DataFrame) -> dict:
    """EDA failure-rate tables: category, value band, history group, month (2.11)."""
    orders = orders.copy()
    orders["value_band"] = pd.cut(orders.order_value, [0, 500, 1000, 2500, 5000, 10000, np.inf],
                                  labels=["<=500", "500-1k", "1k-2.5k", "2.5k-5k", "5k-10k", ">10k"])
    orders["history_group"] = orders.apply(history_group, axis=1)
    monthly = orders.groupby(orders.order_date.dt.to_period("M"))["failed"].mean() * 100

    def records(tab: pd.DataFrame) -> list[dict]:
        return [{"group": str(g), "orders": int(r.orders), "failed_pct": float(r.failed_pct)}
                for g, r in tab.iterrows()]

    return {
        "overall_failed_pct": float(100 * orders["failed"].mean()),
        "by_category": records(failure_table(orders, "main_category").sort_values("failed_pct")),
        "by_value_band": records(failure_table(orders, "value_band")),
        "by_history": records(failure_table(orders, "history_group")),
        "by_month": [{"month": str(m), "failed_pct": float(v)} for m, v in monthly.items()],
    }


def build_dataset(path: Path = DATA_CSV) -> tuple[pd.DataFrame, dict]:
    """Run the whole data engine; return model-ready orders and the data counts."""
    raw = load_raw(path)
    items = clean_items(raw)
    cod = cod_items(items)
    orders = build_orders(cod)
    n_cod_orders = len(orders)
    orders, n_resolved = final_orders(orders)
    orders = add_features(orders)
    counts = {
        "raw_rows": int(raw.shape[0]), "raw_columns": int(raw.shape[1]),
        "empty_rows": int(raw.isna().all(axis=1).sum()),
        "item_rows": int(items.shape[0]), "item_columns": int(items.shape[1]),
        "cod_item_rows": len(cod), "cod_orders": n_cod_orders, "resolved_orders": n_resolved,
        "final_orders": len(orders), "customers": int(orders["customer_id"].nunique()),
        "failed_share": float(orders["failed"].mean()),
    }
    return orders, counts
