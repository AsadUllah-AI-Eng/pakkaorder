# Changelog

All notable changes to PakkaOrder. Versions follow [Semantic Versioning](https://semver.org/).

## [1.0.0] – 2026-12-23

First release: the course demo app for *MGT16502 Introduction to AI and Programming*. Every number
the app shows is reproduced from the final Colab notebook (151 of 151 headline numbers checked at
startup).

### Added
- **Setup (#1)** – folder layout, Python 3.13 environment pinned to the Colab versions
  (scikit-learn 1.9.1, pandas 2.2.3, numpy 2.4.6), ruff and pytest configuration, CI (ruff +
  `pytest -m "not data"`).
- **ML pipeline and artifacts (#2)** – notebook Sections 2–8 as Python modules (`ml/`): data
  cleaning, cash-on-delivery orders, leakage-free customer history, 13 checkout features, time split,
  Logistic Regression, Decision Tree, k-NN and two dummy baselines, risk bands, the 9-rule expert
  system, policies, the illustrative cost model and fairness tables. Artifacts exported in Google
  Colab (the reference platform) with no customer IDs, order numbers or SKUs.
- **Backend API (#3)** – FastAPI service that loads the artifacts once and never retrains: health,
  overview, scoring with the top 5 risk contributions, metrics, curves, coefficients, tree, rules,
  policies, fairness, EDA, cost scenarios and the cost simulator.
- **Frontend shell and Overview (#4)** – React + TypeScript app with dark and light themes, sidebar
  navigation, the action colours (Dispatch / Confirm call / Advance payment, always with icon and
  text) and the Overview page.
- **Order Check (#5)** – order form with validation, presets for Cases A–D and the startup order,
  risk gauge, recommended action with its rule, comparison with a single cut-off, "Why this risk?"
  chart and the full rule path (R1–R9, first match fires).
- **Analytics pages (#6)** – Models, Rules & Policies, Cost Simulator (clearly labelled
  illustrative), Fairness and About. The API checks every headline number against the notebook at
  startup and the About page shows the result (151/151). Pages load lazily.
- **Windows desktop app (#7)** – pywebview window over the same app, PyInstaller build
  (`desktop/build.ps1`), `--selftest` (Case A = 0.726 / R2 / ADVANCE_PAYMENT) and a release workflow
  that builds, self-tests and publishes `PakkaOrder-windows.zip` when a `v*` tag is pushed.
- **Polish and documentation (#8)** – automated accessibility check (axe-core) on every page in the
  frontend tests; README, user guide with screenshots, 3-minute demo script, MIT licence and a QR
  code to the latest release.

### Fixed (#8)
- Light-theme colour contrast of the action badges and blue highlights now meets WCAG AA (4.5:1).
- Tables that scroll sideways can be reached and scrolled with the keyboard.
- Models: the "Validation tuning" table no longer clips its "Chosen" column on laptop-width screens.
- Overview: the "Test set (held out)" card uses a flask icon; the three expert-system figures line
  up on phones.
- About: the dataset link is underlined; the app version is shown.
- The sidebar background reaches the bottom of long pages.

[1.0.0]: https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/tag/v1.0.0
