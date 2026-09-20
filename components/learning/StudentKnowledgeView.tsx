"use client";

import React, { useEffect, useState } from "react";
import type {
  StudentKnowledgeSummary,
  EvidenceConfidence,
  RecentTrend,
} from "@/types/learning";

export function StudentKnowledgeView({
  initialSummary,
}: {
  initialSummary?: StudentKnowledgeSummary;
}) {
  const [summary, setSummary] = useState<StudentKnowledgeSummary | null>(
    initialSummary || null
  );
  const [loading, setLoading] = useState<boolean>(!initialSummary);
  const [error, setError] = useState<string | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (initialSummary) return;

    let isMounted = true;
    async function fetchKnowledge() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/learning/knowledge");
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || "Failed to load knowledge model");
        }
        if (isMounted) {
          setSummary(json.data);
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

    fetchKnowledge();
    return () => {
      isMounted = false;
    };
  }, [initialSummary]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading Student Knowledge Model...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-950/30 border border-red-800/50 rounded-xl text-red-300 max-w-4xl mx-auto">
        <h3 className="font-semibold text-lg text-red-200 mb-1">Knowledge Model Unavailable</h3>
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!summary || summary.topics.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 border border-slate-800 rounded-xl bg-slate-900/50 max-w-4xl mx-auto">
        <p>No topic knowledge data available.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Knowledge Overview Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-6 bg-slate-900/80 border border-slate-800 rounded-2xl shadow-lg backdrop-blur-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Topics
          </span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{summary.totalTopics}</p>
        </div>
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Mastered Concepts
          </span>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {summary.masteredTopicsCount}
            <span className="text-sm text-slate-400 font-normal"> / {summary.totalTopics}</span>
          </p>
        </div>
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Average Mastery
          </span>
          <p className="text-2xl font-bold text-indigo-400 mt-1">
            {Math.round(summary.averageMasteryScore * 100)}%
          </p>
        </div>
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Evidence Confidence
          </span>
          <div className="mt-1">
            <ConfidenceBadge confidence={summary.overallConfidence} />
          </div>
        </div>
      </div>

      {/* Curriculum Topics Knowledge Breakdown */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-100">Curriculum Concept Mastery</h2>
          <span className="text-xs text-slate-400">
            Deterministic evidence-based estimates
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {summary.topics.map((topic) => {
            const isExpanded = expandedTopicId === topic.topicId;
            return (
              <div
                key={topic.topicId}
                className="p-5 bg-slate-900/60 border border-slate-800 hover:border-slate-700/80 rounded-xl transition-all duration-200 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-slate-200">{topic.topicName}</h3>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                        {topic.category}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                      {topic.description}
                    </p>
                  </div>
                  <span className="text-lg font-bold text-indigo-300 font-mono">
                    {topic.masteryPercentage}%
                  </span>
                </div>

                {/* Mastery Bar */}
                <div className="space-y-1.5">
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 ${
                        topic.masteryPercentage >= 70
                          ? "bg-emerald-500"
                          : topic.masteryPercentage >= 40
                          ? "bg-indigo-500"
                          : "bg-amber-500"
                      }`}
                      style={{ width: `${topic.masteryPercentage}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <ConfidenceBadge confidence={topic.confidence} />
                      <TrendBadge trend={topic.recentTrend} />
                    </div>
                    <span>{topic.evidenceCount} evidence events</span>
                  </div>
                </div>

                {/* Prerequisites Summary */}
                {topic.prerequisites.length > 0 && (
                  <div className="text-xs text-slate-400 border-t border-slate-800/80 pt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-slate-500">Prerequisites:</span>
                    {topic.prerequisites.map((p) => (
                      <span
                        key={p.prerequisiteId}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                          p.isSatisfied
                            ? "bg-emerald-950/60 text-emerald-400 border border-emerald-800/40"
                            : "bg-amber-950/60 text-amber-400 border border-amber-800/40"
                        }`}
                      >
                        {p.prerequisiteName} ({Math.round(p.masteryScore * 100)}%)
                      </span>
                    ))}
                  </div>
                )}

                {/* Expand / Collapse Details Button */}
                <button
                  type="button"
                  onClick={() =>
                    setExpandedTopicId(isExpanded ? null : topic.topicId)
                  }
                  className="w-full py-1.5 text-xs text-indigo-400 hover:text-indigo-300 bg-slate-800/50 hover:bg-slate-800 rounded font-medium transition"
                >
                  {isExpanded ? "Hide Evidence Details" : "View Evidence & Explanation"}
                </button>

                {/* Expanded Details Drawer */}
                {isExpanded && (
                  <div className="pt-2 border-t border-slate-800 space-y-3 text-xs text-slate-300 animate-fadeIn">
                    <div className="grid grid-cols-2 gap-2 bg-slate-950/50 p-2.5 rounded-lg border border-slate-800/60">
                      <div>
                        <span className="text-slate-500">Independent Solves:</span>
                        <span className="ml-1 font-semibold text-emerald-400">
                          {topic.independentSuccesses}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Assisted Solves:</span>
                        <span className="ml-1 font-semibold text-indigo-400">
                          {topic.assistedSuccesses}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Failed Attempts:</span>
                        <span className="ml-1 font-semibold text-rose-400">
                          {topic.failures}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Solution Reveals:</span>
                        <span className="ml-1 font-semibold text-amber-400">
                          {topic.solutionReveals}
                        </span>
                      </div>
                    </div>

                    <div className="bg-indigo-950/20 border border-indigo-900/30 p-2.5 rounded-lg">
                      <p className="font-semibold text-indigo-300 mb-1">
                        Explainable Assessment:
                      </p>
                      <p className="text-slate-400 leading-relaxed">
                        {topic.explanation.summary}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ConfidenceBadge({ confidence }: { confidence: EvidenceConfidence }) {
  const styles: Record<EvidenceConfidence, string> = {
    low: "bg-slate-800 text-slate-400 border-slate-700",
    moderate: "bg-blue-950/60 text-blue-400 border-blue-800/40",
    high: "bg-emerald-950/60 text-emerald-400 border-emerald-800/40",
  };

  const labels: Record<EvidenceConfidence, string> = {
    low: "Low Evidence",
    moderate: "Moderate Evidence",
    high: "High Confidence",
  };

  return (
    <span
      className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded border ${styles[confidence]}`}
    >
      {labels[confidence]}
    </span>
  );
}

function TrendBadge({ trend }: { trend: RecentTrend }) {
  if (trend === "insufficient_data") return null;

  const styles: Record<RecentTrend, string> = {
    improving: "text-emerald-400",
    stable: "text-slate-400",
    declining: "text-amber-400",
    insufficient_data: "text-slate-500",
  };

  const icons: Record<RecentTrend, string> = {
    improving: "↗ Improving",
    stable: "→ Stable",
    declining: "↘ Needs Practice",
    insufficient_data: "",
  };

  return (
    <span className={`text-[10px] font-medium ${styles[trend]}`}>
      {icons[trend]}
    </span>
  );
}
