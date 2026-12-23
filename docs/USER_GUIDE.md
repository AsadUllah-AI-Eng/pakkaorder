# PakkaOrder user guide

PakkaOrder helps an online seller decide what to do with a **cash-on-delivery (COD) order** before
shipping it. Some COD orders fail: the customer cancels, refuses the parcel or it is refunded, and
the seller pays for a wasted shipment. For each new order PakkaOrder gives:

- a **failure risk** between 0 and 1 (higher means more likely to fail), and
- one **recommended action**, with the reason:

| Action | What it means for you |
|---|---|
| **Dispatch** | Send the order as normal. |
| **Confirm call** | Phone the customer to confirm the order before sending it. |
| **Advance payment** | Ask the customer to pay part of the amount in advance before sending it. |

The action is a **recommendation – you decide**. PakkaOrder learned from about 181,000 real COD
orders of one Pakistani marketplace (2016–2018). It does not know your customers personally, and
nothing you type is saved or sent to the internet.

## Getting started

1. Download `PakkaOrder-windows.zip` from the
   [latest release](https://github.com/AsadUllah-AI-Eng/pakkaorder/releases/latest) and unzip it.
2. Double-click `PakkaOrder\PakkaOrder.exe`. If Windows shows "Windows protected your PC", click
   **More info → Run anyway** (the app is not code-signed).
3. The app opens in its own window. Use the menu on the left to move between pages. The moon/sun
   button at the top right switches between the dark and light look. Close the window to quit.

The badge at the top right ("Model: Logistic Regression · PR-AUC 0.541") names the risk model and
its score on 2018 orders it had never seen (see *Models* below).

---

## Overview – the big picture

![Overview page](screenshots/01-overview.png)

Start here. The page sums up the study:

- **COD orders studied** (181,059 from 75,436 customers) and how many **failed** (31.7%).
- **Test set (held out)**: 31,339 orders from 2018 that were kept aside to test the app fairly.
- **How PakkaOrder works**: an order → the risk model gives a risk → the rules pick an action.
  The coloured bar shows the three risk levels: *low* below 0.493, *medium* from 0.493, *high* from
  0.599.
- **Data funnel**: how the raw data was cleaned down to the orders used.
- **Model result** and **Expert system on the test set**: on the 2018 orders the rules acted on
  41.1% of orders (a call or advance payment) and caught 56.1% of the orders that later failed.
  The price: 32.5% of good orders were also checked.

## Order Check – check one order

![Order Check page, empty](screenshots/02-order-check.png)

This is the page you use for a real decision.

1. Fill in what you know at checkout: order value (Rs), discount, number of items, quantity,
   categories, how long the customer has bought from you, their earlier orders and how many of those
   failed, the main product category, month and day of week. If you are not sure, keep the default.
2. Press **Check order**.

Or click one of the example buttons (**Case A – D**, **Startup order**): they fill in an example
order from the research article and check it at once.

![Order Check with Case A](screenshots/03-order-check-case-a.png)

What the result shows (Case A, a new customer buying a Rs 45,000 phone):

- **Failure risk**: 0.726, *high risk*, with a marker on the risk bar.
- **Recommended action**: *Advance payment*, with the rule that decided it (R2: high risk and the
  order is above Rs 5,000).
- **Single cut-off**: what a simple "risk above 0.5 = call" policy would do. When the two disagree,
  the page explains why: the rules also look at order value, customer history and category.
- **Matches the research article**: shown when an example gives exactly the result printed in the
  research.
- **Why this risk?**: the five facts about this order that raised (red) or lowered (green) the risk
  most. Press **Table** to see the same numbers as a table.
- **Rule path**: the nine rules in order. PakkaOrder checks them from R1 down and the **first rule
  that matches decides** (marked *Fired*). Rules above it show why they did not match; rules below
  it were not checked.
- **Orders checked on this page**: a list of the orders you checked in this session. It disappears
  when you leave the page; nothing is stored.

## Models – how good is the risk estimate?

![Models page](screenshots/04-models.png)

For the curious. The page compares five ways of predicting failure on the 2018 test orders.

- **Test-set metrics**: the main score is **PR-AUC** (0 to 1, higher is better). Logistic
  Regression scores 0.541; guessing without any skill scores 0.362. So the model helps, but it is
  far from perfect.
- **Why accuracy misleads here**: a model can look "accurate" by calling almost every order good.
  The page shows such a case.
- **Precision–recall curves** and the **confusion matrix**: how many failed orders the model
  catches, and how many good orders it wrongly flags.
- **Validation tuning**: the settings that were tried on 2017 orders and the one chosen.
- **What moves the risk**: which facts raise the risk (red, e.g. some categories, a history of
  failed orders, a high order value) and which lower it (blue).
- **Decision Tree: the first three levels**: the first questions a decision tree asks, as a
  second, easy-to-read view of the data.

## Rules & Policies – the nine rules

![Rules & Policies page](screenshots/05-rules-policies.png)

- **The rule base (R1–R9)**: each rule's condition and action, how many 2018 orders it decided, and
  what share of them really failed. R9 is the default: if no other rule matches, dispatch.
- **Policy comparison**: the rules against three simpler policies – a single risk cut-off with the
  same number of checks, a cut-off at 0.5, and sending every order. The rules catch about the same
  share of failures as the same-size cut-off (56.1% vs 56.2%). Their value is that they choose
  *which* check (a call or advance payment) and always give a reason.

## Cost Simulator – what could it save? (illustrative)

![Cost Simulator page](screenshots/06-cost-simulator.png)

**These costs are assumptions, not measured results.** Use the page to explore "what if".

Move the three sliders:

- **L** – what one failed shipment costs you (Rs 250 – 600).
- **q** – what share of failures a confirmation call prevents (0.10 – 0.40).
- **a** – what share of good customers you lose when you ask them to pay in advance (0.10 – 0.40).

The chart shows the cost per order of each policy on the 2018 orders; the cheapest is highlighted.
With the base case (L = Rs 400, q = 0.25, a = 0.20) the rules are cheapest at Rs 125.9 per order.
If asking for advance payment loses many good customers (a = 0.40), the rules stop being the
cheapest. The grid at the bottom shows all 27 combinations: the rules are cheapest in 15 of them.
**Base case** puts the sliders back.

## Fairness – who carries the burden?

![Fairness page](screenshots/07-fairness.png)

Checking an order costs the customer time or money, so it matters *whose* orders get checked. For
groups of 2018 orders (new or returning customers, discounted or full price, order value, product
category) the page compares:

- **Failed caught** (blue): the share of failed orders the rules acted on, and
- **Good burdened** (orange): the share of good orders that were also called or asked to prepay.

The **Findings** box states the main patterns in words, for example: for orders above Rs 5,000 the
rules catch 89.3% of failures but also burden 81.8% of good orders. The data has no gender, city or
income, so those groups cannot be checked.

## About – the project

![About page](screenshots/08-about.png)

The research question, the course and the people, the dataset, and **how the numbers match the
notebook**: when the app starts it checks 151 headline numbers against the research notebook and
shows "151/151 checks pass". The page also covers privacy, limitations and responsible use, and
shows the app version.

---

## Good to know

- **It is a recommendation.** Use your own judgement, especially for customers you know.
- **Limits:** one marketplace, 2016–2018 prices and behaviour, and moderate model skill (PR-AUC
  0.541 against 0.362 for guessing). Results on your shop may differ.
- **Privacy:** the app holds no customer names, phones, addresses, IDs or order numbers. Orders you
  check stay on your computer and are forgotten when you leave the page.
