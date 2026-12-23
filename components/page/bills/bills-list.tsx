import { Bill, PaymentStatus } from '@/types/bill'
import { Button } from '@/components/ui/button'
import { Amount } from '@/components/ui/amount'
import { useHiddenOnOpen } from '@/hooks/use-amount-reveal'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  CalendarDays,
  RefreshCcw,
  Repeat,
  CircleCheck,
  CircleDashed,
  CircleAlert,
  Wallet,
  MoreVertical,
  Pencil,
  Trash2,
  TrendingUp,
  MinusCircle,
  CalendarCheck,
  ArchiveRestore,
} from 'lucide-react'
import { formatDate, formatDueDateLabel, getDaysFromToday, formatMoney } from '@/utils/formatter'
import { useSettingsStore } from '@/store/settings-store'
import { EnvelopeSprite } from '@/components/pet/pixel-sprites'
import { envelopeState } from '@/utils/pet-scene'

interface BillsListProps {
  bills: Bill[]
  isLoading?: boolean
  hasMore?: boolean
  isLoadingMore?: boolean
  onLoadMore?: () => void
  onMarkPaid: (id: string) => void
  onMarkUnpaid: (id: string) => void
  onEdit: (bill: Bill) => void
  onDelete: (bill: Bill) => void
  onUnarchive?: (bill: Bill) => void
  processingBillId?: string | null
  /** 'soonest' for bills still due, 'latest' for paid/received history. */
  order?: 'soonest' | 'latest'
  emptyTitle?: string
  emptyText?: string
}

const paymentBadgeStyles: Record<PaymentStatus, string> = {
  paid: 'bg-success/15 text-success border border-success/30',
  unpaid: 'bg-secondary text-foreground border border-border',
  overdue: 'bg-destructive/15 text-destructive border border-destructive/30',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  received: 'bg-success/15 text-success border border-success/30',
}

const paymentIcons: Record<PaymentStatus, React.ReactNode> = {
  paid: <CircleCheck className="w-3.5 h-3.5" />,
  unpaid: <CircleDashed className="w-3.5 h-3.5" />,
  overdue: <CircleAlert className="w-3.5 h-3.5" />,
  partial: <RefreshCcw className="w-3.5 h-3.5" />,
  received: <CircleCheck className="w-3.5 h-3.5" />,
}

const isSettledStatus = (status: Bill['paymentStatus']) => status === 'paid' || status === 'received'

// Unpaid bills and not-yet-received income come first, then settled ones; each group by due date.
const sortByDueDate = (items: Bill[], order: 'soonest' | 'latest'): Bill[] => {
  const direction = order === 'latest' ? -1 : 1
  return [...items].sort((left, right) => {
    const settledDiff = Number(isSettledStatus(left.paymentStatus)) - Number(isSettledStatus(right.paymentStatus))
    if (settledDiff !== 0) return settledDiff

    const leftTime = new Date(left.dueDate).getTime()
    const rightTime = new Date(right.dueDate).getTime()

    if (Number.isNaN(leftTime) && Number.isNaN(rightTime)) return 0
    if (Number.isNaN(leftTime)) return 1
    if (Number.isNaN(rightTime)) return -1

    return (leftTime - rightTime) * direction
  })
}

export function BillsList({
  bills,
  isLoading,
  hasMore,
  isLoadingMore,
  onLoadMore,
  onMarkPaid,
  onMarkUnpaid,
  onEdit,
  onDelete,
  onUnarchive,
  processingBillId,
  order = 'soonest',
  emptyTitle = 'No entries found',
  emptyText = 'Try adjusting your filters or create a new bill or income entry to get started.',
}: BillsListProps) {
  const { currency } = useSettingsStore()
  const hideAmountsOnOpen = useHiddenOnOpen()

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[...Array(6)].map((_, index) => (
          <div key={index} className="h-24 bg-card border border-border rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!bills.length) {
    return (
      <Card className="py-0">
        <CardContent className="p-12 text-center">
          <p className="text-lg font-semibold text-foreground">{emptyTitle}</p>
          <p className="text-sm text-muted-foreground mt-1">{emptyText}</p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {sortByDueDate(bills, order).map((bill) => {
        const dueDays = getDaysFromToday(bill.dueDate)
        const isIncome = bill.type === 'income'
        const isSettled = isSettledStatus(bill.paymentStatus)
        const isArchived = bill.status === 'archived'
        const isOverdue = !isSettled && typeof dueDays === 'number' && dueDays < 0
        const showMarkPaid = !isSettled
        // Solid only when it needs doing now (due within 3 days or late); otherwise quiet, so the urgent ones stand out (Von Restorff).
        const markUrgent = showMarkPaid && typeof dueDays === 'number' && dueDays <= 3
        const markActionLabel = isIncome ? (showMarkPaid ? 'Mark Received' : 'Mark Unreceived') : (showMarkPaid ? 'Mark Paid' : 'Mark Unpaid')
        const cardTone = isOverdue
          ? 'border-warning/40 bg-gradient-to-br from-warning/15 via-warning/6 to-transparent shadow-sm shadow-warning/10'
          : isIncome
            ? 'border-success/30 bg-gradient-to-br from-success/12 via-success/5 to-transparent'
            : 'border-destructive/20 bg-gradient-to-br from-destructive/8 via-destructive/4 to-transparent'
        const statusTone = isOverdue ? 'text-warning' : isIncome ? 'text-success' : 'text-destructive'
        const walletName = bill.wallet?.name || bill.walletId
        const envelope = envelopeState({ type: bill.type, settled: isSettled, dueDays: typeof dueDays === 'number' ? dueDays : null })
        const categoryName = bill.category?.name || bill.categoryId

        return (
          <Card
            key={bill.id}
            className={`py-0 border transition-ui hover:shadow-ios ${cardTone}`}
          >
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex min-w-0 items-start gap-3">
                {/* Each bill is an envelope: sealed while due, tilted forward when due within 3 days,
                    an amber tab when late, opened and stamped once paid; income carries a coin. */}
                <EnvelopeSprite
                  state={envelope}
                  className={`mt-0.5 h-10 w-auto shrink-0 ${envelope === 'soon' ? '-rotate-6 -translate-y-0.5' : ''} ${isSettled ? 'opacity-80' : ''}`}
                />
                <div className="space-y-3 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-base font-semibold text-foreground truncate">{bill.name}</p>
                    {isIncome && (
                      <Badge variant="outline" className="gap-1 border-success/40 text-success">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Income
                      </Badge>
                    )}
                    <Badge className={paymentBadgeStyles[bill.paymentStatus]}>
                      {paymentIcons[bill.paymentStatus]}
                      <span className="capitalize">{bill.paymentStatus}</span>
                    </Badge>
                    {bill.isRecurring && (
                      <Badge variant="outline" className="gap-1">
                        <Repeat className="w-3.5 h-3.5" />
                        {bill.recurringFrequency === 'biweekly' ? 'Every 2 weeks' : bill.recurringFrequency || 'Recurring'}
                      </Badge>
                    )}
                    {bill.status === 'archived' && <Badge variant="secondary">Archived</Badge>}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <CalendarDays className="w-4 h-4" />
                      <span>{bill.dueDate ? formatDate(bill.dueDate) : 'No due date'}</span>
                    </div>
                    <div className={`text-sm font-medium ${statusTone}`}>
                      {!bill.dueDate
                        ? 'No due date'
                        : isSettled
                          ? (isIncome ? 'Received' : 'Paid')
                          : formatDueDateLabel(bill.dueDate)}
                    </div>
                    {categoryName && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="inline-flex h-2 w-2 rounded-full bg-muted-foreground/60" />
                        <span>{categoryName}</span>
                      </div>
                    )}
                    {walletName && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Wallet className="w-4 h-4" />
                        <span>{walletName}</span>
                      </div>
                    )}
                    {bill.absenceDeduction != null && bill.absenceDeduction > 0 && (
                      <div className="flex items-center gap-1.5 text-warning">
                        <MinusCircle className="w-4 h-4" />
                        <span className="font-medium"><Amount value={bill.absenceDeduction} /> absence deduction</span>
                      </div>
                    )}
                    {bill.paidDate && (
                      <div className="flex items-center gap-1.5 text-success">
                        <CalendarCheck className="w-4 h-4" />
                        <span className="font-medium">{isIncome ? 'Received' : 'Paid'} {formatDate(bill.paidDate)}</span>
                      </div>
                    )}
                  </div>
                </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
                  <p className={`text-xl font-bold ${statusTone}`}>
                    <Amount value={bill.amount} />
                  </p>
                  <div className="flex items-center gap-2">
                    {isArchived ? (
                      <Button
                        variant="outline"
                        onClick={() => onUnarchive?.(bill)}
                        disabled={processingBillId === bill.id}
                        className="flex-1 gap-1.5 sm:min-w-28"
                      >
                        <ArchiveRestore className="w-4 h-4" />
                        {processingBillId === bill.id ? 'Saving...' : 'Unarchive'}
                      </Button>
                    ) : (
                      <Button
                        variant={markUrgent ? 'default' : 'outline'}
                        onClick={() => (showMarkPaid ? onMarkPaid(bill.id) : onMarkUnpaid(bill.id))}
                        disabled={processingBillId === bill.id}
                        className="flex-1 sm:min-w-28"
                      >
                        {processingBillId === bill.id ? 'Saving...' : markActionLabel}
                      </Button>
                    )}

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-9 w-9">
                          <MoreVertical className="w-4 h-4 text-muted-foreground" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => requestAnimationFrame(() => onEdit(bill))} className="gap-2">
                          <Pencil className="w-4 h-4" />
                          <span>Edit Details</span>
                        </DropdownMenuItem>
                        {isArchived ? (
                          <DropdownMenuItem onClick={() => onUnarchive?.(bill)} className="gap-2">
                            <ArchiveRestore className="w-4 h-4" />
                            <span>Unarchive</span>
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem
                            onClick={() => requestAnimationFrame(() => onDelete(bill))}
                            className="gap-2 text-destructive focus:text-destructive focus:bg-destructive/10"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Archive Bill</span>
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore}>
            {isLoadingMore ? 'Loading...' : 'Load More'}
          </Button>
        </div>
      )}
    </div>
  )
}
