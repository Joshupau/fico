import type { PixelIconName } from '@/components/pet/pixel-icons'

export interface NavItem {
  label: string
  href: string
  icon: PixelIconName
  /** Extra route prefixes that keep this item highlighted. */
  alsoActiveFor?: string[]
}

/** Pages that live under Manage. They get a back arrow to /manage on small screens. */
export const MANAGE_ROUTES = ['/budgets', '/goals', '/bills', '/planned', '/wishlist', '/debts', '/investments', '/categories', '/rules', '/pay', '/statistics', '/profile', '/settings', '/pet', '/talents']

/** The four main destinations, shared by the bottom tab bar and the desktop top nav. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/dashboard', icon: 'home' },
  { label: 'Money', href: '/wallets', icon: 'pouch' },
  { label: 'Activity', href: '/transactions', icon: 'book' },
  { label: 'Manage', href: '/manage', icon: 'signpost', alsoActiveFor: MANAGE_ROUTES },
]

// Longer paths first: titles match by prefix.
export const PAGE_TITLES: Record<string, string> = {
  '/pet/battle': 'Battle',
  '/pet/world': 'Map',
  '/pet/dress': 'Dress up',
  '/pet/milestones': 'Trail',
  '/pet/friends': 'Friends',
  '/pet/den': 'Den',
  '/pet/stable': 'Stable',
  '/pet': 'Pet',
  '/talents': 'Talent tree',
  '/budgets': 'Budgets',
  '/goals': 'Goals',
  '/bills': 'Bills',
  '/planned': 'Planned',
  '/wishlist': 'Wishlist',
  '/debts': 'Debts & loans',
  '/investments': 'Investments',
  '/categories': 'Categories',
  '/rules': 'Rules',
  '/pay': 'Pay & taxes',
  '/statistics': 'Insights',
  '/settings': 'Settings',
  '/profile': 'Profile',
}

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(href + '/')

export const isNavItemActive = (item: NavItem, pathname: string) =>
  matches(pathname, item.href) || (item.alsoActiveFor ?? []).some((href) => matches(pathname, href))

/** Where the mobile back arrow goes: a fight met on the Map goes back there, the pet's own pages to the pet, the rest to Manage. */
export const backTarget = (pathname: string, search = ''): { href: string; label: string } =>
  (pathname === '/pet/battle' && new URLSearchParams(search).has('fight')) || pathname === '/pet/den' || pathname === '/pet/stable' ? { href: '/pet/world', label: 'Back to Map' } : pathname.startsWith('/pet/') ? { href: '/pet', label: 'Back to Pet' } : { href: '/manage', label: 'Back to Manage' }

export const isManageSubRoute = (pathname: string) => MANAGE_ROUTES.some((href) => matches(pathname, href))

export const getPageTitle = (pathname: string) => {
  const nav = NAV_ITEMS.find((item) => matches(pathname, item.href))
  if (nav) return nav.label
  const sub = Object.keys(PAGE_TITLES).find((href) => matches(pathname, href))
  return sub ? PAGE_TITLES[sub] : 'Fico'
}
