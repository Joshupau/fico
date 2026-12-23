'use client'

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { format } from 'date-fns'
import { ArrowRight } from '@/components/ui/icons'
import { FormSheet } from '@/components/ui/form-sheet'
import { useDeleteWallet, useMergeWallets, useWalletMergePreview } from '@/queries/user/wallet/wallets'
import { formatMoney } from '@/utils/formatter'

export type MergeWallet = { id: string; name: string; type: string; balance: number; currency: string; status: string }

const isCard = (w: MergeWallet) => w.type === 'credit_card'

interface MergeWalletSheetProps {
  source: MergeWallet | null
  wallets: MergeWallet[]
  onClose: () => void
}

/**
 * Merge one wallet into another: moves its transactions and links, shows the target's balance
 * before and after, and lists moved entries that look like ones the target already has. Those are
 * tagged "possible duplicate" so they can be checked later; nothing is dropped.
 */
export function MergeWalletSheet({ source, wallets, onClose }: MergeWalletSheetProps) {
  const targets = useMemo(
    () =>
      source
        ? wallets.filter(
            (w) => w.id !== source.id && w.status !== 'archived' && w.currency.toUpperCase() === source.currency.toUpperCase() && isCard(w) === isCard(source)
          )
        : [],
    [source, wallets]
  )
  const [targetId, setTargetId] = useState('')
  const [keepLeftover, setKeepLeftover] = useState(false)

  useEffect(() => {
    setTargetId(targets[0]?.id ?? '')
    setKeepLeftover(false)
  }, [source?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const args = source && targetId ? { sourceId: source.id, targetId, keepLeftover } : null
  const { data: preview, error, isFetching } = useWalletMergePreview(args)
  const { mutate: merge, isPending } = useMergeWallets()
  const money = (n: number) => formatMoney(Number(n), source?.currency ?? 'PHP', false)

  const submit = () => {
    if (!args || !preview) return
    merge(args, {
      onSuccess: (done) => {
        const dupes = done.possibleDuplicates.length
        toast.success(
          dupes
            ? `Merged into ${done.target.name}. ${dupes} possible duplicate${dupes === 1 ? '' : 's'} tagged for review.`
            : `Merged into ${done.target.name}.`
        )
        onClose()
      },
    })
  }

  return (
    <FormSheet
      open={!!source}
      onClose={onClose}
      title={`Merge ${source?.name ?? ''}`}
      description="Move this wallet's transactions into another wallet, then remove it."
      submitLabel={preview ? `Merge into ${preview.target.name}` : 'Merge'}
      onSubmit={submit}
      busy={isPending}
      submitDisabled={!preview || isFetching || !!error}
    >
      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          There's no other active {source && isCard(source) ? 'credit card' : 'wallet'} in {source?.currency.toUpperCase()} to merge into.
        </p>
      ) : (
        <>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Merge into</span>
            <select
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="h-12 w-full rounded-2xl border border-border bg-background px-3 text-base"
            >
              {targets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>

          {error ? (
            <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm text-destructive">
              {(error as Error).message}
            </p>
          ) : !preview ? (
            <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          ) : (
            <>
              <div className="rounded-2xl border border-border p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{preview.target.name} balance</p>
                <div className="mt-2 flex items-center gap-3 font-heading text-lg font-semibold tabular-nums">
                  <span>{money(preview.target.balanceBefore)}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-label="becomes" />
                  <span>{money(preview.target.balanceAfter)}</span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {preview.transactions === 0
                    ? `${preview.source.name} has no transactions to move.`
                    : `${preview.transactions} transaction${preview.transactions === 1 ? '' : 's'} move over.`}{' '}
                  {preview.source.name} is then removed.
                </p>
              </div>

              {Number(preview.leftover) !== 0 && (
                <label className="flex items-start gap-3 rounded-2xl border border-border p-4">
                  <input
                    type="checkbox"
                    checked={keepLeftover}
                    onChange={(e) => setKeepLeftover(e.target.checked)}
                    className="mt-1 size-5 accent-primary"
                  />
                  <span className="text-sm">
                    <span className="font-medium">Also add {money(preview.leftover)}</span>
                    <span className="block text-muted-foreground">
                      Money in {preview.source.name} that no transaction explains, like a starting balance. Leave this off if you already
                      counted it in {preview.target.name}.
                    </span>
                  </span>
                </label>
              )}

              {preview.possibleDuplicates.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    {preview.possibleDuplicates.length} possible duplicate{preview.possibleDuplicates.length === 1 ? '' : 's'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Same amount within 2 days of an entry {preview.target.name} already has. They move too, tagged "possible duplicate" so
                    you can check them.
                  </p>
                  <ul className="divide-y divide-border rounded-2xl border border-border">
                    {preview.possibleDuplicates.slice(0, 20).map((d) => (
                      <li key={d.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                        <span className="min-w-0">
                          <span className="block truncate">{d.description || d.type}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {format(new Date(d.date), 'MMM d')} · matches “{d.matchDescription || d.type}” on {format(new Date(d.matchDate), 'MMM d')}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums">{money(d.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </>
      )}
    </FormSheet>
  )
}

interface DeleteWalletSheetProps {
  wallet: MergeWallet | null
  onClose: () => void
  /** Called when the wallet still has transactions, so the page can offer a merge. */
  onNeedsMerge: (wallet: MergeWallet) => void
}

/** Deletes a wallet that nothing points at. The database refuses otherwise and says why. */
export function DeleteWalletSheet({ wallet, onClose, onNeedsMerge }: DeleteWalletSheetProps) {
  const { mutate: remove, isPending } = useDeleteWallet()
  const submit = () => {
    if (!wallet) return
    remove(wallet.id, {
      onSuccess: () => {
        toast.success(`${wallet.name} deleted.`)
        onClose()
      },
      onError: (err) => {
        if (/merge/i.test((err as Error).message)) onNeedsMerge(wallet)
      },
    })
  }
  return (
    <FormSheet
      open={!!wallet}
      onClose={onClose}
      title={`Delete ${wallet?.name ?? ''}?`}
      description="Permanently delete this wallet."
      submitLabel="Delete wallet"
      onSubmit={submit}
      busy={isPending}
    >
      <p className="text-sm text-muted-foreground">
        This removes {wallet?.name} for good, along with its balance of{' '}
        <span className="font-medium text-foreground tabular-nums">{wallet ? formatMoney(Number(wallet.balance), wallet.currency, false) : ''}</span>.
        It only works for a wallet with no transactions. If it has some, you'll be asked to merge it instead.
      </p>
    </FormSheet>
  )
}
