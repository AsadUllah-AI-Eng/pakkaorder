"""Models: notebook Sections 4-5 (time split, tuning on validation, final fits, test metrics)."""

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier

from ml.config import SEED
from ml.data import CAT, FEATURES, NUM

ML_MODELS = ["Logistic Regression", "Decision Tree", "k-NN"]


def time_split(orders: pd.DataFrame) -> dict[str, pd.DataFrame]:
    """Train Jul 2016-Dec 2017 (fit part + validation Jul-Dec 2017); test Jan-Aug 2018 (4.1)."""
    train = orders[orders.order_date < "2018-01-01"]
    return {"train": train, "fit": train[train.order_date < "2017-07-01"],
            "validation": train[train.order_date >= "2017-07-01"],
            "test": orders[orders.order_date >= "2018-01-01"]}


def preprocessor() -> ColumnTransformer:
    """Scale numbers, one-hot encode the category (fitted on training data only)."""
    return ColumnTransformer([("num", StandardScaler(), NUM),
                              ("cat", OneHotEncoder(handle_unknown="ignore"), CAT)])


def candidates() -> dict[str, list[tuple[str, BaseEstimator]]]:
    """Settings tried on the validation window (4.2). n_jobs=1 keeps k-NN deterministic."""
    return {
        "LR": [("C=0.1", LogisticRegression(C=0.1, class_weight="balanced", max_iter=2000)),
               ("C=1", LogisticRegression(C=1.0, class_weight="balanced", max_iter=2000))],
        "DT": [(f"depth={d}", DecisionTreeClassifier(max_depth=d, min_samples_leaf=100,
                                                     class_weight="balanced", random_state=SEED))
               for d in [4, 6, 8, 10, 12]],
        "kNN": [(f"k={k}", KNeighborsClassifier(n_neighbors=k, n_jobs=1)) for k in [25, 75, 151]],
    }


def tune(fit_part: pd.DataFrame, val_part: pd.DataFrame) -> tuple[dict, list[dict]]:
    """Pick each family's setting by validation PR-AUC; return best per family and all scores."""
    best, all_scores = {}, []
    for family, options in candidates().items():
        scores = []
        for label, estimator in options:
            model = make_pipeline(preprocessor(), estimator).fit(fit_part[FEATURES], fit_part.failed)
            score = average_precision_score(val_part.failed,
                                            model.predict_proba(val_part[FEATURES])[:, 1])
            scores.append((score, label, estimator))
            all_scores.append({"family": family, "setting": label, "val_pr_auc": float(score)})
            print(f"{family:4s} {label:10s} validation PR-AUC = {score:.4f}")
        best[family] = max(scores, key=lambda s: s[0])
        print(f"  -> chosen {family}: {best[family][1]}")
    return best, all_scores


def fit_models(train: pd.DataFrame, best: dict) -> dict[str, BaseEstimator]:
    """Fit both baselines and the three chosen models on the full training period (4.3)."""
    models = {
        "Dummy (stratified)": DummyClassifier(strategy="stratified", random_state=SEED),
        "Dummy (always 'failed')": DummyClassifier(strategy="constant", constant=1),
        "Logistic Regression": make_pipeline(preprocessor(), best["LR"][2]),
        "Decision Tree": make_pipeline(preprocessor(), best["DT"][2]),
        "k-NN": make_pipeline(preprocessor(), best["kNN"][2]),
    }
    for model in models.values():
        model.fit(train[FEATURES], train.failed)
    return models


def evaluate(model: BaseEstimator, X: pd.DataFrame, y: pd.Series,
             X_train: pd.DataFrame, y_train: pd.Series) -> dict[str, float]:
    """Test metrics at cut-off 0.5 plus ranking metrics and train PR-AUC (Section 5)."""
    p = model.predict_proba(X)[:, 1]
    y_hat = (p >= 0.5).astype(int)
    return {"Accuracy": accuracy_score(y, y_hat),
            "Precision": precision_score(y, y_hat, zero_division=0),
            "Recall": recall_score(y, y_hat), "F1": f1_score(y, y_hat),
            "ROC-AUC": roc_auc_score(y, p), "PR-AUC": average_precision_score(y, p),
            "Train PR-AUC": average_precision_score(y_train, model.predict_proba(X_train)[:, 1]),
            "Flagged %": 100 * y_hat.mean()}


def results_table(models: dict, train: pd.DataFrame, test: pd.DataFrame) -> dict[str, dict]:
    """Evaluate every model on the 2018 test set (unrounded floats)."""
    return {name: {k: float(v) for k, v in
                   evaluate(m, test[FEATURES], test.failed, train[FEATURES], train.failed).items()}
            for name, m in models.items()}


def lr_confusion(p_test: np.ndarray, y_test: pd.Series) -> dict[str, int]:
    """Confusion matrix of Logistic Regression at cut-off 0.5."""
    tn, fp, fn, tp = confusion_matrix(y_test, (p_test >= 0.5).astype(int)).ravel()
    return {"TN": int(tn), "FP": int(fp), "FN": int(fn), "TP": int(tp)}
