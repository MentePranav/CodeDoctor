"use client";

import React, { useEffect, useState } from "react";
import type { Submission } from "@/types/submission";
import { History, Clock, Code2, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import Link from "next/link";

export default function HistoryPage() {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSubmissions() {
      try {
        const res = await fetch("/api/submissions?limit=50");
        const data = await res.json();

        if (!res.ok || !data.success) {
          if (res.status === 401) {
            setError("Authentication required. Please sign in to view your submission history.");
          } else {
            setError(data.error || "Failed to load submission history.");
          }
          return;
        }

        setSubmissions(data.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Network error fetching history.");
      } finally {
        setIsLoading(false);
      }
    }

    fetchSubmissions();
  }, []);

  return (
    <div className="flex-1 flex flex-col p-6 max-w-5xl mx-auto w-full">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
          <History className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-100">Submission History</h1>
          <p className="text-xs text-slate-400">
            Review your past code executions and compiler diagnostics.
          </p>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center justify-between gap-2 p-4 bg-amber-950/40 border border-amber-800/60 rounded-xl text-xs text-amber-300 mb-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" />
            <span>{error}</span>
          </div>
          {error.includes("Authentication required") && (
            <Link
              href="/login?redirectTo=/history"
              className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded-lg font-medium transition"
            >
              Sign In
            </Link>
          )}
        </div>
      )}

      {/* Loading state */}
      {isLoading ? (
        <div className="flex items-center justify-center p-12 text-slate-500 text-sm">
          <Clock className="w-4 h-4 animate-spin mr-2 text-cyan-400" />
          Loading your submission history...
        </div>
      ) : submissions.length === 0 && !error ? (
        <div className="text-center p-12 bg-slate-900/60 border border-slate-800 rounded-2xl">
          <Code2 className="w-8 h-8 text-slate-600 mx-auto mb-3" />
          <h2 className="text-slate-300 font-semibold text-sm mb-1">No Submissions Yet</h2>
          <p className="text-slate-500 text-xs mb-4">
            You haven&apos;t executed any code yet. Head to the IDE to run your first program!
          </p>
          <Link
            href="/"
            className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-lg transition inline-block"
          >
            Open CodeDoctor IDE
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {submissions.map((sub) => (
            <div
              key={sub.id}
              className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5">
                  {sub.executionStatus === "completed" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : sub.executionStatus === "system_error" || sub.executionStatus === "runtime_error" ? (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold uppercase text-slate-200">
                      {sub.language}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                      {sub.executionStatus}
                    </span>
                  </div>
                  <pre className="text-xs text-slate-400 font-mono line-clamp-1 max-w-md">
                    {sub.sourceCode}
                  </pre>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500 font-mono self-end sm:self-center">
                {sub.executionDurationMs !== null && (
                  <span>{sub.executionDurationMs}ms</span>
                )}
                <span>{new Date(sub.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
