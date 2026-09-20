import { describe, it, expect } from "vitest";
import React from "react";
import { SecurityCenterView } from "@/components/security/SecurityCenterView";
import { getSecurityCenterState } from "@/lib/security/status-registry";

describe("UI: SecurityCenterView Component Contract", () => {
  const sampleState = getSecurityCenterState();

  it("creates a valid React element when rendered without props", () => {
    const element = React.createElement(SecurityCenterView, {});
    expect(React.isValidElement(element)).toBe(true);
  });

  it("creates a valid React element when rendered with initialState", () => {
    const element = React.createElement(SecurityCenterView, {
      initialState: sampleState,
    });
    expect(React.isValidElement(element)).toBe(true);
    expect(element.props.initialState).toBe(sampleState);
    expect(element.props.initialState?.controls.length).toBeGreaterThan(10);
    expect(element.props.initialState?.summary.total).toBe(sampleState.summary.total);
  });
});
