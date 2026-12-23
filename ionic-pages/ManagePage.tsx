'use client'

import { IonPage, IonContent } from '@ionic/react'
import { Link } from 'react-router-dom'
import { ChevronRight } from '@/components/ui/icons'
import { useState } from 'react'
import { PixelIcon, type PixelIconName } from '@/components/pet/pixel-icons'
import { MyPet } from '@/components/pet/my-pet'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useBillSummary } from '@/queries/user/bill/bills'
import { useUser } from '@/store/auth-store'
import { isAdminEmail } from '@/lib/admin'

interface ManageItem {
  label: string
  href: string
  icon: PixelIconName
  description: string
  /** Tile colors for the icon. */
  tone: string
}

interface ManageGroup {
  title: string
  items: ManageItem[]
}

const MANAGE_GROUPS: ManageGroup[] = [
  // The pet is the heart of the gamified build, so it leads the list instead of closing it.
  {
    title: 'Your pet',
    items: [
      { label: 'Pet', href: '/pet', icon: 'egg', description: 'Level up, dress up and see your trophies', tone: 'bg-gold/15 text-gold' },
      { label: 'Talent tree', href: '/talents', icon: 'orb', description: 'Spend the points your daily quests earn on tracker perks', tone: 'bg-gold/15 text-gold' },
      { label: 'Map', href: '/pet/world', icon: 'signpost', description: 'Walk your pet through four lands', tone: 'bg-primary/10 text-primary' },
      { label: 'Battle', href: '/pet/battle', icon: 'shield', description: 'Collect cards and beat the money monsters', tone: 'bg-destructive/15 text-destructive' },
      { label: 'Trail', href: '/pet/milestones', icon: 'map', description: 'Every level, the clothes on the way, and your streak', tone: 'bg-success/15 text-success' },
      { label: 'Friends', href: '/pet/friends', icon: 'gift', description: 'See friends\u2019 pets, and invite one for a Friendship scarf', tone: 'bg-accent/15 text-accent' },
      { label: 'Most active', href: '/pet/ranks', icon: 'crown', description: 'Who used Fico on the most days. No money shown', tone: 'bg-gold/15 text-gold' },
    ],
  },
  {
    title: 'Plan',
    items: [
      { label: 'Budgets', href: '/budgets', icon: 'sack', description: 'Spending limits', tone: 'bg-primary/10 text-primary' },
      { label: 'Goals', href: '/goals', icon: 'nest', description: 'Save toward a target', tone: 'bg-success/15 text-success' },
      { label: 'With friends', href: '/together', icon: 'bridge', description: 'Save together, or plan and split a trip', tone: 'bg-accent/15 text-accent' },
      { label: 'Bills', href: '/bills', icon: 'envelope', description: 'What is due and when', tone: 'bg-warning/15 text-warning' },
      { label: 'Planned', href: '/planned', icon: 'calendar', description: 'One-offs you expect', tone: 'bg-accent/15 text-accent' },
      { label: 'Wishlist', href: '/wishlist', icon: 'gift', description: 'Things you want to buy', tone: 'bg-primary/10 text-primary' },
      { label: 'Debts & loans', href: '/debts', icon: 'bridge', description: 'Borrowed and lent', tone: 'bg-destructive/10 text-destructive' },
      { label: 'Investments', href: '/investments', icon: 'plant', description: 'How your money grows', tone: 'bg-success/15 text-success' },
      { label: 'Pay & taxes', href: '/pay', icon: 'scroll', description: '13th month, take-home, leave, freelancer tax', tone: 'bg-warning/15 text-warning' },
    ],
  },
  {
    title: 'Understand',
    items: [
      { label: 'Insights', href: '/statistics', icon: 'chart', description: 'Spending, money, bills and debts', tone: 'bg-accent/15 text-accent' },
      { label: 'Forecast', href: '/forecast', icon: 'orb', description: 'Future cash and past balances', tone: 'bg-primary/10 text-primary' },
    ],
  },
  {
    title: 'Set up',
    items: [
      { label: 'Categories', href: '/categories', icon: 'tag', description: 'Organize your spending', tone: 'bg-secondary text-foreground' },
      { label: 'Rules', href: '/rules', icon: 'wand', description: 'Sort transactions automatically', tone: 'bg-primary/10 text-primary' },
      { label: 'Settings', href: '/settings', icon: 'gear', description: 'Currency, privacy and look', tone: 'bg-secondary text-foreground' },
    ],
  },
]

/** The menu cursor stays on the last place opened, like the old handheld menus. */
let lastOpened = '/pet'

export default function ManagePage() {
  const [cursor, setCursor] = useState(lastOpened)
  const user = useUser()
  const { data: billSummary } = useBillSummary()
  const overdue = Number((billSummary?.data as any)?.overdueBills ?? 0)
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')

  const groups = isAdminEmail(user?.email)
    ? [
        ...MANAGE_GROUPS,
        {
          title: 'Admin',
          items: [{ label: 'Admin', href: '/admin', icon: 'shield' as const, description: 'Users and app traffic', tone: 'bg-primary/10 text-primary' }],
        },
      ]
    : MANAGE_GROUPS

  const badge = (href: string) => (href === '/bills' && overdue > 0 ? `${overdue} overdue` : null)

  return (
    <IonPage>
      <IonContent className="bg-background text-foreground">
        <main className="mx-auto max-w-3xl space-y-7 px-4 pb-10 pt-5 sm:px-6">
          {/* Profile */}
          <Link
            to="/profile"
            className="group relative block overflow-hidden rounded-3xl bg-primary p-5 text-white shadow-ios-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <div aria-hidden="true" className="absolute inset-0 opacity-[0.08] [background:repeating-linear-gradient(135deg,#fff_0_12px,transparent_12px_24px)]" />
            <div className="relative flex items-center gap-4">
              <UserAvatar user={user} className="size-16 text-2xl ring-2 ring-white/40" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading text-xl font-semibold">{fullName || user?.username || 'Your profile'}</p>
                <p className="truncate text-sm text-white/75">{user?.email}</p>
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold transition-colors group-hover:bg-white/25">
                  Edit profile and photo
                  <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
              <MyPet className="hidden h-24 w-24 shrink-0 sm:flex" label="" />
            </div>
          </Link>

          {groups.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <h2 className="mb-2.5 px-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{group.title}</h2>
              {/* One grouped list per section: shorter than tiles, still a 44px+ row to tap (Miller, Occam). */}
              <div className="divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card shadow-ios">
                {group.items.map(({ label, href, icon, description, tone }) => {
                  const chip = badge(href)
                  return (
                    <Link
                      key={href}
                      to={href}
                      onClick={() => {
                        lastOpened = href
                        setCursor(href)
                      }}
                      className="group flex min-h-14 items-center gap-3 py-2.5 pl-2 pr-4 transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span aria-hidden="true" className={`w-3 shrink-0 text-xs text-foreground ${cursor === href ? 'game-blink' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-active:opacity-100'}`}>
                        ▶
                      </span>
                      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                        <PixelIcon name={icon} className="h-6 w-6" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-heading text-lg font-semibold leading-tight text-foreground">{label}</span>
                        <span className="block truncate text-sm text-muted-foreground">{description}</span>
                      </span>
                      {chip && <span className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">{chip}</span>}
                    </Link>
                  )
                })}
              </div>
            </section>
          ))}
        </main>
      </IonContent>
    </IonPage>
  )
}
