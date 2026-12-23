// Demo mode: the app runs on made-up data in the on-device database, signed in as a made-up user,
// with sync switched off, so screens can be checked without a real account or the live database.
//
// It only switches on in a local dev server started with NEXT_PUBLIC_DEMO=on (checked inline in
// lib/local/client.ts and session.ts, so the bundler can drop it). A production build
// (NODE_ENV=production) never runs it, whatever the env says, except on the gamified branch: there a
// build without NEXT_PUBLIC_SUPABASE_URL (a Vercel preview with no Supabase settings) runs in demo mode
// so the preview opens. With the settings present, the check folds away and sign-in works as usual.

export const DEMO_USER_ID = 'de300000-0000-4000-8000-000000000001'


export const demoSession = () => ({
  userId: DEMO_USER_ID,
  email: 'demo@example.invalid',
  username: 'demo',
  expiresAt: 0,
  user: { id: DEMO_USER_ID, email: 'demo@example.invalid', user_metadata: { username: 'demo' }, app_metadata: { provider: 'demo' } },
})
