// A first download cut short by the connection is not shown as an error. Run: npx tsx scripts/test-first-sync-cut.mts
import { cutShort } from '../lib/local/client'

let failures = 0
const check = (label: string, ok: boolean) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label)
}
// What the download throws: an Error with the table, and the server's code (empty when fetch itself failed).
const thrown = (message: string, code = '') => Object.assign(new Error(message), { code })

check('iOS app sent to the background ("Load failed")', cutShort(thrown('pets: TypeError: Load failed')))
check('Chrome lost the connection ("Failed to fetch")', cutShort(thrown('wallets: TypeError: Failed to fetch')))
check('Safari "network connection was lost"', cutShort(thrown('bills: The network connection was lost.')))
check('a raw supabase error object', cutShort({ message: 'TypeError: Load failed', code: '' }))
check('a server error with a code is a real error', !cutShort(thrown('pets: canceling statement due to statement timeout', '57014')))
check('a database that would not open is a real error', !cutShort(new Error('Invalid FS bundle size')))
check('an old deploy chunk is a real error', !cutShort(new Error('Loading chunk 265 failed.')))

if (failures) {
  console.log(`${failures} FAILED`)
  process.exit(1)
}
console.log('ALL PASSED')
