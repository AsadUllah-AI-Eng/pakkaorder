/** A chart in a section card, with a Chart / Table switch so the numbers are never chart-only. */
import { useState, type ReactNode } from 'react'
import { BarChart3, Table2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SectionCard } from './SectionCard'

interface ChartCardProps {
  title: string
  description?: string
  className?: string
  /** The chart itself. */
  children: ReactNode
  /** The same data as a table (DataTable). */
  table: ReactNode
}

export function ChartCard({ title, description, className, children, table }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false)
  return (
    <SectionCard
      title={title}
      description={description}
      className={className}
      action={
        <Button
          variant="outline"
          size="sm"
          aria-pressed={showTable}
          aria-label={showTable ? 'Show as chart' : 'Show as table'}
          onClick={() => setShowTable((v) => !v)}
        >
          {showTable ? <BarChart3 aria-hidden /> : <Table2 aria-hidden />}
          {showTable ? 'Chart' : 'Table'}
        </Button>
      }
    >
      {showTable ? table : children}
    </SectionCard>
  )
}
