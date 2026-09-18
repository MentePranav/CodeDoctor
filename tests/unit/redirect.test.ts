import { describe, it, expect } from "vitest";
import { getSafeRedirectUrl } from "@/lib/auth/redirect";

describe("Open-Redirect Security Defense (getSafeRedirectUrl)", () => {
  it("allows safe relative internal routes", () => {
    expect(getSafeRedirectUrl("/dashboard")).toBe("/dashboard");
    expect(getSafeRedirectUrl("/doctor")).toBe("/doctor");
    expect(getSafeRedirectUrl("/history?filter=syntax")).toBe("/history?filter=syntax");
    expect(getSafeRedirectUrl("/progress")).toBe("/progress");
  });

  it("blocks external absolute URLs and defaults to /dashboard", () => {
    expect(getSafeRedirectUrl("https://evil-attacker.com")).toBe("/dashboard");
    expect(getSafeRedirectUrl("http://evil-attacker.com/steal-token")).toBe("/dashboard");
  });

  it("blocks protocol-relative URLs (//attacker.com) and defaults to /dashboard", () => {
    expect(getSafeRedirectUrl("//evil-attacker.com")).toBe("/dashboard");
    expect(getSafeRedirectUrl("/\\evil-attacker.com")).toBe("/dashboard");
  });

  it("blocks javascript and data scheme URIs", () => {
    expect(getSafeRedirectUrl("javascript:alert(document.cookie)")).toBe("/dashboard");
    expect(getSafeRedirectUrl("/javascript:alert(1)")).toBe("/dashboard");
    expect(getSafeRedirectUrl("data:text/html;base64,...")).toBe("/dashboard");
  });

  it("handles null, undefined, or empty inputs by returning fallback", () => {
    expect(getSafeRedirectUrl(null)).toBe("/dashboard");
    expect(getSafeRedirectUrl(undefined)).toBe("/dashboard");
    expect(getSafeRedirectUrl("")).toBe("/dashboard");
    expect(getSafeRedirectUrl("", "/doctor")).toBe("/doctor");
  });
});
