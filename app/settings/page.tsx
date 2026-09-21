"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { User, Shield, Terminal, Settings as SettingsIcon, LogOut, Cpu, HardDrive } from "lucide-react";

interface UserProfile {
  id: string;
  email: string | null;
  role: string;
  provider: string;
  displayName: string | null;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    async function fetchSession() {
      try {
        const res = await fetch("/api/auth/me");
        const json = await res.json();
        if (res.ok && json.authenticated && json.user) {
          setProfile(json.user);
        }
      } catch {
        // Fallback for offline or unauthenticated
      } finally {
        setLoading(false);
      }
    }
    fetchSession();
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-8 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-slate-800 pb-5">
        <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
          <SettingsIcon className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Preferences & Profile</h1>
          <p className="text-xs text-slate-400">
            Manage your session identity, execution environment defaults, and IDE preferences.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* User Identity Card */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-indigo-400 font-semibold text-sm">
            <User className="w-4 h-4" />
            <h2>User Identity & Session</h2>
          </div>

          {loading ? (
            <div className="py-8 flex items-center justify-center text-xs text-slate-500">
              Loading session details...
            </div>
          ) : profile ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">Email / Identity</span>
                <span className="font-mono text-slate-200 font-medium">{profile.email || profile.displayName || "Authenticated User"}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">User ID</span>
                <span className="font-mono text-slate-400 text-[11px] truncate max-w-[200px]">{profile.id}</span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">Authentication Provider</span>
                <span className="font-mono text-indigo-300 font-medium uppercase text-[11px] bg-indigo-950/40 px-2 py-0.5 rounded border border-indigo-800/40">
                  {profile.provider}
                </span>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <span className="text-slate-400">Role</span>
                <span className="font-mono text-slate-300 capitalize">{profile.role}</span>
              </div>

              <div className="pt-2">
                <form action="/api/auth/logout" method="POST">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-rose-950/30 hover:bg-rose-900/40 text-rose-300 border border-rose-800/50 text-xs font-semibold transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </form>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-lg text-center space-y-3">
              <p className="text-xs text-slate-400">No active session found or running in guest mode.</p>
              <Link
                href="/login"
                className="inline-block px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-medium transition-colors"
              >
                Sign In to CodeDoctor
              </Link>
            </div>
          )}
        </div>

        {/* Compiler & Execution Defaults */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-cyan-400 font-semibold text-sm">
            <Terminal className="w-4 h-4" />
            <h2>Compiler & Execution Environment</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Supported Language</span>
              <span className="font-mono text-slate-200 font-semibold">C (C99 / GCC 12)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Default Editor Mode</span>
              <span className="font-mono text-emerald-400 font-medium">Compiler Mode (Quiet)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">CodeDoctor Intelligence</span>
              <span className="font-mono text-indigo-300">On-Demand Socratic Toggle</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Max Execution Output</span>
              <span className="font-mono text-slate-300">64 KB (Truncated)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">CPU Execution Timeout</span>
              <span className="font-mono text-slate-300">5.0 seconds</span>
            </div>
          </div>
        </div>

        {/* Security & Sandbox Status */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-emerald-400 font-semibold text-sm">
            <Shield className="w-4 h-4" />
            <h2>Security & Sandbox Isolation</h2>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            All user-submitted code is isolated through a fail-closed architecture. Untrusted code is never executed directly on the host application server.
          </p>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2 text-slate-300">
                <Cpu className="w-3.5 h-3.5 text-slate-400" />
                <span>Sandbox Architecture</span>
              </div>
              <span className="text-emerald-400 font-medium font-mono text-[11px]">Fail-Closed Isolated</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
              <div className="flex items-center gap-2 text-slate-300">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                <span>Host Filesystem Access</span>
              </div>
              <span className="text-rose-400 font-medium font-mono text-[11px]">Strictly Blocked</span>
            </div>
          </div>

          <div className="pt-2">
            <Link
              href="/security"
              className="inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
            >
              <span>View Security Center & Threat Model</span>
              <span>→</span>
            </Link>
          </div>
        </div>

        {/* IDE Display Preferences */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-purple-400 font-semibold text-sm">
            <SettingsIcon className="w-4 h-4" />
            <h2>Editor & Display Preferences</h2>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Theme</span>
              <span className="text-slate-200 font-mono font-medium">Dark (Tailwind Slate-950)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Editor Typography</span>
              <span className="text-slate-200 font-mono">JetBrains Mono / Fira Code</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Auto-Indentation</span>
              <span className="text-emerald-400 font-mono">Enabled (4 Spaces)</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
              <span className="text-slate-400">Line Numbers</span>
              <span className="text-emerald-400 font-mono">Enabled</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

