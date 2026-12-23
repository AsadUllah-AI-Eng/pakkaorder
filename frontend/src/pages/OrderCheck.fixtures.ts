/** Real API responses (cases A and D, startup) captured from the committed artifacts for tests. */
import type { Cases, Rules, ScoreResponse } from '@/api/types'

export const CASES: Cases = {
  "cases": [
    {
      "name": "A: new customer, Rs 45,000 phone",
      "inputs": {
        "order_value": 45000.0,
        "discount_pct": 0.0,
        "n_items": 1,
        "total_qty": 1,
        "n_categories": 1,
        "main_category": "Mobiles & Tablets",
        "tenure_months": 0,
        "prior_orders": 0,
        "prior_failed": 0,
        "month": 3,
        "dayofweek": 2
      },
      "p": 0.7262233379257859,
      "band": "high",
      "rule": "R2",
      "action": "ADVANCE_PAYMENT",
      "single_cutoff_0_5": "CONFIRM_CALL"
    },
    {
      "name": "D: new customer, Rs 450 beauty item",
      "inputs": {
        "order_value": 450.0,
        "discount_pct": 0.0,
        "n_items": 1,
        "total_qty": 1,
        "n_categories": 1,
        "main_category": "Beauty & Grooming",
        "tenure_months": 0,
        "prior_orders": 0,
        "prior_failed": 0,
        "month": 3,
        "dayofweek": 2
      },
      "p": 0.3818641197295643,
      "band": "low",
      "rule": "R7",
      "action": "DISPATCH",
      "single_cutoff_0_5": "DISPATCH"
    }
  ],
  "startup": {
    "name": "New COD order: Rs 8,500 appliance, customer with 1 earlier order that failed",
    "inputs": {
      "order_value": 8500.0,
      "discount_pct": 0.0,
      "n_items": 1,
      "total_qty": 1,
      "n_categories": 1,
      "main_category": "Appliances",
      "tenure_months": 2,
      "prior_orders": 1,
      "prior_failed": 1,
      "month": 3,
      "dayofweek": 2
    },
    "p": 0.80849424869593,
    "band": "high",
    "rule": "R2",
    "action": "ADVANCE_PAYMENT",
    "single_cutoff_0_5": "CONFIRM_CALL"
  }
}

export const RULES: Rules = {
  "medium": 0.49296369395843515,
  "high": 0.5994676823901189,
  "basis": "median / 80th percentile of LR predictions on 2016-17 training",
  "high_fail_categories": [
    "Computing",
    "Entertainment",
    "Mobiles & Tablets",
    "Others"
  ],
  "categories": [
    "Appliances",
    "Beauty & Grooming",
    "Books",
    "Computing",
    "Entertainment",
    "Health & Sports",
    "Home & Living",
    "Kids & Baby",
    "Men's Fashion",
    "Mobiles & Tablets",
    "Others",
    "School & Education",
    "Soghaat",
    "Superstore",
    "Unknown",
    "Women's Fashion"
  ],
  "rules": []
}

/** POST /api/score responses keyed by order value. */
export const SCORES: Record<string, ScoreResponse> = {
  "45000": {
    "p": 0.7262233379257859,
    "band": "high",
    "rule": "R2",
    "action": "ADVANCE_PAYMENT",
    "reason": "High risk and order above Rs 5,000: ask for advance payment",
    "single_cutoff_0_5": "CONFIRM_CALL",
    "top_contributions": [
      {
        "feature": "log_value",
        "label": "Order value",
        "contribution": 0.7419933641692221
      },
      {
        "feature": "prior_fail_rate",
        "label": "Earlier failure rate",
        "contribution": -0.2009047956188033
      },
      {
        "feature": "new_customer",
        "label": "New customer",
        "contribution": 0.19336388112851566
      },
      {
        "feature": "main_category_Mobiles & Tablets",
        "label": "Category: Mobiles & Tablets",
        "contribution": 0.12069499445066066
      },
      {
        "feature": "prior_orders",
        "label": "Earlier orders",
        "contribution": 0.08788112706849074
      }
    ],
    "trace": [
      {
        "rule": "R1",
        "condition": "Repeat refuser (>=2 past orders, >=50% failed) and value > Rs 2,500",
        "action": "ADVANCE_PAYMENT",
        "parts": [
          {
            "text": "Repeat refuser: 2+ earlier orders, at least half failed",
            "value": false
          },
          {
            "text": "Order value > Rs 2,500",
            "value": true
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R2",
        "condition": "High risk and value > Rs 5,000",
        "action": "ADVANCE_PAYMENT",
        "parts": [
          {
            "text": "High risk (p >= 0.599)",
            "value": true
          },
          {
            "text": "Order value > Rs 5,000",
            "value": true
          }
        ],
        "status": "fired"
      },
      {
        "rule": "R3",
        "condition": "High risk",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "High risk (p >= 0.599)",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R4",
        "condition": "Repeat refuser",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Repeat refuser: 2+ earlier orders, at least half failed",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R5",
        "condition": "Medium risk, new customer and value > Rs 2,500",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Medium risk (0.493 <= p < 0.599)",
            "value": null
          },
          {
            "text": "New customer (no earlier orders)",
            "value": null
          },
          {
            "text": "Order value > Rs 2,500",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R6",
        "condition": "Medium risk and high-failure category",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Medium risk (0.493 <= p < 0.599)",
            "value": null
          },
          {
            "text": "Category with many failures",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R7",
        "condition": "Value <= Rs 500",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "Order value <= Rs 500",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R8",
        "condition": "Loyal customer (>=3 past orders, none failed)",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "3+ earlier orders",
            "value": null
          },
          {
            "text": "None of them failed",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R9",
        "condition": "Default",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "No earlier rule matched (default)",
            "value": null
          }
        ],
        "status": "not_checked"
      }
    ]
  },
  "450": {
    "p": 0.3818641197295643,
    "band": "low",
    "rule": "R7",
    "action": "DISPATCH",
    "reason": "Order of Rs 500 or less: a failure costs little, so dispatch",
    "single_cutoff_0_5": "DISPATCH",
    "top_contributions": [
      {
        "feature": "main_category_Beauty & Grooming",
        "label": "Category: Beauty & Grooming",
        "contribution": -0.40752834892212786
      },
      {
        "feature": "prior_fail_rate",
        "label": "Earlier failure rate",
        "contribution": -0.2009047956188033
      },
      {
        "feature": "new_customer",
        "label": "New customer",
        "contribution": 0.19336388112851566
      },
      {
        "feature": "log_value",
        "label": "Order value",
        "contribution": -0.18697168234294329
      },
      {
        "feature": "prior_orders",
        "label": "Earlier orders",
        "contribution": 0.08788112706849074
      }
    ],
    "trace": [
      {
        "rule": "R1",
        "condition": "Repeat refuser (>=2 past orders, >=50% failed) and value > Rs 2,500",
        "action": "ADVANCE_PAYMENT",
        "parts": [
          {
            "text": "Repeat refuser: 2+ earlier orders, at least half failed",
            "value": false
          },
          {
            "text": "Order value > Rs 2,500",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R2",
        "condition": "High risk and value > Rs 5,000",
        "action": "ADVANCE_PAYMENT",
        "parts": [
          {
            "text": "High risk (p >= 0.599)",
            "value": false
          },
          {
            "text": "Order value > Rs 5,000",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R3",
        "condition": "High risk",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "High risk (p >= 0.599)",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R4",
        "condition": "Repeat refuser",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Repeat refuser: 2+ earlier orders, at least half failed",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R5",
        "condition": "Medium risk, new customer and value > Rs 2,500",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Medium risk (0.493 <= p < 0.599)",
            "value": false
          },
          {
            "text": "New customer (no earlier orders)",
            "value": true
          },
          {
            "text": "Order value > Rs 2,500",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R6",
        "condition": "Medium risk and high-failure category",
        "action": "CONFIRM_CALL",
        "parts": [
          {
            "text": "Medium risk (0.493 <= p < 0.599)",
            "value": false
          },
          {
            "text": "Category with many failures",
            "value": false
          }
        ],
        "status": "not_matched"
      },
      {
        "rule": "R7",
        "condition": "Value <= Rs 500",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "Order value <= Rs 500",
            "value": true
          }
        ],
        "status": "fired"
      },
      {
        "rule": "R8",
        "condition": "Loyal customer (>=3 past orders, none failed)",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "3+ earlier orders",
            "value": null
          },
          {
            "text": "None of them failed",
            "value": null
          }
        ],
        "status": "not_checked"
      },
      {
        "rule": "R9",
        "condition": "Default",
        "action": "DISPATCH",
        "parts": [
          {
            "text": "No earlier rule matched (default)",
            "value": null
          }
        ],
        "status": "not_checked"
      }
    ]
  }
}
