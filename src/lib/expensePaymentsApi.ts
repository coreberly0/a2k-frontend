// src/lib/expensePaymentsApi.ts
// Types, small helpers and API calls for paying expenses.
import { api } from '@/lib/api'
import type { Expense } from '@/components/expenses/ExpenseForm'

export type PayStatus = 'unpaid' | 'part paid' | 'paid'

export type PayFile = {
  id: string
  file_name: string
  file_type: string | null
  file_size: number | null
}

export type ExpensePayment = {
  id: string
  amount: number | string
  paid_on: string
  mode: string
  reference: string | null
  notes: string | null
  created_at?: string
  files?: PayFile[]
}

/** An expense as the backend now sends it: with paid / balance / status and its payments. */
export type ExpenseRow = Expense & {
  notes?: string | null
  paid_amount: number
  balance_due: number
  status: PayStatus
  payments?: ExpensePayment[]
}

export type PayValues = {
  amount: number
  paid_on: string
  mode: string
  reference: string
  notes: string
}

export const PAY_MODES = ['cash', 'upi', 'bank', 'cheque', 'other']
export const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
export const FILE_MAX_MB = 5
export const FILE_MAX_FILES = 10

/* ---------------- small helpers ---------------- */

export const inr = (n: number | string | null | undefined) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-10-18..." -> "18 Oct 2026" */
export function fmtDate(v: unknown) {
  const [y, m, d] = String(v ?? '').slice(0, 10).split('-')
  if (!y || !m || !d) return '-'
  return `${d} ${MONTHS[Number(m) - 1] ?? m} ${y}`
}

/** today's date in the user's own time zone, as YYYY-MM-DD */
export function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/* ---------------- API calls ---------------- */

export const expensePaymentsApi = {
  /** status: 'due' (unpaid + part paid) | 'paid' | 'unpaid' | 'part paid' | undefined (all) */
  list(opts: { status?: string; from?: string; to?: string } = {}) {
    const qs = new URLSearchParams()
    if (opts.status) qs.set('status', opts.status)
    if (opts.from) qs.set('from', opts.from)
    if (opts.to) qs.set('to', opts.to)
    const q = qs.toString()
    return api<ExpenseRow[]>(`/expenses${q ? `?${q}` : ''}`)
  },

  get(expenseId: string) {
    return api<ExpenseRow>(`/expenses/${expenseId}`)
  },

  add(expenseId: string, v: PayValues) {
    return api<ExpensePayment>(`/expenses/${expenseId}/payments`, {
      method: 'POST',
      body: {
        amount: v.amount,
        paid_on: v.paid_on,
        mode: v.mode,
        reference: v.reference.trim() || null,
        notes: v.notes.trim() || null,
      },
    })
  },

  remove(expenseId: string, paymentId: string) {
    return api(`/expenses/${expenseId}/payments/${paymentId}`, { method: 'DELETE' })
  },

  upload(expenseId: string, paymentId: string, files: File[]) {
    const fd = new FormData()
    files.forEach((f) => fd.append('files', f))
    return api(`/expenses/${expenseId}/payments/${paymentId}/files`, { method: 'POST', body: fd })
  },

  /** opens a saved file in a new tab */
  async openFile(expenseId: string, paymentId: string, fileId: string) {
    const r = await api<{ url: string }>(`/expenses/${expenseId}/payments/${paymentId}/files/${fileId}`)
    window.open(r.url, '_blank', 'noopener')
  },

  removeFile(expenseId: string, paymentId: string, fileId: string) {
    return api(`/expenses/${expenseId}/payments/${paymentId}/files/${fileId}`, { method: 'DELETE' })
  },
}