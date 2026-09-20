"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type {
  PersonalizedLearningPath,
  EvidenceConfidence,
  RecentTrend,
} from "@/types/learning";

export function PersonalizedLearningPathView({
  initialPath,
}: {
  initialPath?: PersonalizedLearningPath;
}) {
  const [learningPath, setLearningPath] = useState<PersonalizedLearningPath | null>(
    initialPath || null
  );
  const [loading, setLoading] = useState<boolean>(!initialPath);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialPath) return;

    let isMounted = true;
    async function fetchPath() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/learning/path");
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error?.message || "Failed to load learning path");
        }
        if (isMounted) {
          setLearningPath(json.data);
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

    fetchPath();
    return () => {
      isMounted = false;
    };
  }, [initialPath]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8 text-slate-400">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Computing Personalized Learning Path...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-amber-950/30 border border-amber-800/50 rounded-xl text-amber-300">
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  if (!learningPath) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Learning Path Header Banner */}
      <div className="p-5 bg-gradient-to-r from-indigo-950/40 via-slate-900/80 to-slate-900/80 border border-indigo-800/40 rounded-2xl shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded bg-indigo-900/60 text-indigo-300 border border-indigo-700/50">
                Personalized
              </span>
              <h2 className="text-lg font-bold text-slate-100">
                Recommended Next Focus
              </h2>
            </div>
            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {learningPath.summary}
            </p>
          </div>
          <Link
            href="/doctor"
            className="self-start sm:self-auto px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-sm"
          >
            Start Practice
          </Link>
        </div>
      </div>

      {/* Recommended Focus List */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
          Top Next Targets ({learningPath.recommendedTopics.length})
        </h3>

        <div className="grid grid-cols-1 gap-3">
          {learningPath.recommendedTopics.map((item, index) => (
            <div
              key={item.topicId}
              className="p-4 bg-slate-900/70 border border-slate-800 hover:border-slate-700 rounded-xl transition space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-950 text-indigo-400 font-bold text-xs border border-indigo-800">
                    {index + 1}
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-sm text-slate-200">
                        {item.topicName}
                      </h4>
                      <span className="text-[10px] uppercase font-medium px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                        {item.category}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-bold text-indigo-300">
                    {item.masteryPercentage}%
                  </span>
                  <Link
                    href={`/doctor?topic=${item.topicId}`}
                    className="px-2.5 py-1 text-[11px] font-medium rounded bg-slate-800 hover:bg-slate-700 text-indigo-300 transition"
                  >
                    Practice
                  </Link>
                </div>
              </div>

              {/* Progress Bar & Indicators */}
              <div className="space-y-1">
                <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      item.masteryPercentage >= 70
                        ? "bg-emerald-500"
                        : item.masteryPercentage >= 40
                        ? "bg-indigo-500"
                        : "bg-amber-500"
                    }`}
                    style={{ width: `${item.masteryPercentage}%` }}
                  />
                </div>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 pt-0.5">
                  <ConfidenceTag confidence={item.confidence} />
                  <TrendTag trend={item.recentTrend} />
                </div>
              </div>

              {/* Reason Bullets */}
              <div className="bg-slate-950/40 p-2 rounded-lg border border-slate-800/60">
                <p className="text-[11px] font-medium text-slate-400 mb-1">
                  Why this is recommended:
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-xs text-slate-300">
                  {item.reasons.map((reason, rIdx) => (
                    <li key={rIdx} className="leading-relaxed">
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Blocked / Upcoming Topics Preview */}
      {learningPath.blockedTopics.length > 0 && (
        <div className="space-y-2 pt-2">
          <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Blocked Concepts ({learningPath.blockedTopics.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {learningPath.blockedTopics.map((item) => (
              <div
                key={item.topicId}
                className="p-3 bg-slate-950/30 border border-slate-800/80 rounded-lg text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <span className="font-medium text-slate-300">{item.topicName}</span>
                  <p className="text-[11px] text-amber-400/80 mt-0.5">
                    Requires: {item.blockedBy.join(", ")}
                  </p>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                  Locked
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ConfidenceTag({ confidence }: { confidence: EvidenceConfidence }) {
  const styles: Record<EvidenceConfidence, string> = {
    low: "text-slate-400",
    moderate: "text-blue-400",
    high: "text-emerald-400",
  };
  const labels: Record<EvidenceConfidence, string> = {
    low: "Low Evidence",
    moderate: "Moderate Evidence",
    high: "High Confidence",
  };
  return <span className={styles[confidence]}>• {labels[confidence]}</span>;
}

function TrendTag({ trend }: { trend: RecentTrend }) {
  if (trend === "insufficient_data") return null;
  const styles: Record<RecentTrend, string> = {
    improving: "text-emerald-400",
    stable: "text-slate-400",
    declining: "text-amber-400",
    insufficient_data: "text-slate-500",
  };
  const labels: Record<RecentTrend, string> = {
    improving: "↗ Improving",
    stable: "→ Stable",
    declining: "↘ Needs Review",
    insufficient_data: "",
  };
  return <span className={styles[trend]}>• {labels[trend]}</span>;
}
