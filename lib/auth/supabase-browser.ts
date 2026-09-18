import { createBrowserClient } from "@supabase/ssr";

/**
 * Creates a browser-side Supabase client instance using standard public environment variables.
 * Safe for execution in client components / browser runtimes.
 */
export function createSupabaseBrowserClient() {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    "https://placeholder-project.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}

/**
 * Initiates Google OAuth Sign-in flow via Supabase.
 */
export async function signInWithGoogle(redirectTo?: string) {
  const supabase = createSupabaseBrowserClient();
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const callbackUrl = `${origin}/auth/callback${redirectTo ? `?next=${encodeURIComponent(redirectTo)}` : ""}`;

  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: callbackUrl,
    },
  });
}

/**
 * Initiates Passwordless Email Magic Link / OTP Sign-in via Supabase.
 */
export async function signInWithEmail(email: string, redirectTo?: string) {
  const supabase = createSupabaseBrowserClient();
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const callbackUrl = `${origin}/auth/callback${redirectTo ? `?next=${encodeURIComponent(redirectTo)}` : ""}`;

  return supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: callbackUrl,
    },
  });
}

/**
 * Sends a Phone OTP verification code via Supabase.
 */
export async function signInWithPhone(phone: string) {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.signInWithOtp({
    phone,
  });
}

/**
 * Verifies Phone OTP token via Supabase.
 */
export async function verifyPhoneOtp(phone: string, token: string) {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.verifyOtp({
    phone,
    token,
    type: "sms",
  });
}

/**
 * Terminates the client-side authentication session via Supabase.
 */
export async function signOutClient() {
  const supabase = createSupabaseBrowserClient();
  return supabase.auth.signOut();
}
