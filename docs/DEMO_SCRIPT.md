# PakkaOrder – 3-minute live demo

For the MGT16502 course presentation. Times are cumulative; the spoken text is a guide, not a
script to read word for word. Every number below is what the app shows (from the Colab notebook).

## Before the presentation (5 minutes, not timed)

- [ ] Unzip `PakkaOrder-windows.zip` from the latest release on the presentation PC.
- [ ] In PowerShell, run `PakkaOrder\PakkaOrder.exe --selftest | Out-Host`. Expect
      `Case A: p = 0.726 (high), rule R2, ADVANCE_PAYMENT` and `SELFTEST PASSED`.
- [ ] Start the app once, choose the theme that suits the projector (light is easier to read),
      maximise the window, and close it again (the theme is remembered).
- [ ] Close other windows; turn off notifications (Focus assist).
- [ ] Keep the backup ready (see the end of this page).

## The demo

### 0:00 – 0:15 · Open the Windows app

**Do:** double-click `PakkaOrder.exe`. The window opens on **Overview**.

**Say:** "This is PakkaOrder, a Windows app for a seller who ships cash-on-delivery orders. It runs
fully offline: the trained model and rules are inside the app."

### 0:15 – 0:45 · Overview: problem, data, how it works

**Do:** point at the three cards, then at *How PakkaOrder works*.

**Say:**
- "The problem: in Pakistani e-commerce many COD orders fail. In the Kaggle data, 181,059 COD
  orders, **31.7% failed** – cancelled or refunded."
- "We tested on **31,339 orders from 2018** that the model never saw."
- "How it works: an order comes in, **Logistic Regression** gives a failure risk p, then a
  **9-rule expert system** turns p plus the order details into one action: dispatch, confirmation
  call, or advance payment."

### 0:45 – 1:25 · Order Check, Case A: risk, rule R2, rule path

**Do:** click **Order Check** → **Case A**. Point at the risk, the action, then scroll to **Rule path**.

**Say:**
- "Case A: a new customer orders a Rs 45,000 phone. Risk **p = 0.726 – high**."
- "The expert system says **Advance payment**, and it tells us why: **rule R2 – high risk and order
  above Rs 5,000**."
- "Here is the rule path. This is **forward chaining**: the facts of the order go in, the rules are
  tried from R1 down, and the **first rule whose conditions are all true fires**. R1 – repeat
  refuser – did not match; R2 matched, so it fired; R3 to R9 were never checked."
- (Point at the green line) "And it matches the result printed in the research article."

### 1:25 – 1:55 · Case B: rules vs a single cut-off

**Do:** scroll up, click **Case B**. Point at the action, then the *Single cut-off* box.

**Say:**
- "Case B: a loyal customer – 6 earlier orders, none failed – buying a Rs 1,200 kurta. The risk is
  **0.506, just above 0.5**."
- "A single cut-off at 0.5 would **call** this customer. The rules say **Dispatch**: rule **R8,
  loyal customer**, fires because history matters. That is the point of the expert system: the
  model gives a number, the rules add business sense and a stated reason."

### 1:55 – 2:30 · Cost Simulator: base case, then a = 0.4

**Do:** click **Cost Simulator**. Point at the *Illustrative* banner and the highlighted bar. Then
drag the **a** slider fully to the right (or click it and press **End**) to **0.40**.

**Say:**
- "These costs are **illustrative – assumed, not observed**. With the base case – a failed shipment
  costs Rs 400, a call prevents a quarter of failures, and asking for advance payment loses 20% of
  good customers – the rules are cheapest at **Rs 125.9 per order**."
- (After moving a) "But if advance payment drives away **40%** of good customers, the rules cost
  Rs 148.8 and **stop being the cheapest** – a simple cut-off at 0.5 wins at Rs 130.5. So the
  advance-payment rules are only worth it if customers accept them."

### 2:30 – 2:50 · Fairness: one finding

**Do:** click **Fairness**. Point at the *Order value* chart (right) and the third finding.

**Say:** "We also checked who carries the burden. For orders **above Rs 5,000** the rules catch
**89.3%** of failures, but **81.8%** of good orders in that group are also called or asked to
prepay. That is a real cost for honest customers, so the seller should review it before using the
rules."

### 2:50 – 3:00 · Close

**Do:** go back to **Overview** (or show the QR code slide).

**Say:** "PakkaOrder: a model gives the risk, the rules give an explainable action – and every number
in the app matches the research notebook, 151 out of 151. The limits: one marketplace, 2016–2018,
and moderate model skill, PR-AUC 0.541 against 0.362 for guessing. The app and code are on GitHub –
scan the QR code. Thank you."

## Backup plan (if the exe does not start)

Try these in order; each takes under a minute.

1. **Run the same app from source** (needs the repo with its `.venv` set up, see the README):

   ```powershell
   cd pakkaorder
   .venv\Scripts\Activate.ps1
   python -m desktop.run_app
   ```

   This opens the same window. If pywebview fails, use step 2.
2. **Run it in the browser:**

   ```powershell
   cd pakkaorder
   .venv\Scripts\Activate.ps1
   uvicorn backend.app.main:app
   ```

   Open http://127.0.0.1:8000 in Edge or Chrome. (This needs `frontend\dist`; if it is missing,
   first run `cd frontend; npm ci; npm run build; cd ..`.)
3. **No working app at all:** show the screenshots in `docs/screenshots/` (or the
   [user guide](USER_GUIDE.md)) and follow the same script.

If the window opens but stays blank, the Microsoft Edge WebView2 runtime is missing on that PC: use
step 2.
