'use client'

import { Link, useLocation } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { PixelIcon } from '@/components/pet/pixel-icons'
import { NAV_ITEMS, isNavItemActive, type NavItem } from '@/components/nav/nav-items'

interface BottomTabBarProps {
  onAdd: () => void
}

function Tab({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isNavItemActive(item, pathname)
  return (
    <Link
      to={item.href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'group relative flex flex-1 flex-col items-center justify-center gap-0.5 pt-2 pb-1 text-[11px] font-medium',
        active ? 'text-primary' : 'text-muted-foreground'
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-0 h-1 w-8 bg-primary',
          active ? 'opacity-100' : 'opacity-0'
        )}
      />
      {/* Tabs switch many times a session, so the new tab shows at once; only the press is animated. */}
      <PixelIcon name={item.icon} className="h-6 w-6 transition-transform duration-(--dur-press) ease-[ease] group-active:scale-[0.95]" />
      <span>{item.label}</span>
    </Link>
  )
}

/**
 * Bottom navigation for <lg viewports: two tabs, a raised centre button for adding a
 * transaction, then two more tabs. Desktop keeps the top nav in navbar.tsx.
 */
export function BottomTabBar({ onAdd }: BottomTabBarProps) {
  const { pathname } = useLocation()
  const [first, second, third, fourth] = NAV_ITEMS

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-(--ink) bg-card pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
      aria-label="Primary"
    >
      <div className="mx-auto flex h-16 max-w-md items-stretch px-2">
        <Tab item={first} pathname={pathname} />
        <Tab item={second} pathname={pathname} />
        <div className="relative flex w-20 shrink-0 justify-center">
          <button
            type="button"
            onClick={onAdd}
            aria-label="Add transaction"
            className="absolute -top-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-ios-lg transition-transform duration-(--dur-press) ease-[ease] active:scale-[0.96]"
          >
            <PixelIcon name="plus" className="h-7 w-7" />
          </button>
        </div>
        <Tab item={third} pathname={pathname} />
        <Tab item={fourth} pathname={pathname} />
      </div>
    </nav>
  )
}
