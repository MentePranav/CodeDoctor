"use client";

import React, { useEffect, useState } from "react";
import type {
  SecurityCenterState,
  SecurityControlCategory,
  SecurityControlStatus,
  VerificationLevel,
} from "@/types/security";

const CATEGORY_LABELS: Record<SecurityControlCategory, string> = {
  account_security: "Account Security",
  data_isolation: "Data Isolation",
  execution_sandbox: "Execution Sandbox",
  api_security: "API Security",
  ai_boundary: "AI Security Boundary",
  infrastructure: "Infrastructure & Secrets",
};

const STATUS_BADGE_STYLES: Record<SecurityControlStatus, { bg: string; text: string; border: string }> = {
  PASS: { bg: "bg-emerald-500/10", text: "text-emerald-400", border: "border-emerald-500/30" },
  CONFIGURED: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/30" },
  NOT_VERIFIED: { bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30" },
  BLOCKED: { bg: "bg-rose-500/10", text: "text-rose-400", border: "border-rose-500/30" },
  WARNING: { bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/30" },
};

const VERIFICATION_LEVEL_STYLES: Record<VerificationLevel, { bg: string; text: string }> = {
  LIVE_VERIFIED: { bg: "bg-emerald-950/60", text: "text-emerald-300" },
  TEST_VERIFIED: { bg: "bg-teal-950/60", text: "text-teal-300" },
  APPLICATION_VERIFIED: { bg: "bg-sky-950/60", text: "text-sky-300" },
  CONFIG_VERIFIED: { bg: "bg-blue-950/60", text: "text-blue-300" },
  STATICALLY_VERIFIED: { bg: "bg-cyan-950/60", text: "text-cyan-300" },
  IMPLEMENTED: { bg: "bg-purple-950/60", text: "text-purple-300" },
  NOT_VERIFIED: { bg: "bg-amber-950/60", text: "text-amber-300" },
  BLOCKED: { bg: "bg-rose-950/60", text: "text-rose-300" },
};

export function SecurityCenterView({
  initialState,
}: {
  initialState?: SecurityCenterState;
}) {
  const [state, setState] = useState<SecurityCenterState | null>(initialState || null);
  const [loading, setLoading] = useState<boolean>(!initialState);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    if (initialState) return;

    let isMounted = true;
    async function fetchSecurityStatus() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/security/status");
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || "Failed to load security status");
        }
        if (isMounted) {
          setState(json.data);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load security status");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchSecurityStatus();
    return () => {
      isMounted = false;
    };
  }, [initialState]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading Security Center Posture...</p>
        </div>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="p-8 max-w-6xl mx-auto">
        <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-6 text-rose-300">
          <h2 className="text-lg font-bold mb-2">Error Loading Security Center</h2>
          <p className="text-sm">{error || "Security state unavailable"}</p>
        </div>
      </div>
    );
  }

  const filteredControls = state.controls.filter((control) => {
    const matchesCategory = selectedCategory === "all" || control.category === selectedCategory;
    const matchesSearch =
      searchQuery.trim() === "" ||
      control.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      control.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      control.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </span>
            <div>
              <h1 className="text-2xl font-bold text-slate-100">Security Center & Audit Matrix</h1>
              <p className="text-sm text-slate-400">
                Transparent verification posture, defense-in-depth controls, and environment boundaries.
              </p>
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-400 bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800 self-start md:self-auto">
          Last Evaluated: <span className="text-slate-300 font-mono">{new Date(state.generatedAt).toLocaleTimeString()}</span>
        </div>
      </div>

      {/* Environment Limitation Banners */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Environment Boundaries & Limitations</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {state.limitations.map((lim) => (
            <div
              key={lim.id}
              className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-4 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-400 uppercase tracking-wide flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    {lim.status}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">Host: {state.environment.platform}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-200">{lim.name}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{lim.impact}</p>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-800/80 text-[11px] text-emerald-400 flex items-start gap-1.5">
                <span className="font-semibold text-slate-300 shrink-0">Mitigation:</span>
                <span>{lim.mitigation}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
          <div className="text-[11px] font-medium text-slate-400 uppercase">Total Controls</div>
          <div className="text-2xl font-bold text-slate-100 mt-1">{state.summary.total}</div>
        </div>
        <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-xl p-3">
          <div className="text-[11px] font-medium text-emerald-400 uppercase">Pass</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{state.summary.pass}</div>
        </div>
        <div className="bg-blue-950/20 border border-blue-500/20 rounded-xl p-3">
          <div className="text-[11px] font-medium text-blue-400 uppercase">Configured</div>
          <div className="text-2xl font-bold text-blue-400 mt-1">{state.summary.configured}</div>
        </div>
        <div className="bg-rose-950/20 border border-rose-500/20 rounded-xl p-3">
          <div className="text-[11px] font-medium text-rose-400 uppercase">Blocked</div>
          <div className="text-2xl font-bold text-rose-400 mt-1">{state.summary.blocked}</div>
        </div>
        <div className="bg-amber-950/20 border border-amber-500/20 rounded-xl p-3">
          <div className="text-[11px] font-medium text-amber-400 uppercase">Not Verified</div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{state.summary.notVerified}</div>
        </div>
        <div className="bg-orange-950/20 border border-orange-500/20 rounded-xl p-3">
          <div className="text-[11px] font-medium text-orange-400 uppercase">Warnings</div>
          <div className="text-2xl font-bold text-orange-400 mt-1">{state.summary.warning}</div>
        </div>
      </div>

      {/* Core Architectural Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {/* Account Security */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-indigo-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">Account Security</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Authentication is managed strictly server-side via Supabase Auth session tokens. Client tokens and credentials are never stored or exposed.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">Auth Method:</span>
              <span className="text-indigo-300 font-semibold">Supabase Auth Session</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Token Transport:</span>
              <span className="text-slate-200">HttpOnly Cookies</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Secrets In UI:</span>
              <span className="text-emerald-400 font-semibold">Zero Exposure (Verified)</span>
            </div>
          </div>
        </div>

        {/* Data Isolation */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-cyan-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">Tenant Data Isolation</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            All user data (submissions, diagnoses, hints, mastery, progress) is scoped by authenticated user identity.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">IDOR Defense:</span>
              <span className="text-emerald-400 font-semibold">Server-Enforced</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Database Schema RLS:</span>
              <span className="text-blue-400 font-semibold">Configured</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Remote RLS Live Test:</span>
              <span className="text-amber-400 font-semibold">Not Configured (Skipped)</span>
            </div>
          </div>
        </div>

        {/* Code Execution Sandbox */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-amber-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">Execution Boundary</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            C code execution is strictly containerized. Untrusted code is never compiled or executed on the host OS.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">Host Exec Fallback:</span>
              <span className="text-emerald-400 font-semibold">Prohibited</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Sandbox Strategy:</span>
              <span className="text-blue-400 font-semibold">Fail-Closed Container</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Live Docker Runner:</span>
              <span className="text-rose-400 font-semibold">Blocked (No Daemon)</span>
            </div>
          </div>
        </div>

        {/* API Security */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-emerald-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">API Security Controls</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Strict input validation with Zod, size bounds on incoming payloads, and sanitized production error envelopes.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">Input Validation:</span>
              <span className="text-emerald-400 font-semibold">Zod Schema Enforced</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Payload Limits:</span>
              <span className="text-slate-200">64KB Code / 32KB Stdin</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Error Sanitization:</span>
              <span className="text-emerald-400 font-semibold">Zero Internal Leaks</span>
            </div>
          </div>
        </div>

        {/* AI Security Boundary */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-purple-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">AI Security Boundary</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            AI inputs are fenced in boundary tags. AI outputs are treated as untrusted and strictly schema-validated.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">Prompt Injection:</span>
              <span className="text-blue-400 font-semibold">Layered Mitigation</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Output Quarantine:</span>
              <span className="text-emerald-400 font-semibold">Strict Zod Parse</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">AI Database Access:</span>
              <span className="text-emerald-400 font-semibold">Zero Direct Authority</span>
            </div>
          </div>
        </div>

        {/* Infrastructure & Secrets */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-400">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <h3 className="font-semibold text-slate-100 text-sm">Secrets & Abuse Limits</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Environment variables containing provider keys are isolated server-side. In-flight execution concurrency guard is active.
          </p>
          <div className="text-[11px] space-y-1.5 text-slate-300 font-mono bg-slate-950/50 p-3 rounded-lg border border-slate-800/80">
            <div className="flex justify-between">
              <span className="text-slate-400">Secret Isolation:</span>
              <span className="text-emerald-400 font-semibold">Verified</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Concurrency Guard:</span>
              <span className="text-emerald-400 font-semibold">Max 5 Global / 2 User</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Rate Limiter:</span>
              <span className="text-blue-400 font-semibold">Configured (In-Memory)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Audit Matrix Table */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">Full Security Control Audit Matrix</h2>
            <p className="text-xs text-slate-400">
              Detailed breakdown of all {state.controls.length} registered defense-in-depth controls.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Search controls..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 text-xs bg-slate-900 border border-slate-800 rounded-lg text-slate-200 focus:outline-none focus:border-cyan-500"
            >
              <option value="all">All Categories ({state.controls.length})</option>
              <option value="account_security">Account Security</option>
              <option value="data_isolation">Data Isolation</option>
              <option value="execution_sandbox">Execution Sandbox</option>
              <option value="api_security">API Security</option>
              <option value="ai_boundary">AI Security Boundary</option>
              <option value="infrastructure">Infrastructure</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-900/40">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400">
                <th className="p-3 font-semibold">ID</th>
                <th className="p-3 font-semibold">Category</th>
                <th className="p-3 font-semibold">Control Name</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Verification Level</th>
                <th className="p-3 font-semibold">Description & Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredControls.map((control) => {
                const statusStyle = STATUS_BADGE_STYLES[control.status] || STATUS_BADGE_STYLES.WARNING;
                const levelStyle = VERIFICATION_LEVEL_STYLES[control.verificationLevel] || { bg: "bg-slate-800", text: "text-slate-300" };

                return (
                  <tr key={control.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                      {control.id}
                    </td>
                    <td className="p-3 text-slate-300 whitespace-nowrap">
                      {CATEGORY_LABELS[control.category] || control.category}
                    </td>
                    <td className="p-3 font-medium text-slate-100 whitespace-nowrap">
                      {control.name}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusStyle.bg} ${statusStyle.text} ${statusStyle.border}`}
                      >
                        {control.status}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${levelStyle.bg} ${levelStyle.text}`}
                      >
                        {control.verificationLevel}
                      </span>
                    </td>
                    <td className="p-3 text-slate-300 min-w-[320px]">
                      <p className="leading-snug">{control.description}</p>
                      {control.notes && (
                        <p className="text-[11px] text-slate-400 mt-1 italic">
                          {control.notes}
                        </p>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredControls.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    No security controls match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
