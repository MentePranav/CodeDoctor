/**
 * CodeDoctor Security & Isolation Types
 *
 * Defines domain models for security principals, audit events, sanitized error envelopes,
 * and the Phase 13 Security Center status registry.
 */

export interface SecurityPrincipal {
  userId: string;
  role: "student" | "educator" | "admin";
  isAuthenticated: boolean;
  ipAddress?: string;
  userAgent?: string;
}

export interface SecurityPolicyRule {
  resource: "submission" | "diagnosis" | "hint" | "mastery" | "profile";
  action: "create" | "read" | "update" | "delete";
  ownerId: string;
  requestedBy: SecurityPrincipal;
}

export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  status: "granted" | "denied" | "error";
  details?: Record<string, unknown>;
}

export interface SanitizedErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

/**
 * Verification levels indicating the depth of validation for a security control.
 *
 * Crucial Rule: A control being IMPLEMENTED does NOT mean it is LIVE_VERIFIED.
 */
export type VerificationLevel =
  | "IMPLEMENTED"
  | "STATICALLY_VERIFIED"
  | "CONFIG_VERIFIED"
  | "TEST_VERIFIED"
  | "APPLICATION_VERIFIED"
  | "LIVE_VERIFIED"
  | "NOT_VERIFIED"
  | "BLOCKED";

export type SecurityControlCategory =
  | "account_security"
  | "data_isolation"
  | "execution_sandbox"
  | "api_security"
  | "ai_boundary"
  | "infrastructure";

export type SecurityControlStatus =
  | "PASS"
  | "CONFIGURED"
  | "NOT_VERIFIED"
  | "BLOCKED"
  | "WARNING";

export interface SecurityControlItem {
  id: string;
  category: SecurityControlCategory;
  name: string;
  status: SecurityControlStatus;
  verificationLevel: VerificationLevel;
  description: string;
  notes?: string;
  lastChecked: string;
}

export interface EnvironmentLimitation {
  id: string;
  name: string;
  status: "BLOCKED" | "NOT_CONFIGURED";
  impact: string;
  mitigation: string;
}

export interface SecurityCenterSummary {
  total: number;
  pass: number;
  configured: number;
  blocked: number;
  notVerified: number;
  warning: number;
}

export interface SecurityCenterState {
  generatedAt: string;
  environment: {
    platform: string;
    isDockerAvailable: boolean;
    isRemoteSupabaseConfigured: boolean;
    isDemoMode?: boolean;
  };

  limitations: EnvironmentLimitation[];
  controls: SecurityControlItem[];
  summary: SecurityCenterSummary;
}
