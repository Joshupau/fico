// Update bar curve. Run: npx tsx scripts/test-update-progress.mts
import { CRAWL_CAP, FINISH_MS, MIN_CRAWL_MS, crawlProgress, finishProgress } from '../utils/update-progress'

let failures = 0
const check = (label: string, ok: boolean, extra?: unknown) => {
  if (!ok) failures++
  console.log(ok ? 'ok  ' : 'FAIL', label, ok ? '' : JSON.stringify(extra))
}

check('crawl starts at 0', crawlProgress(0) === 0)
check('crawl is slow: under 15% after the minimum wait', crawlProgress(MIN_CRAWL_MS) < 15, crawlProgress(MIN_CRAWL_MS))
check('crawl keeps moving', crawlProgress(2000) > crawlProgress(1000))
check('crawl never reaches its cap, even after a minute', crawlProgress(60_000) < CRAWL_CAP + 1e-9 && crawlProgress(60_000) <= CRAWL_CAP)
check('crawl never says 100', crawlProgress(10 ** 9) < 100)
check('finish starts where the crawl left off', finishProgress(20, 0) === 20)
check('finish is exactly 100 at the end', finishProgress(20, FINISH_MS) === 100)
check('finish stays 100 after the end', finishProgress(20, FINISH_MS * 3) === 100)
check('finish is under 100 just before the end', finishProgress(20, FINISH_MS - 1) < 100)
const firstHalf = finishProgress(20, FINISH_MS / 2) - 20
const secondHalf = 100 - finishProgress(20, FINISH_MS / 2)
check('finish speeds up (second half covers more)', secondHalf > firstHalf * 3, { firstHalf, secondHalf })
let prev = -1
let rising = true
for (let t = 0; t <= FINISH_MS; t += 10) {
  const v = finishProgress(12, t)
  if (v < prev) rising = false
  prev = v
}
check('finish never goes backwards', rising)

if (failures) {
  console.error(`${failures} update progress check(s) failed`)
  process.exit(1)
}
console.log('update progress: all checks passed')
