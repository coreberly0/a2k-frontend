'use client'
// src/components/expenses/PaymentPanels.tsx
// Two side panels shared by the Expenses page and the To Pay page:
//   PayModal     - submit a payment (amount, date, method, notes, files)
//   HistoryModal - everything paid so far on one expense, with its files
import { useCallback, useEffect, useState } from 'react'
import { Banknote, History, Loader2, Paperclip, Trash2, X } from 'lucide-react'
import Modal from '@/components/ui/Modal'
import { FormActions } from '@/components/ui/formKit'
import PayForm, { PAY_FORM_ID } from '@/components/expenses/PayForm'
import StatusBadge from '@/components/expenses/StatusBadge'
import { ExpenseRow, PayValues, expensePaymentsApi, inr, fmtDate } from '@/lib/expensePaymentsApi'

/* ------------------------------ Pay ------------------------------ */

export function PayModal({
  expense,
  onClose,
  onDone,
}: {
  expense: ExpenseRow
  onClose: () => void
  /** called after a payment is saved. message is set when the files failed to upload. */
  onDone: (message: string) => void
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function submit(values: PayValues, files: File[]) {
    setSaving(true)
    setError('')
    try {
      const payment = await expensePaymentsApi.add(expense.id, values)

      let uploadError = ''
      if (files.length > 0) {
        try {
          await expensePaymentsApi.upload(expense.id, payment.id, files)
        } catch (e) {
          uploadError = e instanceof Error ? e.message : 'Upload failed'
        }
      }
      onDone(uploadError ? `Payment saved, but the files were not uploaded: ${uploadError}` : '')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the payment')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      title="Pay"
      description="Enter what you paid. You can pay in parts."
      icon={<Banknote size={20} />}
      tone="success"
      size="md"
      placement="right"
      onClose={() => !saving && onClose()}
      footer={<FormActions formId={PAY_FORM_ID} saving={saving} onCancel={onClose} label="Submit payment" />}
    >
      <PayForm expense={expense} saving={saving} error={error} onSubmit={submit} />
    </Modal>
  )
}

/* ---------------------------- History ---------------------------- */

export function HistoryModal({
  expenseId,
  admin,
  onClose,
  onChanged,
}: {
  expenseId: string
  admin: boolean
  onClose: () => void
  /** called after a payment or file is deleted, so the page behind can refresh */
  onChanged: () => void
}) {
  const [data, setData] = useState<ExpenseRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      setData(await expensePaymentsApi.get(expenseId))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load payments')
    } finally {
      setLoading(false)
    }
  }, [expenseId])

  useEffect(() => {
    load()
  }, [load])

  async function openFile(paymentId: string, fileId: string) {
    setError('')
    try {
      await expensePaymentsApi.openFile(expenseId, paymentId, fileId)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the file')
    }
  }

  async function removePayment(paymentId: string) {
    if (!window.confirm('Delete this payment? The balance will go back up.')) return
    setBusy(paymentId)
    try {
      await expensePaymentsApi.remove(expenseId, paymentId)
      await load()
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
    } finally {
      setBusy('')
    }
  }

  async function removeFile(paymentId: string, fileId: string) {
    setBusy(fileId)
    try {
      await expensePaymentsApi.removeFile(expenseId, paymentId, fileId)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
    } finally {
      setBusy('')
    }
  }

  const payments = [...(data?.payments ?? [])].sort((a, b) => String(b.paid_on).localeCompare(String(a.paid_on)))

  return (
    <Modal
      open
      title="Payment history"
      description={
        data
          ? `${data.category?.name || 'Expense'}${data.vendor?.name ? ` · ${data.vendor.name}` : ''} · ${fmtDate(data.expense_date)}`
          : undefined
      }
      icon={<History size={20} />}
      tone="default"
      size="md"
      placement="right"
      onClose={onClose}
    >
      {loading ? (
        <div className="grid place-items-center py-16 text-gravel">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : !data ? (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error || 'Not found'}
        </p>
      ) : (
        <div className="space-y-4 text-ink">
          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="rounded-2xl border border-black/10 bg-paper/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Summary</p>
              <StatusBadge status={data.status} />
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-3 text-sm">
              <div>
                <dt className="text-xs text-gravel">Total</dt>
                <dd className="font-semibold tabular-nums">{inr(data.amount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gravel">Paid</dt>
                <dd className="font-semibold tabular-nums text-green-700">{inr(data.paid_amount)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gravel">Left to pay</dt>
                <dd className="font-semibold tabular-nums text-red-600">{inr(data.balance_due)}</dd>
              </div>
            </dl>
            {data.notes && <p className="mt-3 border-t border-black/5 pt-3 text-xs text-gravel">Expense note: {data.notes}</p>}
          </div>

          {payments.length === 0 ? (
            <p className="rounded-xl bg-paper/70 px-4 py-8 text-center text-sm text-gravel">Nothing paid yet.</p>
          ) : (
            <ul className="space-y-3">
              {payments.map((p) => (
                <li key={p.id} className="rounded-2xl border border-black/10 bg-white p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-base font-bold tabular-nums text-ink">{inr(p.amount)}</p>
                      <p className="mt-0.5 text-xs text-gravel">
                        {fmtDate(p.paid_on)} · {String(p.mode || '').toUpperCase()}
                        {p.reference ? ` · Ref ${p.reference}` : ''}
                      </p>
                    </div>
                    {admin && (
                      <button
                        type="button"
                        onClick={() => removePayment(p.id)}
                        disabled={busy === p.id}
                        aria-label="Delete payment"
                        className="rounded-lg p-2 text-gravel transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                      >
                        {busy === p.id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                      </button>
                    )}
                  </div>

                  {p.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{p.notes}</p>}

                  {(p.files?.length ?? 0) > 0 && (
                    <ul className="mt-3 space-y-1">
                      {p.files!.map((f) => (
                        <li
                          key={f.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-paper/70 px-3 py-1.5 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => openFile(p.id, f.id)}
                            className="flex min-w-0 items-center gap-1.5 text-left hover:underline"
                          >
                            <Paperclip size={13} className="shrink-0 text-gravel" />
                            <span className="truncate">{f.file_name}</span>
                          </button>
                          {admin && (
                            <button
                              type="button"
                              onClick={() => removeFile(p.id, f.id)}
                              disabled={busy === f.id}
                              aria-label={`Remove ${f.file_name}`}
                              className="text-red-600 disabled:opacity-50"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  )
}