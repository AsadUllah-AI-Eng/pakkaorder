/** "Model: Logistic Regression · PR-AUC 0.541", read from /api/overview. */
import { useOverview } from '@/api/hooks'
import { Skeleton } from '@/components/ui/skeleton'
import { fmtScore } from '@/lib/format'

export const LR = 'Logistic Regression'

export function ModelBadge() {
  const { data, isPending } = useOverview()
  if (isPending) return <Skeleton className="h-6 w-56 rounded-full" />
  const prAuc = data?.test_metrics[LR]?.['PR-AUC']
  if (prAuc === undefined) return null // the page itself shows the API error
  return (
    <span className="hidden items-center gap-1.5 rounded-full border px-3 py-1 text-xs text-muted-foreground sm:inline-flex">
      <span className="size-1.5 rounded-full bg-primary" aria-hidden />
      Model: <span className="font-medium text-foreground">{LR}</span> · PR-AUC{' '}
      <span className="font-medium text-foreground tabular-nums">{fmtScore(prAuc)}</span>
    </span>
  )
}
