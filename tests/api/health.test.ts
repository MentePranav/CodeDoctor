import { describe, it, expect } from "vitest";
import { GET } from "@/app/api/health/route";

describe("Health Check API Endpoint (/api/health)", () => {
  it("returns 200 OK with expected JSON structure", async () => {
    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body.status).toBe("ok");
    expect(body.app).toBeDefined();
    expect(body.app.name).toBe("CodeDoctor");
    expect(body.app.status).toBe("healthy");
    expect(body.dependencies).toBeDefined();
    expect(body.timestamp).toBeDefined();

    // Verify secrets or sensitive database connection strings are NOT exposed
    expect(JSON.stringify(body)).not.toContain("password");
    expect(JSON.stringify(body)).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(JSON.stringify(body)).not.toContain("AI_API_KEY");
  });

  it("accurately reports unconfigured database status without pretending healthy", async () => {
    const response = await GET();
    const body = await response.json();

    // In Phase 1 without live DB configured, it should report 'not_configured'
    expect(body.dependencies.database).toBe("not_configured");
  });
});
