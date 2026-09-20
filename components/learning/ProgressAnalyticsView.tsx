"use client";

import React, { useEffect, useState } from "react";
import type { StudentProgressAnalytics } from "@/types/progress";
import type { EvidenceConfidence, RecentTrend } from "@/types/learning";

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return "N/A";
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const remainingSecs = Math.round(seconds % 60);
  if (mins < 60) return `${mins}m ${remainingSecs}s`;
  const hours = Math.floor(mins / 60);
  const remainingMins = mins % 60;
  return `${hours}h ${remainingMins}m`;
}

function renderTrendBadge(trend: RecentTrend) {
  switch (trend) {
    case "improving":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-950/60 text-emerald-400 border border-emerald-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          Improving
        </span>
      );
    case "declining":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-950/60 text-rose-400 border border-rose-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
          Declining
        </span>
      );
    case "stable":
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-950/60 text-sky-400 border border-sky-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
          Stable
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-800/60 text-slate-400 border border-slate-700/60">
          Baseline
        </span>
      );
  }
}

function renderConfidenceBadge(confidence: EvidenceConfidence) {
  switch (confidence) {
    case "high":
      return (
        <span className="text-xs px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60">
          High Confidence
        </span>
      );
    case "moderate":
      return (
        <span className="text-xs px-2 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60">
          Moderate
        </span>
      );
    default:
      return (
        <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
          Early Stage
        </span>
      );
  }
}

export function ProgressAnalyticsView({
  initialAnalytics,
}: {
  initialAnalytics?: StudentProgressAnalytics;
}) {
  const [analytics, setAnalytics] = useState<StudentProgressAnalytics | null>(
    initialAnalytics || null
  );
  const [loading, setLoading] = useState<boolean>(!initialAnalytics);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAnalytics) return;

    let isMounted = true;
    async function fetchAnalytics() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/progress");
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || "Failed to load learning progress analytics");
        }
        if (isMounted) {
          setAnalytics(json.data);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "An unexpected error occurred");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchAnalytics();
    return () => {
      isMounted = false;
    };
  }, [initialAnalytics]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading Progress & Analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-950/30 border border-red-800/50 rounded-xl text-red-300 max-w-5xl mx-auto">
        <h3 className="font-semibold text-lg text-red-200 mb-1">Analytics Unavailable</h3>
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="p-8 text-center text-slate-400 border border-slate-800 rounded-xl bg-slate-900/50 max-w-5xl mx-auto">
        <p>No progress tracking data available.</p>
      </div>
    );
  }

  const { overview, mastery, misconceptions, recentActivity } = analytics;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* 1. Overview KPI Cards */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <span>Learning & Performance Overview</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Deterministic, server-verified problem solving metrics and assistance rates.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {/* Total Attempts */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Total Attempts
            </span>
            <p className="text-2xl font-bold text-slate-100 mt-1">{overview.totalAttempts}</p>
            <span className="text-xs text-slate-500 mt-0.5 block">Recorded code runs</span>
          </div>

          {/* Solved Problems */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Problems Solved
            </span>
            <p className="text-2xl font-bold text-emerald-400 mt-1">{overview.solvedCount}</p>
            <span className="text-xs text-slate-500 mt-0.5 block">Verified solutions</span>
          </div>

          {/* First-Attempt Success Rate */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              First-Attempt Success
            </span>
            <p className="text-2xl font-bold text-indigo-400 mt-1">
              {overview.firstAttemptSuccessRate !== null
                ? `${Math.round(overview.firstAttemptSuccessRate * 100)}%`
                : "N/A"}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">Solved on 1st try</span>
          </div>

          {/* Independent Success Rate */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Independent Success
            </span>
            <p className="text-2xl font-bold text-teal-400 mt-1">
              {overview.independentSuccessRate !== null
                ? `${Math.round(overview.independentSuccessRate * 100)}%`
                : "N/A"}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">Zero hints required</span>
          </div>

          {/* Average Attempts to Solve */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Avg Attempts to Solve
            </span>
            <p className="text-2xl font-bold text-slate-100 mt-1">
              {overview.averageAttemptsToSolve !== null ? overview.averageAttemptsToSolve : "N/A"}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">For solved problems</span>
          </div>

          {/* Average Hints Used */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Avg Hints Used
            </span>
            <p className="text-2xl font-bold text-amber-400 mt-1">
              {overview.averageHintsUsed !== null ? overview.averageHintsUsed : "N/A"}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">Per attempted challenge</span>
          </div>

          {/* Solution Reveal Rate */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Solution Reveal Rate
            </span>
            <p className="text-2xl font-bold text-rose-400 mt-1">
              {overview.solutionRevealRate !== null
                ? `${Math.round(overview.solutionRevealRate * 100)}%`
                : "N/A"}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">Full reveal requested</span>
          </div>

          {/* Average Time to Solve */}
          <div className="p-5 bg-slate-900/90 border border-slate-800/90 rounded-2xl shadow-sm">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Avg Solve Time
            </span>
            <p className="text-2xl font-bold text-slate-100 mt-1">
              {formatDuration(overview.averageTimeToSolveSeconds)}
            </p>
            <span className="text-xs text-slate-500 mt-0.5 block">First attempt to solve</span>
          </div>
        </div>
      </div>

      {/* 2. Progress Over Time: Historical Mastery Timeline */}
      <div className="p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Mastery Progression Over Time</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Deterministic historical mastery milestones reconstructed from immutable learning events.
            </p>
          </div>
          {mastery.historicalTrend.length > 0 && (
            <span className="text-xs font-mono text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/80">
              {mastery.historicalTrend.length} Milestones
            </span>
          )}
        </div>

        {mastery.historicalTrend.length === 0 ? (
          <div className="py-12 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
            <p className="text-sm font-medium text-slate-300">Not enough activity yet to show a trend.</p>
            <p className="text-xs text-slate-500 mt-1">
              Keep solving problems and requesting diagnoses to build your progress trajectory.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Timeline Milestones */}
            <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
              {mastery.historicalTrend.slice(-6).map((point, idx) => (
                <div key={idx} className="relative flex items-center justify-between group">
                  <div className="absolute -left-6 w-4 h-4 rounded-full border-2 border-indigo-500 bg-slate-950 flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                  </div>
                  <div>
                    <span className="text-xs text-slate-400 font-mono">
                      {new Date(point.timestamp).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <p className="text-sm font-medium text-slate-200">
                      {point.eventSummary || "Learning evidence recorded"}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-indigo-400 font-mono">
                      {point.averageMasteryPercentage}%
                    </span>
                    <span className="text-xs text-slate-500 block">Overall Mastery</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. Concept Progress Matrix */}
      <div className="p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
        <h3 className="text-lg font-bold text-slate-100 mb-1">Concept Mastery & Evidence Matrix</h3>
        <p className="text-xs text-slate-400 mb-6">
          Deterministic breakdown of concept mastery, evidence volume, independent vs assisted solves, and trend.
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="text-xs uppercase bg-slate-950/60 text-slate-400 border-b border-slate-800 font-semibold">
              <tr>
                <th className="py-3 px-4">Topic / Concept</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Mastery</th>
                <th className="py-3 px-4">Trend</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4 text-center">Independent</th>
                <th className="py-3 px-4 text-center">Assisted</th>
                <th className="py-3 px-4 text-center">Revealed</th>
                <th className="py-3 px-4 text-center">Failed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {mastery.topics.map((topic) => (
                <tr key={topic.topicId} className="hover:bg-slate-800/30 transition-colors">
                  <td className="py-3.5 px-4 font-medium text-slate-200">
                    <div>{topic.topicName}</div>
                    {topic.lastActivityAt && (
                      <span className="text-[10px] text-slate-500 font-mono">
                        Active {new Date(topic.lastActivityAt).toLocaleDateString()}
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800/80 text-slate-400 capitalize">
                      {topic.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-20 bg-slate-800 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full"
                          style={{ width: `${topic.masteryPercentage}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-200">
                        {topic.masteryPercentage}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4">{renderTrendBadge(topic.trend)}</td>
                  <td className="py-3.5 px-4">{renderConfidenceBadge(topic.confidence)}</td>
                  <td className="py-3.5 px-4 text-center font-mono text-emerald-400">
                    {topic.independentSuccessCount}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-indigo-400">
                    {topic.assistedSuccessCount}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-amber-400">
                    {topic.solutionRevealCount}
                  </td>
                  <td className="py-3.5 px-4 text-center font-mono text-rose-400">
                    {topic.failureCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Recurring Misconceptions */}
      <div className="p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
        <h3 className="text-lg font-bold text-slate-100 mb-1">Recurring Misconceptions & Bug Types</h3>
        <p className="text-xs text-slate-400 mb-6">
          Aggregated and ranked bug patterns observed across your AI diagnostics.
        </p>

        {misconceptions.length === 0 ? (
          <div className="py-10 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
            <p className="text-sm font-medium text-slate-300">No recurring misconceptions detected.</p>
            <p className="text-xs text-slate-500 mt-1">
              Your recent diagnoses show no clustered patterns of repeated mistakes.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {misconceptions.map((item) => (
              <div
                key={item.id}
                className="p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-200">{item.name}</h4>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/60">
                    {item.count} {item.count === 1 ? "occurrence" : "occurrences"}
                  </span>
                </div>
                {item.exampleDescription && (
                  <p className="text-xs text-slate-400 mt-2 line-clamp-2">{item.exampleDescription}</p>
                )}
                {item.associatedTopics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {item.associatedTopics.map((topic, i) => (
                      <span
                        key={i}
                        className="text-[11px] px-2 py-0.5 rounded bg-slate-800/90 text-slate-400"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Recent Activity Window (7d vs 30d) & Chronological Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Activity Windows */}
        <div className="lg:col-span-1 space-y-4">
          <div className="p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
            <h4 className="text-sm font-bold text-slate-200 mb-3">7-Day Activity Window</h4>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Attempts</span>
                <span className="font-mono font-semibold text-slate-100">
                  {recentActivity.sevenDays.attempts}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Solves</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {recentActivity.sevenDays.solves}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Independent Solves</span>
                <span className="font-mono font-semibold text-teal-400">
                  {recentActivity.sevenDays.independentSolves}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Hints Requested</span>
                <span className="font-mono font-semibold text-amber-400">
                  {recentActivity.sevenDays.hintsUsed}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Mastery Delta</span>
                <span
                  className={`font-mono font-semibold ${
                    recentActivity.sevenDays.masteryDeltaPercentage >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {recentActivity.sevenDays.masteryDeltaPercentage >= 0 ? "+" : ""}
                  {recentActivity.sevenDays.masteryDeltaPercentage}%
                </span>
              </div>
            </div>
          </div>

          <div className="p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
            <h4 className="text-sm font-bold text-slate-200 mb-3">30-Day Activity Window</h4>
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Attempts</span>
                <span className="font-mono font-semibold text-slate-100">
                  {recentActivity.thirtyDays.attempts}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Solves</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {recentActivity.thirtyDays.solves}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Independent Solves</span>
                <span className="font-mono font-semibold text-teal-400">
                  {recentActivity.thirtyDays.independentSolves}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-800/60">
                <span className="text-slate-400">Hints Requested</span>
                <span className="font-mono font-semibold text-amber-400">
                  {recentActivity.thirtyDays.hintsUsed}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400">Mastery Delta</span>
                <span
                  className={`font-mono font-semibold ${
                    recentActivity.thirtyDays.masteryDeltaPercentage >= 0
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  {recentActivity.thirtyDays.masteryDeltaPercentage >= 0 ? "+" : ""}
                  {recentActivity.thirtyDays.masteryDeltaPercentage}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Chronological Recent Activity Feed */}
        <div className="lg:col-span-2 p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
          <h4 className="text-sm font-bold text-slate-200 mb-1">Recent Learning Activity</h4>
          <p className="text-xs text-slate-400 mb-4">Chronological log of verified events and diagnoses.</p>

          {recentActivity.recentEvents.length === 0 ? (
            <div className="py-12 text-center text-slate-400 border border-dashed border-slate-800 rounded-xl bg-slate-950/40">
              <p className="text-sm">No recent activity found.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivity.recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-2 h-2 rounded-full ${
                        ev.isSuccess ? "bg-emerald-400" : "bg-rose-400"
                      }`}
                    />
                    <div>
                      <span className="font-semibold text-slate-200 block">{ev.topicName}</span>
                      <span className="text-slate-400 text-[11px]">
                        {ev.eventType.replace(/_/g, " ")}
                        {ev.hintLevel ? ` (Hint Level ${ev.hintLevel})` : ""}
                      </span>
                    </div>
                  </div>
                  <span className="text-slate-500 font-mono text-[11px]">
                    {new Date(ev.createdAt).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
