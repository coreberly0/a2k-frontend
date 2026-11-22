// src/components/expenses/StatusBadge.tsx
import type { PayStatus } from '@/lib/expensePaymentsApi'

const STYLES: Record<PayStatus, string> = {
  paid: 'bg-green-100 text-green-800',
  'part paid': 'bg-amber-100 text-amber-800',
  unpaid: 'bg-red-100 text-red-700',
}

const LABELS: Record<PayStatus, string> = {
  paid: 'Paid',
  'part paid': 'Part paid',
  unpaid: 'Unpaid',
}

export default function StatusBadge({ status }: { status: PayStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${STYLES[status]}`}>
      {LABELS[status]}
    </span>
  )
}