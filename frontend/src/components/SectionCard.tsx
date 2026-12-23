/** Titled card that groups one section of a page. */
import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface SectionCardProps {
  title: string
  description?: string
  /** Small control shown at the top right (e.g. a toggle). */
  action?: ReactNode
  className?: string
  children: ReactNode
}

export function SectionCard({ title, description, action, className, children }: SectionCardProps) {
  return (
    <Card className={cn('gap-4', className)}>
      <CardHeader className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle className="text-base font-semibold">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {action}
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
    </Card>
  )
}
