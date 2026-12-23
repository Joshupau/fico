// Demo mode: the app runs on made-up data in the on-device database, signed in as a made-up user,
// with sync switched off, so screens can be checked without a real account or the live database.
//
// It only switches on in a local dev server started with NEXT_PUBLIC_DEMO=on (checked inline in
// lib/local/client.ts and session.ts, so the bundler can drop it). A production build
// (NODE_ENV=production) never runs it, whatever the env says, with one exception: a Vercel preview built
// without the Supabase settings sets NEXT_PUBLIC_DEMO_FALLBACK=on (next.config.js) so its link opens on
// made-up data. The live site (VERCEL_ENV=production) and any build with the settings never get it.

export const DEMO_USER_ID = 'de300000-0000-4000-8000-000000000001'


export const demoSession = () => ({
  userId: DEMO_USER_ID,
  email: 'demo@example.invalid',
  username: 'demo',
  expiresAt: 0,
  user: { id: DEMO_USER_ID, email: 'demo@example.invalid', user_metadata: { username: 'demo' }, app_metadata: { provider: 'demo' } },
})
