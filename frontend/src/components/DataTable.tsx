/** Small typed table: give it columns (header + how to render a cell) and rows. */
import type { ReactNode } from 'react'
import {
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  /** Numbers read best right-aligned. */
  align?: 'left' | 'right'
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  caption?: string
  /** Extra classes for one row, e.g. to highlight the chosen model. */
  rowClassName?: (row: T) => string | undefined
}

export function DataTable<T>({ columns, rows, rowKey, caption, rowClassName }: DataTableProps<T>) {
  const align = (c: Column<T>) => (c.align === 'right' ? 'text-right tabular-nums' : '')
  return (
    <Table>
      {caption && <TableCaption>{caption}</TableCaption>}
      <TableHeader>
        <TableRow>
          {columns.map((c) => (
            <TableHead key={c.header} className={align(c)}>{c.header}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <TableRow>
            <TableCell colSpan={columns.length} className="text-center text-muted-foreground">
              No rows
            </TableCell>
          </TableRow>
        ) : (
          rows.map((r) => (
            <TableRow key={rowKey(r)} className={rowClassName?.(r)}>
              {columns.map((c) => (
                <TableCell key={c.header} className={cn(align(c))}>{c.cell(r)}</TableCell>
              ))}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  )
}
