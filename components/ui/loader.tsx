import { PeacockMascot } from '@/components/peacock-mascot'

/** In-page loading state: a small animated Fico instead of a bare spinner. */
export default function Loader({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex items-center justify-center p-6">
      <PeacockMascot pose="happy" className="h-16 w-16" label="" />
    </div>
  )
}
