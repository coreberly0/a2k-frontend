'use client'
// src/app/(app)/to-pay/page.tsx
// Everything you still have to pay (and what you have already paid).
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, Banknote, History, Loader2, Receipt, IndianRupee, CalendarDays, X, Wallet } from 'lucide-react'
import { getUser, isAdmin } from '@/lib/auth'
import { ExpenseRow, expensePaymentsApi, inr, fmtDate } from '@/lib/expensePaymentsApi'
import StatusBadge from '@/components/expenses/StatusBadge'
import { PayModal, HistoryModal } from '@/components/expenses/PaymentPanels'

type Tab = 'due' | 'paid' | 'all'

const TABS: { key: Tab; label: string }[] = [
  { key: 'due', label: 'To pay' },
  { key: 'paid', label: 'Paid' },
  { key: 'all', label: 'All' },
]

export default function ToPayPage() {
  const [rows, setRows] = useState<ExpenseRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [admin, setAdmin] = useState(false)

  const [tab, setTab] = useState<Tab>('due')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [search, setSearch] = useState('')

  const [payFor, setPayFor] = useState<ExpenseRow | null>(null)
  const [historyFor, setHistoryFor] = useState<string | null>(null)

  useEffect(() => {
    setAdmin(isAdmin(getUser()))
  }, [])

  const load = useCallback(async () => {
    try {
      setError('')
      setRows(
        await expensePaymentsApi.list({
          status: tab === 'all' ? undefined : tab,
          from,
          to,
        })
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [tab, from, to])

  useEffect(() => {
    setLoading(true)
    load()
  }, [load])

  // search runs on the rows already loaded
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((e) =>
      [e.category?.name, e.vehicle?.plate_number, e.driver?.full_name, e.vendor?.name].some((v) =>
        String(v ?? '').toLowerCase().includes(q)
      )
    )
  }, [rows, search])

  const totals = useMemo(
    () => ({
      amount: shown.reduce((s, e) => s + Number(e.amount || 0), 0),
      paid: shown.reduce((s, e) => s + Number(e.paid_amount || 0), 0),
      balance: shown.reduce((s, e) => s + Number(e.balance_due || 0), 0),
    }),
    [shown]
  )

  const hasFilter = !!(from || to || search)
  function clearFilters() {
    setFrom('')
    setTo('')
    setSearch('')
  }

  const dateWrap =
    'flex items-center gap-2 rounded-xl border border-black/10 bg-paper/60 px-3 transition focus-within:border-signal focus-within:bg-white focus-within:ring-4 focus-within:ring-signal/20'
  const dateInput = 'bg-transparent py-2.5 text-sm text-ink outline-none'

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      {/* header */}
      <div>
        <h1 className="font-display text-3xl font-bold text-ink">To Pay</h1>
        <p className="mt-1 text-sm text-gravel">
          Bills waiting to be paid. Pay in full or in parts, and keep the receipts with each payment.
        </p>
      </div>

      {/* summary cards (they follow the tab and filters) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white p-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-signal/20 text-ink">
            <Receipt size={22} />
          </span>
          <div>
            <p className="text-2xl font-bold leading-none text-ink">{shown.length}</p>
            <p className="mt-1 text-xs text-gravel">Bills</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white p-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink text-signal">
            <IndianRupee size={22} />
          </span>
          <div>
            <p className="text-2xl font-bold leading-none text-red-600">{inr(totals.balance)}</p>
            <p className="mt-1 text-xs text-gravel">Left to pay</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-black/5 bg-white p-4">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-green-100 text-green-800">
            <Wallet size={22} />
          </span>
          <div>
            <p className="text-2xl font-bold leading-none text-green-700">{inr(totals.paid)}</p>
            <p className="mt-1 text-xs text-gravel">Paid so far</p>
          </div>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
        {/* tabs + filters */}
        <div className="space-y-3 border-b border-black/5 p-4">
          <div className="inline-flex rounded-xl bg-paper/70 p-1">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                  tab === t.key ? 'bg-ink text-signal shadow-sm' : 'text-gravel hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className={`${dateWrap} min-w-[220px] flex-1 sm:max-w-xs`}>
              <Search size={18} className="shrink-0 text-gravel" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search category, vendor, vehicle, driver"
                className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-gravel/60"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className={dateWrap}>
                <CalendarDays size={18} className="shrink-0 text-gravel" />
                <span className="text-xs text-gravel">From</span>
                <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className={dateInput} />
              </div>
              <div className={dateWrap}>
                <CalendarDays size={18} className="shrink-0 text-gravel" />
                <span className="text-xs text-gravel">To</span>
                <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={dateInput} />
              </div>
              {hasFilter && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-sm font-medium text-gravel transition hover:bg-black/5 hover:text-ink"
                >
                  <X size={16} /> Clear
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-paper/70 text-xs font-semibold text-gravel">
              <tr>
                <th className="w-16 px-4 py-3">S.No</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-black/5">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center text-gravel">
                    <Loader2 className="mx-auto animate-spin" size={22} />
                  </td>
                </tr>
              ) : shown.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center">
                    <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-paper text-gravel">
                      <Receipt size={22} />
                    </span>
                    <p className="font-medium text-ink">
                      {hasFilter
                        ? 'Nothing matches your filters'
                        : tab === 'due'
                          ? 'Nothing to pay. All clear!'
                          : tab === 'paid'
                            ? 'No paid expenses yet'
                            : 'No expenses yet'}
                    </p>
                  </td>
                </tr>
              ) : (
                shown.map((e, i) => (
                  <tr key={e.id} className="transition hover:bg-paper/50">
                    <td className="px-4 py-3.5 font-medium text-gravel">{i + 1}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-gravel">{fmtDate(e.expense_date)}</td>
                    <td className="px-4 py-3.5">
                      {e.category?.name ? (
                        <span className="inline-block rounded-full bg-signal/20 px-2.5 py-1 text-xs font-semibold text-ink">
                          {e.category.name}
                        </span>
                      ) : (
                        <span className="text-gravel">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink">{e.vendor?.name || '-'}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-gravel">{e.vehicle?.plate_number || '-'}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-ink">{inr(e.amount)}</td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-green-700">{inr(e.paid_amount)}</td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-red-600">
                      {Number(e.balance_due) > 0 ? inr(e.balance_due) : <span className="text-gravel">-</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={e.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-1">
                        {e.status !== 'paid' && (
                          <button
                            onClick={() => setPayFor(e)}
                            className="flex items-center gap-1.5 rounded-lg bg-signal px-3 py-1.5 text-xs font-semibold text-ink transition hover:brightness-95"
                          >
                            <Banknote size={15} /> Pay
                          </button>
                        )}
                        <button
                          onClick={() => setHistoryFor(e.id)}
                          aria-label="Payment history"
                          title="Payment history"
                          className="rounded-lg p-2 text-gravel transition hover:bg-black/5 hover:text-ink"
                        >
                          <History size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>

            {!loading && shown.length > 0 && (
              <tfoot>
                <tr className="border-t-2 border-ink/10 bg-paper/70 text-sm font-semibold text-ink">
                  <td colSpan={5} className="px-4 py-3.5 text-right text-gravel">Total</td>
                  <td className="px-4 py-3.5 text-right tabular-nums">{inr(totals.amount)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-green-700">{inr(totals.paid)}</td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-red-600">{inr(totals.balance)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {payFor && (
        <PayModal
          expense={payFor}
          onClose={() => setPayFor(null)}
          onDone={async (message) => {
            setPayFor(null)
            await load()
            if (message) setError(message)
          }}
        />
      )}

      {historyFor && (
        <HistoryModal
          expenseId={historyFor}
          admin={admin}
          onClose={() => setHistoryFor(null)}
          onChanged={load}
        />
      )}
    </div>
  )
}