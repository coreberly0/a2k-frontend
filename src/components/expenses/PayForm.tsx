'use client'
// src/components/expenses/PayForm.tsx
// The "Pay" form: amount, date, method, reference, notes and many files (images / PDF).
import { FormEvent, useState } from 'react'
import { CalendarDays, IndianRupee, Paperclip, Upload, X } from 'lucide-react'
import { Field, fieldBase, inputBase } from '@/components/ui/formKit'
import {
  ExpenseRow, PayValues, PAY_MODES, FILE_TYPES, FILE_MAX_MB, FILE_MAX_FILES, inr, fmtDate, todayISO,
} from '@/lib/expensePaymentsApi'

export const PAY_FORM_ID = 'pay-form'

type Props = {
  expense: ExpenseRow
  saving: boolean
  error: string
  onSubmit: (values: PayValues, files: File[]) => void
}

export default function PayForm({ expense, saving, error, onSubmit }: Props) {
  const balance = Number(expense.balance_due) || 0

  const [amount, setAmount] = useState(balance > 0 ? String(balance) : '')
  const [paidOn, setPaidOn] = useState(todayISO())
  const [mode, setMode] = useState('cash')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [amountError, setAmountError] = useState('')
  const [fileError, setFileError] = useState('')

  const box = `${fieldBase} border-black/10`
  const paying = Number(amount) || 0
  const leftAfter = Math.max(Math.round((balance - paying) * 100) / 100, 0)

  function addFiles(list: FileList | null) {
    if (!list) return
    const next = [...files]
    for (const f of Array.from(list)) {
      if (!FILE_TYPES.includes(f.type)) { setFileError('Only PDF, JPG, PNG or WEBP files are allowed'); continue }
      if (f.size > FILE_MAX_MB * 1024 * 1024) { setFileError(`Each file must be ${FILE_MAX_MB} MB or smaller`); continue }
      if (next.length >= FILE_MAX_FILES) { setFileError(`Up to ${FILE_MAX_FILES} files`); break }
      next.push(f)
    }
    setFiles(next)
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!(paying > 0)) { setAmountError('Enter the amount you are paying'); return }
    if (paying > balance) { setAmountError(`Only ${inr(balance)} is left to pay`); return }
    setAmountError('')
    onSubmit({ amount: paying, paid_on: paidOn, mode, reference, notes }, files)
  }

  return (
    <form id={PAY_FORM_ID} onSubmit={handleSubmit} className="space-y-5 text-ink">
      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      {/* what is being paid */}
      <div className="rounded-2xl border border-black/10 bg-paper/60 p-4">
        <p className="text-sm font-semibold text-ink">
          {expense.category?.name || 'Expense'}
          {expense.vendor?.name ? <span className="font-normal text-gravel"> · {expense.vendor.name}</span> : null}
        </p>
        <p className="mt-0.5 text-xs text-gravel">
          {fmtDate(expense.expense_date)}
          {expense.vehicle?.plate_number ? ` · ${expense.vehicle.plate_number}` : ''}
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-xs text-gravel">Total</dt>
            <dd className="font-semibold tabular-nums">{inr(expense.amount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-gravel">Paid so far</dt>
            <dd className="font-semibold tabular-nums text-green-700">{inr(expense.paid_amount)}</dd>
          </div>
          <div>
            <dt className="text-xs text-gravel">Left to pay</dt>
            <dd className="font-semibold tabular-nums text-red-600">{inr(balance)}</dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount paying now" required>
          <div className={box}>
            <IndianRupee size={18} className="shrink-0 text-gravel" />
            <input
              type="number"
              step="0.01"
              min="0"
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => { setAmount(e.target.value); setAmountError('') }}
              placeholder="0.00"
              className={inputBase}
            />
            <button
              type="button"
              onClick={() => { setAmount(String(balance)); setAmountError('') }}
              className="shrink-0 rounded-md bg-signal/20 px-2 py-1 text-xs font-semibold text-ink hover:bg-signal/30"
            >
              Full
            </button>
          </div>
          {amountError && <p className="mt-1 text-xs text-red-600">{amountError}</p>}
          {!amountError && paying > 0 && paying <= balance && (
            <p className="mt-1 text-xs text-gravel">
              {leftAfter > 0 ? `${inr(leftAfter)} will still be left to pay.` : 'This clears the expense.'}
            </p>
          )}
        </Field>

        <Field label="Paid on" required>
          <div className={box}>
            <CalendarDays size={18} className="shrink-0 text-gravel" />
            <input
              type="date"
              required
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              className={inputBase}
            />
          </div>
        </Field>

        <Field label="Payment method">
          <div className={box}>
            <select value={mode} onChange={(e) => setMode(e.target.value)} className={inputBase}>
              {PAY_MODES.map((m) => (
                <option key={m} value={m}>{m.toUpperCase()}</option>
              ))}
            </select>
          </div>
        </Field>

        <Field label="Reference / UTR / cheque no." optional>
          <div className={box}>
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="Optional"
              className={inputBase}
            />
          </div>
        </Field>
      </div>

      <Field label="Notes" optional>
        <div className={`${fieldBase} items-start border-black/10`}>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything to remember about this payment"
            className={`${inputBase} resize-none`}
          />
        </div>
      </Field>

      {/* files */}
      <div>
        <span className="mb-2 block text-sm font-medium text-ink">
          Photos / PDF <span className="font-normal text-gravel">(optional, many allowed)</span>
        </span>
        <label
          className={`flex items-center gap-3 rounded-xl border border-dashed border-black/20 bg-white px-4 py-3 text-sm text-gravel transition ${
            saving ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-black/5'
          }`}
        >
          <Upload size={18} className="shrink-0" />
          <span className="min-w-0">
            Upload UPI screenshot, bank slip or bill photo
            <span className="block text-xs text-gravel/70">
              PDF, JPG, PNG, WEBP · max {FILE_MAX_MB} MB each · up to {FILE_MAX_FILES} files
            </span>
          </span>
          <input
            type="file"
            multiple
            disabled={saving}
            accept=".pdf,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => { setFileError(''); addFiles(e.target.files); e.target.value = '' }}
          />
        </label>

        {files.length > 0 && (
          <ul className="mt-2 space-y-1">
            {files.map((f, i) => (
              <li
                key={`${f.name}-${i}`}
                className="flex items-center justify-between gap-3 rounded-lg bg-signal/10 px-3 py-1.5 text-xs text-ink"
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <Paperclip size={13} className="shrink-0 text-gravel" />
                  <span className="truncate">{f.name}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  aria-label={`Remove ${f.name}`}
                  className="text-red-600"
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
      </div>
    </form>
  )
}