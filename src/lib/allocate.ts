// lib/allocate.ts
//
// The ledger knows how much each customer still owes in total.
// This file spreads that number over the customer's bills the way Tally does:
// payments settle the OLDEST bills first, so what is still unpaid sits on the NEWEST bills.

export type BillStatus = 'paid' | 'part paid' | 'unpaid'

export type BillPay = {
  paid: number
  due: number
  status: BillStatus
}

type BillLike = {
  id: string
  bill_no: string
  sale_date: string
  customer_id: string | null
  total_amount: number | string
  received_amount?: number | string | null
  balance_due?: number | string | null
}

const r2 = (n: number) => Math.round(n * 100) / 100

export function statusFrom(total: number, due: number): BillStatus {
  if (total > 0 && due <= 0.005) return 'paid'
  if (due >= total - 0.005) return 'unpaid'
  return 'part paid'
}

/** Fallback: only what was entered on the bill itself (used when no ledger balance is known). */
export function perBill(s: BillLike): BillPay {
  const total = Number(s.total_amount) || 0
  const paid = Math.min(Number(s.received_amount) || 0, total)
  const due = r2(Math.max(total - paid, 0))
  return { paid: r2(paid), due, status: statusFrom(total, due) }
}

/**
 * balances = customer id -> ledger closing balance (positive = customer owes us, negative = paid in advance).
 * Returns bill id -> { paid, due, status }.
 * Customers without a known balance fall back to the per-bill figures.
 */
export function allocate(bills: BillLike[], balances: Record<string, number>): Record<string, BillPay> {
  const out: Record<string, BillPay> = {}

  const byCustomer = new Map<string, BillLike[]>()
  for (const s of bills) {
    if (!s.customer_id || balances[s.customer_id] == null) {
      out[s.id] = perBill(s)
      continue
    }
    const list = byCustomer.get(s.customer_id) ?? []
    list.push(s)
    byCustomer.set(s.customer_id, list)
  }

  byCustomer.forEach((list, customerId) => {
    // oldest first: date, then bill number (numeric when possible)
    list.sort((a, b) => {
      const d = String(a.sale_date).localeCompare(String(b.sale_date))
      if (d !== 0) return d
      const na = Number(a.bill_no)
      const nb = Number(b.bill_no)
      return Number.isFinite(na) && Number.isFinite(nb) ? na - nb : String(a.bill_no).localeCompare(String(b.bill_no))
    })

    let owed = Math.max(balances[customerId], 0) // what the customer still owes in total

    // walk from the NEWEST bill back: the unpaid money sits on the newest bills
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i]
      const total = Number(s.total_amount) || 0
      const due = r2(Math.min(owed, total))
      owed = r2(owed - due)
      out[s.id] = { paid: r2(total - due), due, status: statusFrom(total, due) }
    }
  })

  return out
}