import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "fs";
import path from "path";

// Ensure .env.local is loaded during test execution even when NODE_ENV === 'test'
if (!process.env.TEST_SUPABASE_URL) {
  const envLocalPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envLocalPath)) {
    const content = fs.readFileSync(envLocalPath, "utf8");
    for (const line of content.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq !== -1) {
        const k = trimmed.substring(0, eq).trim();
        const v = trimmed.substring(eq + 1).trim();
        if (!process.env[k] && v) {
          process.env[k] = v;
        }
      }
    }
  }
}

export interface TestSupabaseConfig {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
}

/**
 * Detects if a real, dedicated Supabase development/test project is configured
 * via environment variables.
 */
export function getTestSupabaseConfig(): TestSupabaseConfig | null {
  // STRICT SAFETY RULE: Only use dedicated TEST_SUPABASE_* variables.
  // Never fall back to production NEXT_PUBLIC_SUPABASE_URL or DATABASE_URL.
  const url = process.env.TEST_SUPABASE_URL;
  const anonKey = process.env.TEST_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.TEST_SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceRoleKey) {
    return null;
  }

  // Reject placeholder values
  if (
    url.includes("placeholder") ||
    url.includes("your-project.supabase.co") ||
    anonKey.includes("placeholder") ||
    serviceRoleKey.includes("placeholder")
  ) {
    return null;
  }

  return {
    url,
    anonKey,
    serviceRoleKey,
  };
}

export function isRealSupabaseConfigured(): boolean {
  return getTestSupabaseConfig() !== null;
}

/**
 * Creates an administrative Service-Role client.
 * CAUTION: Service-role key bypasses RLS. Used exclusively for test setup & teardown.
 */
export function createTestAdminClient(): SupabaseClient {
  const config = getTestSupabaseConfig();
  if (!config) {
    throw new Error(
      "REAL SUPABASE INTEGRATION TESTS SKIPPED: test database configuration unavailable"
    );
  }

  return createClient(config.url, config.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Creates an unauthenticated client using the anon key to test anonymous access boundaries.
 */
export function createTestAnonymousClient(): SupabaseClient {
  const config = getTestSupabaseConfig();
  if (!config) {
    throw new Error(
      "REAL SUPABASE INTEGRATION TESTS SKIPPED: test database configuration unavailable"
    );
  }

  return createClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Creates a real Supabase Auth user and returns an authenticated client operating
 * strictly under that user's auth.uid() session (enforcing RLS).
 */
export async function createAuthenticatedTestClient(
  email: string,
  password = "TestPassword_123456!"
): Promise<{ client: SupabaseClient; userId: string }> {
  const config = getTestSupabaseConfig();
  if (!config) {
    throw new Error(
      "REAL SUPABASE INTEGRATION TESTS SKIPPED: test database configuration unavailable"
    );
  }

  const adminClient = createTestAdminClient();

  // Create user via Admin API
  const { data: userData, error: createError } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (createError || !userData.user) {
    throw new Error(`Failed to create test user (${email}): ${createError?.message}`);
  }

  const userId = userData.user.id;

  // Create standard client and authenticate as the user
  const userClient = createClient(config.url, config.anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  const { error: signInError } = await userClient.auth.signInWithPassword({
    email,
    password,
  });

  if (signInError) {
    throw new Error(`Failed to sign in test user (${email}): ${signInError.message}`);
  }

  return { client: userClient, userId };
}

/**
 * Safely deletes a test user and all related cascades via Admin API.
 */
export async function deleteTestUser(userId: string): Promise<void> {
  const config = getTestSupabaseConfig();
  if (!config) return;

  try {
    const adminClient = createTestAdminClient();
    await adminClient.auth.admin.deleteUser(userId);
  } catch (err) {
    console.warn(`[Cleanup Warning] Could not delete test user ${userId}:`, err);
  }
}
