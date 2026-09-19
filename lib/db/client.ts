import { createSupabaseServerClient } from "@/lib/auth/supabase-server";

export interface DatabaseStatus {
  isConfigured: boolean;
  status: "connected" | "not_configured" | "error";
  latencyMs?: number;
}

/**
 * Checks database connectivity securely without exposing connection strings or credentials.
 */
export async function checkDatabaseHealth(): Promise<DatabaseStatus> {
  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const isPlaceholder =
    !supabaseUrl ||
    supabaseUrl.includes("placeholder") ||
    supabaseUrl.includes("your-project.supabase.co");

  if (isPlaceholder) {
    return {
      isConfigured: false,
      status: "not_configured",
    };
  }

  const startTime = Date.now();

  try {
    const supabase = await createSupabaseServerClient();
    // Query public topics table count as a lightweight connectivity probe
    const { error } = await supabase.from("topics").select("count", { count: "exact", head: true });

    if (error) {
      return {
        isConfigured: true,
        status: "error",
      };
    }

    return {
      isConfigured: true,
      status: "connected",
      latencyMs: Date.now() - startTime,
    };
  } catch {
    return {
      isConfigured: true,
      status: "error",
    };
  }
}
