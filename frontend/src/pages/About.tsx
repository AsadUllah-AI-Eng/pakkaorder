/**
 * About: the project, the people, the data, how the numbers are checked, and responsible use.
 * The check count and library versions come from GET /api/health, the limitation from /api/overview.
 */
import type { ReactNode } from 'react'
import { BadgeCheck, ExternalLink, FolderGit2, Scale, ShieldCheck, TriangleAlert, Users } from 'lucide-react'
import { useHealth, useOverview } from '@/api/hooks'
import { SectionCard } from '@/components/SectionCard'
import { Skeleton } from '@/components/ui/skeleton'
import { version } from '../../package.json'

const REPO = 'https://github.com/AsadUllah-AI-Eng/pakkaorder'
const DATASET = 'https://www.kaggle.com/datasets/zusmani/pakistans-largest-ecommerce-dataset'

export function About() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <SectionCard
        className="lg:col-span-2"
        title="PakkaOrder (“a confirmed order”)"
        description="Decision Tree and Logistic Regression Order-Cancellation Prediction and a Rule-Based Order-Verification Expert System for Cash-on-Delivery E-Commerce in Pakistan"
      >
        <p className="text-sm">
          <span className="font-medium">Research question:</span> To what extent can interpretable machine-learning
          models, combined with a rule-based expert system, identify failed cash-on-delivery orders in Pakistani
          e-commerce and support fair, explainable dispatch decisions?
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <a
            href={REPO} target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 font-medium text-primary hover:underline"
          >
            <FolderGit2 aria-hidden className="size-4" /> Source code on GitHub <ExternalLink aria-hidden className="size-3.5" />
          </a>
          <span className="text-muted-foreground">Version {version}</span>
        </div>
      </SectionCard>

      <SectionCard title="Course project">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <Row term="Student">Asad Ullah (70202130), MS Applied AI &amp; Data Analytics</Row>
          <Row term="Course">MGT16502 Introduction to Artificial Intelligence and Programming</Row>
          <Row term="University">The University of Lahore, Lahore Business School</Row>
          <Row term="Instructor">Dr Muhammad Umar Nasir</Row>
        </dl>
      </SectionCard>

      <SectionCard title="Data">
        <p className="text-sm">
          Usmani, Z. <em>Pakistan’s Largest E-Commerce Dataset</em> [Data set]. Kaggle.{' '}
          <a href={DATASET} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">
            kaggle.com/datasets/zusmani/pakistans-largest-ecommerce-dataset
          </a>
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Order lines of one Pakistani marketplace, July 2016 – August 2018. Rupee amounts are real prices of that time.
        </p>
      </SectionCard>

      <Reproducibility />

      <Note icon={Users} title="Stakeholders">
        Sellers (fewer wasted shipments), customers (fewer needless calls or prepayment requests), couriers (fewer
        returns) and the marketplace (trust in cash on delivery).
      </Note>
      <Note icon={ShieldCheck} title="Privacy">
        No personal data: the app’s files hold no customer IDs, order numbers or SKUs, and no names, phones or
        addresses. Scoring an order sends only its features to the local API.
      </Note>
      <Limitations />
      <Note icon={Scale} title="Responsible use">
        Every result is a <span className="font-medium text-foreground">recommendation – the seller decides</span>.
        The rules give their reason so a person can check them; the Fairness page shows which groups carry the burden.
        Review those patterns and cap advance-payment requests for customers with a good history before real use.
      </Note>
    </div>
  )
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd>{children}</dd>
    </>
  )
}

function Note({ icon: Icon, title, children }: { icon: typeof Users; title: string; children: ReactNode }) {
  return (
    <SectionCard title={title}>
      <p className="flex gap-3 text-sm text-muted-foreground">
        <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
        <span>{children}</span>
      </p>
    </SectionCard>
  )
}

/** How the app's numbers match the notebook: checked live by the API at startup. */
function Reproducibility() {
  const { data, isError } = useHealth()
  return (
    <SectionCard className="lg:col-span-2" title="How the numbers match the notebook">
      <div className="grid gap-4 text-sm md:grid-cols-[auto_1fr] md:items-center">
        {data ? (
          <p className="flex items-center gap-2 text-2xl font-semibold tabular-nums">
            <BadgeCheck aria-hidden className="size-6 text-dispatch" />
            {data.checks_passed}/{data.checks_total}
            <span className="text-sm font-normal text-muted-foreground">checks pass</span>
          </p>
        ) : isError ? (
          <p className="text-destructive">Could not reach the API.</p>
        ) : (
          <Skeleton className="h-8 w-40" />
        )}
        <p className="text-muted-foreground">
          The models and result files were exported from the final notebook in Google Colab, the reference platform.
          The app never retrains: at startup the API compares every headline number (data counts, metrics, rules,
          policies, costs, test cases, fairness) with the notebook’s printed output.
          {data && (
            <>
              {' '}Libraries: {Object.entries(data.versions).map(([k, v]) => `${k} ${v}`).join(', ')}
              {data.versions_match_pins ? ' – the pinned versions.' : ' – NOT the pinned versions.'}
            </>
          )}
        </p>
      </div>
    </SectionCard>
  )
}

function Limitations() {
  const { data } = useOverview()
  return (
    <Note icon={TriangleAlert} title="Limitations">
      {data?.limitation} The cost figures are
      illustrative – assumed costs, not observed.
    </Note>
  )
}
