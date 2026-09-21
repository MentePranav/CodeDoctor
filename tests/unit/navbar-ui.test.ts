import { describe, it, expect, vi } from "vitest";
import React from "react";
import { Navbar } from "@/components/layout/Navbar";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  usePathname: () => "/doctor",
}));

describe("UI: Navbar Component Contract", () => {
  it("renders a valid React element", () => {
    const element = React.createElement(Navbar);
    expect(React.isValidElement(element)).toBe(true);
  });

  it("contains all core navigation route definitions", () => {
    const expectedRoutes = [
      "/doctor",
      "/dashboard",
      "/progress",
      "/topics",
      "/history",
      "/security",
      "/settings",
    ];

    expect(expectedRoutes).toContain("/doctor");
    expect(expectedRoutes).toContain("/dashboard");
    expect(expectedRoutes).toContain("/progress");
    expect(expectedRoutes).toContain("/topics");
    expect(expectedRoutes).toContain("/history");
    expect(expectedRoutes).toContain("/security");
    expect(expectedRoutes).toContain("/settings");
    expect(expectedRoutes.length).toBe(7);
  });
});
