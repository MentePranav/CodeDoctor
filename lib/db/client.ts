/**
 * Database & Supabase Client Architecture Stub
 *
 * In Phase 1, real DB connections are deliberately not established, but the client
 * interface contract and RLS boundary patterns are established.
 */

export interface DatabaseStatus {
  isConfigured: boolean;
  status: "connected" | "not_configured" | "error";
  latencyMs?: number;
}

export async function checkDatabaseHealth(): Promise<DatabaseStatus> {
  const isConfigured = Boolean(process.env.DATABASE_URL || process.env.SUPABASE_URL);

  if (!isConfigured) {
    return {
      isConfigured: false,
      status: "not_configured",
    };
  }

  // Placeholder for future DB ping
  return {
    isConfigured: true,
    status: "not_configured",
  };
}
