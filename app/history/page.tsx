"use client";

import React, { useEffect, useState } from "react";
import type { Submission } from "@/types/submission";
import { History, Clock, Code2, AlertTriangle, CheckCircle2, XCircle, ArrowRight } from "lucide-react";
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <History className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-100">Execution History</h1>
            <p className="text-xs text-slate-400">
              Audit log of your compiled programs, test runs, and execution outputs.
            </p>
          </div>
        </div>

        <Link
          href="/doctor"
          className="inline-flex items-center gap-2 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors self-start sm:self-auto"
        >
          <span>Open Online IDE</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center justify-between gap-2 p-4 bg-amber-950/40 border border-amber-800/60 rounded-xl text-xs text-amber-300 mb-6">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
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
          <Clock className="w-4 h-4 animate-spin mr-2 text-indigo-400" />
          Loading execution history...
        </div>
      ) : submissions.length === 0 && !error ? (
        <div className="text-center p-12 bg-slate-900/60 border border-slate-800 rounded-2xl">
          <Code2 className="w-8 h-8 text-slate-600 mx-auto mb-3" />
          <h2 className="text-slate-300 font-semibold text-sm mb-1">No Submissions Yet</h2>
          <p className="text-slate-500 text-xs mb-4">
            You haven&apos;t executed any code yet. Head to the IDE to run your first program!
          </p>
          <Link
            href="/doctor"
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition inline-block"
          >
            Launch CodeDoctor IDE
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {submissions.map((sub) => (
            <div
              key={sub.id}
              className="p-4 bg-slate-900/80 border border-slate-800 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md hover:border-slate-700 transition-colors"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="mt-1 shrink-0">
                  {sub.executionStatus === "completed" ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : sub.executionStatus === "system_error" || sub.executionStatus === "runtime_error" ? (
                    <XCircle className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Clock className="w-4 h-4 text-amber-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className="font-mono text-xs font-bold uppercase text-slate-200 bg-slate-800 px-2 py-0.5 rounded border border-slate-700/50">
                      {sub.language}
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-medium ${
                        sub.executionStatus === "completed"
                          ? "bg-emerald-950/40 text-emerald-300 border border-emerald-800/40"
                          : sub.executionStatus === "system_error" || sub.executionStatus === "runtime_error"
                          ? "bg-rose-950/40 text-rose-300 border border-rose-800/40"
                          : "bg-amber-950/40 text-amber-300 border border-amber-800/40"
                      }`}
                    >
                      {sub.executionStatus}
                    </span>
                  </div>
                  <pre className="text-xs text-slate-400 font-mono line-clamp-2 bg-slate-950/60 p-2 rounded-lg border border-slate-800/80 overflow-x-auto">
                    {sub.sourceCode}
                  </pre>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 text-xs text-slate-400 shrink-0 font-mono border-t sm:border-t-0 border-slate-800 pt-2 sm:pt-0">
                {sub.executionDurationMs !== null && (
                  <span className="text-slate-300 font-medium">{sub.executionDurationMs}ms</span>
                )}
                <span className="text-slate-500 text-[11px]">{new Date(sub.createdAt).toLocaleString()}</span>
                <Link
                  href={`/doctor`}
                  className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:text-indigo-300 transition-colors font-sans mt-1"
                >
                  <span>Load in IDE</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

