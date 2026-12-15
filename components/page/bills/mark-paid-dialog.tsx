'use client'

import { useState, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { ConfirmSheet } from '@/components/ui/confirm-sheet'
import { Bill } from '@/types/bill'
import { useSettingsStore } from '@/store/settings-store'
import { formatMoney } from '@/utils/formatter'

interface MarkPaidDialogProps {
  open: boolean
  bill: Bill | null
  onOpenChange: (open: boolean) => void
  onConfirm: (id: string, paidDate: string, paidAmount: number) => void
  isProcessing?: boolean
}

export function MarkPaidDialog({ open, bill, onOpenChange, onConfirm, isProcessing }: MarkPaidDialogProps) {
  const [paidDate, setPaidDate] = useState(new Date().toISOString().split('T')[0])
  const [amountInput, setAmountInput] = useState('')
  const { currency, hideAmountsOnOpen } = useSettingsStore()

  useEffect(() => {
    if (open && bill) {
      setPaidDate(new Date().toISOString().split('T')[0])
      // Start from what was planned (less any absence saved on older bills), so a normal
      // payday is still one tap; change it when the payslip says otherwise.
      const planned = Math.max(0, bill.amount - (bill.absenceDeduction ?? 0))
      setAmountInput(String(Math.round(planned * 100) / 100))
    }
  }, [open, bill])

  if (!bill) return null

  const isIncome = bill.type === 'income'
  const actionLabel = isIncome ? 'Mark as Received' : 'Mark as Paid'
  const dateLabel = isIncome ? 'Date Received' : 'Date Paid'
  const amountLabel = isIncome ? 'Amount Received' : 'Amount Paid'

  const paidAmount = Number.parseFloat(amountInput)
  const amountValid = Number.isFinite(paidAmount) && paidAmount > 0
  const difference = amountValid ? Math.round((paidAmount - bill.amount) * 100) / 100 : 0

  const handleConfirm = () => {
    if (!paidDate || !amountValid) return
    onConfirm(bill.id, paidDate, Math.round(paidAmount * 100) / 100)
  }

  return (
    <ConfirmSheet
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={handleConfirm}
      variant="success"
      title={actionLabel}
      description={`Enter the date and how much was ${isIncome ? 'received' : 'paid'}.`}
      confirmLabel={actionLabel}
      confirmingLabel="Saving..."
      isConfirming={isProcessing}
      confirmDisabled={!paidDate || !amountValid}
    >
      <div className="space-y-2 rounded-2xl border border-border bg-secondary/20 p-4">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Name</span>
          <span className="max-w-[200px] truncate font-semibold text-foreground">{bill.name}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Planned</span>
          <span className="font-bold text-foreground">{formatMoney(bill.amount, currency, hideAmountsOnOpen)}</span>
        </div>
        {bill.absenceDeduction != null && bill.absenceDeduction > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Absence Deduction</span>
            <span className="font-semibold text-warning">{formatMoney(bill.absenceDeduction, currency, hideAmountsOnOpen)}</span>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="paidDate" className="text-sm font-semibold text-foreground">
          {dateLabel} <span className="text-destructive">*</span>
        </label>
        <Input
          id="paidDate"
          type="date"
          value={paidDate}
          max={new Date().toISOString().split('T')[0]}
          onChange={(e) => setPaidDate(e.target.value)}
          className="block w-full min-w-0 max-w-full appearance-none bg-secondary/30"
        />
        <p className="text-xs text-muted-foreground">
          Defaults to today. Change this if you paid earlier and are registering it now.
        </p>
      </div>

      <div className="space-y-2 pb-2">
        <label htmlFor="paidAmount" className="text-sm font-semibold text-foreground">
          {amountLabel} <span className="text-destructive">*</span>
        </label>
        <div className="relative">
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-semibold">{currency}</span>
          <Input
            id="paidAmount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            className="pl-14 bg-secondary/30"
          />
        </div>
        {amountValid && difference !== 0 ? (
          <p className={`text-xs font-medium ${difference > 0 === isIncome ? 'text-success' : 'text-warning'}`}>
            {formatMoney(Math.abs(difference), currency, hideAmountsOnOpen)} {difference > 0 ? 'more' : 'less'} than planned
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            {isIncome
              ? 'Change this if your pay was different, like 13th month pay, overtime or an absence.'
              : 'Change this if you paid a different amount.'}
          </p>
        )}
      </div>
    </ConfirmSheet>
  )
}
