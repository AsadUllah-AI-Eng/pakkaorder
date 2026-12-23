/** Loading skeleton, empty state and error state (with retry) used by every page. */
import type { LucideIcon } from 'lucide-react'
import { AlertTriangle, Inbox, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

/** Grey placeholder blocks while data loads. */
export function LoadingSkeleton({ blocks = 3, className }: { blocks?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className={cn('grid gap-4', className)}>
      {Array.from({ length: blocks }, (_, i) => (
        <Skeleton key={i} className="h-28 w-full rounded-xl" />
      ))}
    </div>
  )
}

interface EmptyStateProps {
  title: string
  description?: string
  icon?: LucideIcon
}

export function EmptyState({ title, description, icon: Icon = Inbox }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-10 text-center">
      <Icon aria-hidden className="size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {description && <p className="max-w-md text-sm text-muted-foreground">{description}</p>}
    </div>
  )
}

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

export function ErrorState({ message = 'Could not load data from the API.', onRetry }: ErrorStateProps) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-8 text-center">
      <AlertTriangle aria-hidden className="size-7 text-destructive" />
      <p className="font-medium">{message}</p>
      <p className="text-sm text-muted-foreground">
        Is the backend running? <code className="font-mono text-xs">uvicorn backend.app.main:app</code>
      </p>
      {onRetry && (
        <Button variant="outline" onClick={onRetry}>
          <RotateCw aria-hidden /> Retry
        </Button>
      )}
    </div>
  )
}
