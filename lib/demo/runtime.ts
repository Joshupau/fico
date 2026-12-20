import type { Runtime } from '../local/client'
import type { SyncEngine } from '../local/sync'

/**
 * Demo mode (lib/demo/demo.ts): the on-device database filled with made-up data the first time,
 * and no sync at all, so nothing is ever read from or sent to the server.
 */
export async function startDemoRuntime(userId: string, email: string | undefined, username: string | undefined, release: () => void): Promise<Runtime> {
  const [{ LocalDatabase }, { seedDemo }] = await Promise.all([import('../local/database'), import('./seed')])
  const local = await LocalDatabase.open({ userId, email, username })
  try {
    if ((await local.meta('last_pull_at')) === null) {
      await seedDemo(local.engine)
      // The demo money is in pesos, so show it in pesos (real users pick a currency at onboarding).
      const { useSettingsStore } = await import('../../store/settings-store')
      useSettingsStore.getState().setCurrency('PHP')
      await local.setMeta('last_pull_at', new Date().toISOString())
    }
  } catch (e) {
    await local.close().catch(() => {})
    release()
    throw e
  }
  const idle = async () => undefined
  const sync = { start: () => {}, stop: () => {}, request: idle, hydrate: idle, retry: idle, discard: idle, fullCheck: idle, queued: () => {}, details: async () => null } as unknown as SyncEngine
  return { local, sync, release }
}
