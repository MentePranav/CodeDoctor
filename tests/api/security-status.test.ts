import { describe, it, expect } from "vitest";
import { GET } from "@/app/api/security/status/route";

describe("GET /api/security/status", () => {
  it("returns 200 with sanitized security posture state", async () => {
    const response = await GET();
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);
    expect(json.data).toBeDefined();
    expect(json.data.controls).toBeInstanceOf(Array);
    expect(json.data.limitations).toBeInstanceOf(Array);
    expect(json.data.summary).toBeDefined();
    expect(json.data.summary.total).toBeGreaterThan(10);
  });

  it("does not leak secrets, API keys, or private URLs in the API response", async () => {
    const response = await GET();
    const rawBody = await response.text();

    expect(rawBody).not.toContain("AIzaSy");
    expect(rawBody).not.toContain("sbp_");
    expect(rawBody).not.toContain("service_role");
    expect(rawBody).not.toContain("postgres://");
    expect(rawBody).not.toContain("postgresql://");
  });
});
