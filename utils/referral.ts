// Invite links look like …/signup?ref=AB12CD34. The code is kept on the device until the person is
// signed in (email confirmation can take a while), then useSocialSync redeems it once.

const KEY = 'fico.referral'

/** Friend codes are 8 letters and digits; people may paste "fico-ab12 cd34". */
export const cleanCode = (raw: string) =>
  raw
    .replace(/^\s*fico[-\s]*/i, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
export const isCode = (raw: string) => /^[A-Z0-9]{8}$/.test(cleanCode(raw))
/** "AB12 CD34", easier to read out and type. */
export const showCode = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`

/** Keep the ?ref= code from the current address, if there is one. */
export function rememberReferral() {
  if (typeof window === 'undefined') return
  const ref = new URLSearchParams(window.location.search).get('ref')
  if (ref && isCode(ref)) window.localStorage.setItem(KEY, cleanCode(ref))
}

export const pendingReferral = () => (typeof window === 'undefined' ? null : window.localStorage.getItem(KEY))
export const clearReferral = () => {
  if (typeof window !== 'undefined') window.localStorage.removeItem(KEY)
}

/** The link to share. The phone app has no web address of its own, so it uses the site's. */
export function inviteLink(code: string): string | null {
  const site = process.env.NEXT_PUBLIC_SITE_URL || (typeof window !== 'undefined' && /^https?:/.test(window.location.origin) ? window.location.origin : '')
  return site ? `${site.replace(/\/$/, '')}/signup?ref=${code}` : null
}
