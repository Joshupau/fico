'use client'

import { IonPage, IonContent } from '@ionic/react'
import { Link } from 'react-router-dom'
import { BarChart3, CalendarClock, ChevronRight, CreditCard, Egg, Gift, HandCoins, LineChart, Map as MapIcon, PieChart, PiggyBank, Receipt, Settings as SettingsIcon, ShieldCheck, Tag, TrendingUp, Wand2, type LucideIcon } from 'lucide-react'
import { MyPet } from '@/components/pet/my-pet'
import { UserAvatar } from '@/components/ui/user-avatar'
import { useBillSummary } from '@/queries/user/bill/bills'
import { useUser } from '@/store/auth-store'
import { isAdminEmail } from '@/lib/admin'

interface ManageItem {
  label: string
  href: string
  icon: LucideIcon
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
      { label: 'Pet', href: '/pet', icon: Egg, description: 'Level up, dress up and see your trophies', tone: 'bg-gold/15 text-gold' },
      { label: 'Trail', href: '/pet/milestones', icon: MapIcon, description: 'Every level, the clothes on the way, and your streak', tone: 'bg-success/15 text-success' },
    ],
  },
  {
    title: 'Plan',
    items: [
      { label: 'Budgets', href: '/budgets', icon: PieChart, description: 'Spending limits', tone: 'bg-primary/10 text-primary' },
      { label: 'Goals', href: '/goals', icon: PiggyBank, description: 'Save toward a target', tone: 'bg-success/15 text-success' },
      { label: 'Bills', href: '/bills', icon: CreditCard, description: 'What is due and when', tone: 'bg-warning/15 text-warning' },
      { label: 'Planned', href: '/planned', icon: CalendarClock, description: 'One-offs you expect', tone: 'bg-accent/15 text-accent' },
      { label: 'Wishlist', href: '/wishlist', icon: Gift, description: 'Things you want to buy', tone: 'bg-primary/10 text-primary' },
      { label: 'Debts & loans', href: '/debts', icon: HandCoins, description: 'Borrowed and lent', tone: 'bg-destructive/10 text-destructive' },
      { label: 'Investments', href: '/investments', icon: TrendingUp, description: 'How your money grows', tone: 'bg-success/15 text-success' },
      { label: 'Pay & taxes', href: '/pay', icon: Receipt, description: '13th month, take-home, leave, freelancer tax', tone: 'bg-warning/15 text-warning' },
    ],
  },
  {
    title: 'Understand',
    items: [
      { label: 'Insights', href: '/statistics', icon: BarChart3, description: 'Spending, money, bills and debts', tone: 'bg-accent/15 text-accent' },
      { label: 'Forecast', href: '/forecast', icon: LineChart, description: 'Future cash and past balances', tone: 'bg-primary/10 text-primary' },
    ],
  },
  {
    title: 'Set up',
    items: [
      { label: 'Categories', href: '/categories', icon: Tag, description: 'Organize your spending', tone: 'bg-secondary text-foreground' },
      { label: 'Rules', href: '/rules', icon: Wand2, description: 'Sort transactions automatically', tone: 'bg-primary/10 text-primary' },
      { label: 'Settings', href: '/settings', icon: SettingsIcon, description: 'Currency, privacy and look', tone: 'bg-secondary text-foreground' },
    ],
  },
]

export default function ManagePage() {
  const user = useUser()
  const { data: billSummary } = useBillSummary()
  const overdue = Number((billSummary?.data as any)?.overdueBills ?? 0)
  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(' ')

  const groups = isAdminEmail(user?.email)
    ? [
        ...MANAGE_GROUPS,
        {
          title: 'Admin',
          items: [{ label: 'Admin', href: '/admin', icon: ShieldCheck, description: 'Users and app traffic', tone: 'bg-primary/10 text-primary' }],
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
            className="group relative block overflow-hidden rounded-3xl bg-gradient-to-br from-primary to-[#004C99] p-5 text-white shadow-ios-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <svg viewBox="0 0 200 200" className="pointer-events-none absolute -bottom-12 -right-10 h-60 w-60 opacity-20" aria-hidden="true">
              <g transform="translate(120 110)">
                <circle r="70" fill="#00D9CC" />
                <circle r="48" fill="#0066CC" />
                <circle r="28" fill="#00D9CC" />
                <circle r="11" fill="#2ECC71" />
              </g>
            </svg>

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
                {group.items.map(({ label, href, icon: Icon, description, tone }) => {
                  const chip = badge(href)
                  return (
                    <Link
                      key={href}
                      to={href}
                      className="group flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-foreground">{label}</span>
                        <span className="block truncate text-sm text-muted-foreground">{description}</span>
                      </span>
                      {chip && <span className="shrink-0 rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">{chip}</span>}
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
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
