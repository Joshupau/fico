import { createClient } from "@supabase/supabase-js";
import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { withOfflineSupport } from "@/lib/local/client";

// supabase-js defaults to browser localStorage for session persistence,
// which isn't reliably persistent inside a Capacitor WebView on iOS/Android.
// This adapter backs session storage with @capacitor/preferences on native
// builds and falls back to localStorage on web, behind the same async
// Storage interface supabase-js expects.
const capacitorPreferencesStorage = {
  getItem: async (key: string) => (await Preferences.get({ key })).value,
  setItem: async (key: string, value: string) => {
    await Preferences.set({ key, value });
  },
  removeItem: async (key: string) => {
    await Preferences.remove({ key });
  },
};

const webStorage = {
  getItem: async (key: string) =>
    typeof window === "undefined" ? null : window.localStorage.getItem(key),
  setItem: async (key: string, value: string) => {
    if (typeof window !== "undefined") window.localStorage.setItem(key, value);
  },
  removeItem: async (key: string) => {
    if (typeof window !== "undefined") window.localStorage.removeItem(key);
  },
};

// withOfflineSupport answers from/rpc calls from the on-device database (synced to Supabase in the
// background) and passes auth, storage and edge functions straight through. See lib/local/.
/**
 * The error a sign-in link came back with (say an expired or already used confirmation link), read
 * before supabase-js handles and clears the URL, so the callback page can say what went wrong.
 */
export const authRedirectError: string | null = (() => {
  if (typeof window === "undefined" || !window.location.pathname.startsWith("/auth/callback")) return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  new URLSearchParams(window.location.search).forEach((value, key) => {
    if (!params.has(key)) params.set(key, value);
  });
  if (!params.get("error") && !params.get("error_code")) return null;
  const code = params.get("error_code") ?? "";
  if (code === "otp_expired") return "This link has expired or was already used. Try signing in.";
  return params.get("error_description") || "That sign-in link didn't work. Please try again.";
})();

// A Vercel preview without the Supabase settings runs in demo mode (NEXT_PUBLIC_DEMO_FALLBACK, see
// next.config.js), so a placeholder address stands in here and is never called.
const client = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://demo.invalid',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'demo',
  {
    auth: {
      storage: Capacitor.isNativePlatform() ? capacitorPreferencesStorage : webStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: !Capacitor.isNativePlatform(),
    },
  },
);

export const supabase = withOfflineSupport(client);

/**
 * The same client without the on-device database: always asks the server. For screens that must stay
 * light, like the sign-in callback, which only needs one answer before it moves on.
 */
export const supabaseServer = client;
