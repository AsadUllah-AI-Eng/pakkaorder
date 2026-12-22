/** The three expert-system actions: colour + icon + text label (never colour alone). */
import { PhoneCall, Truck, Wallet, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Action } from '@/api/types'

const ACTION_STYLE: Record<Action, { label: string; icon: LucideIcon; className: string }> = {
  DISPATCH: {
    label: 'Dispatch',
    icon: Truck,
    className: 'text-dispatch bg-dispatch/12 border-dispatch/35',
  },
  CONFIRM_CALL: {
    label: 'Confirm call',
    icon: PhoneCall,
    className: 'text-confirm bg-confirm/12 border-confirm/35',
  },
  ADVANCE_PAYMENT: {
    label: 'Advance payment',
    icon: Wallet,
    className: 'text-advance bg-advance/12 border-advance/35',
  },
}

export function ActionBadge({ action, className }: { action: Action; className?: string }) {
  const { label, icon: Icon, className: tone } = ACTION_STYLE[action]
  return (
    <span
      data-action={action}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone,
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" />
      {label}
    </span>
  )
}
