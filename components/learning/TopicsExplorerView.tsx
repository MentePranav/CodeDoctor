"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type {
  StudentKnowledgeSummary,
  StudentTopicKnowledge,
  EvidenceConfidence,
  RecentTrend,
} from "@/types/learning";

export type MasteryFilter = "all" | "strong" | "developing" | "attention";

export function getMasteryCategory(
  masteryScore: number
): "strong" | "developing" | "attention" {
  if (masteryScore >= 0.65) return "strong";
  if (masteryScore >= 0.2) return "developing";
  return "attention";
}

export function inferTopicDifficulty(topic: StudentTopicKnowledge): "beginner" | "intermediate" | "advanced" {
  const cat = topic.category.toLowerCase();
  if (cat.includes("pointer") || cat.includes("memory") || cat.includes("struct") || topic.prerequisites.length >= 2) {
    return "advanced";
  }
  if (cat.includes("loop") || cat.includes("array") || cat.includes("function") || topic.prerequisites.length === 1) {
    return "intermediate";
  }
  return "beginner";
}

export function TopicsExplorerView({
  initialSummary,
}: {
  initialSummary?: StudentKnowledgeSummary;
}) {
  const [summary, setSummary] = useState<StudentKnowledgeSummary | null>(
    initialSummary || null
  );
  const [loading, setLoading] = useState<boolean>(!initialSummary);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);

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
          throw new Error(json.error?.message || "Failed to load concept catalog");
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

  const categories = useMemo(() => {
    if (!summary?.topics) return [];
    const unique = Array.from(new Set(summary.topics.map((t) => t.category)));
    return unique.sort();
  }, [summary]);

  const filteredTopics = useMemo(() => {
    if (!summary?.topics) return [];

    return summary.topics.filter((topic) => {
      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = topic.topicName.toLowerCase().includes(q);
        const matchesDesc = topic.description.toLowerCase().includes(q);
        const matchesCat = topic.category.toLowerCase().includes(q);
        if (!matchesName && !matchesDesc && !matchesCat) return false;
      }

      // Category filter
      if (categoryFilter !== "all" && topic.category !== categoryFilter) {
        return false;
      }

      // Mastery tier filter
      const category = getMasteryCategory(topic.masteryScore);
      if (masteryFilter === "strong" && category !== "strong") return false;
      if (masteryFilter === "developing" && category !== "developing") return false;
      if (masteryFilter === "attention" && category !== "attention") return false;

      return true;
    });
  }, [summary, searchQuery, categoryFilter, masteryFilter]);

  const counts = useMemo(() => {
    if (!summary?.topics) return { strong: 0, developing: 0, attention: 0, total: 0 };
    let strong = 0;
    let developing = 0;
    let attention = 0;

    for (const t of summary.topics) {
      const cat = getMasteryCategory(t.masteryScore);
      if (cat === "strong") strong++;
      else if (cat === "developing") developing++;
      else attention++;
    }

    return { strong, developing, attention, total: summary.topics.length };
  }, [summary]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 text-slate-400 gap-3">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-medium">Loading C Concept Catalog...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-red-950/30 border border-red-800/50 rounded-xl text-red-300 max-w-4xl mx-auto">
        <h3 className="font-semibold text-lg text-red-200 mb-1">Catalog Unavailable</h3>
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!summary || summary.topics.length === 0) {
    return (
      <div className="p-8 text-center text-slate-400 border border-slate-800 rounded-xl bg-slate-900/50 max-w-4xl mx-auto">
        <p>No concepts cataloged in your learning graph yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header & Overview */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-800/80 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-100">C Concept Explorer</h1>
          <p className="text-sm text-slate-400 mt-1">
            Deterministic mastery breakdown across the foundational C programming curriculum.
          </p>
        </div>
        <Link
          href="/doctor"
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg shadow-sm transition-colors self-start md:self-auto"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
          </svg>
          Open Online IDE
        </Link>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => setMasteryFilter("all")}
          className={`p-4 rounded-xl border text-left transition-all ${
            masteryFilter === "all"
              ? "bg-slate-800 border-indigo-500/80 shadow-md ring-1 ring-indigo-500/50"
              : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
          }`}
        >
          <span className="text-xs uppercase font-semibold text-slate-400">Total Concepts</span>
          <p className="text-2xl font-bold text-slate-100 mt-1">{counts.total}</p>
        </button>

        <button
          onClick={() => setMasteryFilter("strong")}
          className={`p-4 rounded-xl border text-left transition-all ${
            masteryFilter === "strong"
              ? "bg-emerald-950/30 border-emerald-500 shadow-md ring-1 ring-emerald-500/50"
              : "bg-slate-900/60 border-slate-800 hover:border-emerald-800/50"
          }`}
        >
          <span className="text-xs uppercase font-semibold text-emerald-400">Strong (≥65%)</span>
          <p className="text-2xl font-bold text-emerald-300 mt-1">{counts.strong}</p>
        </button>

        <button
          onClick={() => setMasteryFilter("developing")}
          className={`p-4 rounded-xl border text-left transition-all ${
            masteryFilter === "developing"
              ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
              : "bg-slate-900/60 border-slate-800 hover:border-amber-800/50"
          }`}
        >
          <span className="text-xs uppercase font-semibold text-amber-400">Developing (20–64%)</span>
          <p className="text-2xl font-bold text-amber-300 mt-1">{counts.developing}</p>
        </button>

        <button
          onClick={() => setMasteryFilter("attention")}
          className={`p-4 rounded-xl border text-left transition-all ${
            masteryFilter === "attention"
              ? "bg-rose-950/30 border-rose-500 shadow-md ring-1 ring-rose-500/50"
              : "bg-slate-900/60 border-slate-800 hover:border-rose-800/50"
          }`}
        >
          <span className="text-xs uppercase font-semibold text-rose-400">Needs Attention (&lt;20%)</span>
          <p className="text-2xl font-bold text-rose-300 mt-1">{counts.attention}</p>
        </button>
      </div>

      {/* Controls: Search & Category filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1">
          <svg
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search concepts, categories, or keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setCategoryFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              categoryFilter === "all"
                ? "bg-indigo-600 text-white"
                : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap capitalize transition-colors ${
                categoryFilter === cat
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Concept Grid */}
      {filteredTopics.length === 0 ? (
        <div className="p-12 text-center text-slate-500 border border-slate-800/80 rounded-xl bg-slate-900/30">
          <p className="text-sm">No concepts match the selected filters.</p>
          <button
            onClick={() => {
              setSearchQuery("");
              setMasteryFilter("all");
              setCategoryFilter("all");
            }}
            className="mt-3 text-xs text-indigo-400 hover:underline"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTopics.map((topic) => {
            const masteryCategory = getMasteryCategory(topic.masteryScore);
            const difficulty = inferTopicDifficulty(topic);
            const isExpanded = selectedTopicId === topic.topicId;

            return (
              <div
                key={topic.topicId}
                className="bg-slate-900/80 border border-slate-800/80 hover:border-slate-700/80 rounded-xl p-5 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-xs px-2 py-0.5 rounded-md font-medium bg-slate-800 text-slate-300 border border-slate-700/50 uppercase tracking-wider">
                          {topic.category}
                        </span>
                        <DifficultyBadge difficulty={difficulty} />
                        <MasteryCategoryBadge category={masteryCategory} />
                      </div>
                      <h3 className="font-semibold text-base text-slate-100">{topic.topicName}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-bold text-slate-100">{topic.masteryPercentage}%</span>
                      <p className="text-[10px] text-slate-500 uppercase tracking-wider">Mastery</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                    {topic.description}
                  </p>

                  {/* Progress Bar */}
                  <div className="mt-4">
                    <div className="w-full bg-slate-800/80 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          masteryCategory === "strong"
                            ? "bg-emerald-500"
                            : masteryCategory === "developing"
                            ? "bg-amber-500"
                            : "bg-rose-500"
                        }`}
                        style={{ width: `${Math.max(4, topic.masteryPercentage)}%` }}
                      />
                    </div>
                  </div>

                  {/* Evidence & Confidence meta */}
                  <div className="mt-3 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/60 pt-3">
                    <div className="flex items-center gap-3">
                      <span>
                        <strong className="text-slate-200">{topic.independentSuccesses}</strong> independent
                      </span>
                      <span>
                        <strong className="text-slate-200">{topic.assistedSuccesses}</strong> assisted
                      </span>
                      {topic.failures > 0 && (
                        <span>
                          <strong className="text-rose-400">{topic.failures}</strong> failed
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <ConfidenceBadge confidence={topic.confidence} />
                      <TrendBadge trend={topic.recentTrend} />
                    </div>
                  </div>

                  {/* Prerequisites */}
                  {topic.prerequisites.length > 0 && (
                    <div className="mt-3 pt-2">
                      <span className="text-[11px] text-slate-500 font-medium">Prerequisites:</span>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {topic.prerequisites.map((p) => (
                          <span
                            key={p.prerequisiteId}
                            className={`text-[11px] px-2 py-0.5 rounded border ${
                              p.isSatisfied
                                ? "bg-emerald-950/30 text-emerald-300 border-emerald-800/50"
                                : "bg-slate-800/60 text-slate-400 border-slate-700/40"
                            }`}
                          >
                            {p.isSatisfied ? "✓" : "○"} {p.prerequisiteName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Expanded Explanation */}
                  {isExpanded && topic.explanation?.summary && (
                    <div className="mt-3 p-3 bg-slate-950/60 border border-slate-800 rounded-lg text-xs text-slate-300">
                      <p className="font-medium text-slate-200 mb-1">Deterministic Model Breakdown:</p>
                      <p className="text-slate-400 leading-relaxed">{topic.explanation.summary}</p>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between gap-2">
                  <button
                    onClick={() => setSelectedTopicId(isExpanded ? null : topic.topicId)}
                    className="text-xs text-slate-400 hover:text-slate-200 transition-colors"
                  >
                    {isExpanded ? "Hide calculation" : "View calculation"}
                  </button>

                  <Link
                    href={`/doctor`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white rounded-lg text-xs font-medium transition-colors border border-slate-700 hover:border-indigo-500"
                  >
                    <span>Practice in IDE</span>
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DifficultyBadge({ difficulty }: { difficulty: "beginner" | "intermediate" | "advanced" }) {
  if (difficulty === "beginner") {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-cyan-950/40 text-cyan-300 border border-cyan-800/40">
        Beginner
      </span>
    );
  }
  if (difficulty === "intermediate") {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-purple-950/40 text-purple-300 border border-purple-800/40">
        Intermediate
      </span>
    );
  }
  return (
    <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-pink-950/40 text-pink-300 border border-pink-800/40">
      Advanced
    </span>
  );
}

function MasteryCategoryBadge({ category }: { category: "strong" | "developing" | "attention" }) {
  if (category === "strong") {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-emerald-950/40 text-emerald-300 border border-emerald-800/40">
        Strong
      </span>
    );
  }
  if (category === "developing") {
    return (
      <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-amber-950/40 text-amber-300 border border-amber-800/40">
        Developing
      </span>
    );
  }
  return (
    <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-rose-950/40 text-rose-300 border border-rose-800/40">
      Attention
    </span>
  );
}

function ConfidenceBadge({ confidence }: { confidence: EvidenceConfidence }) {
  const styles = {
    low: "text-slate-500 bg-slate-800/40 border-slate-700/40",
    moderate: "text-amber-400/80 bg-amber-950/20 border-amber-800/30",
    high: "text-emerald-400/80 bg-emerald-950/20 border-emerald-800/30",
  }[confidence];

  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded border capitalize ${styles}`}>
      {confidence} conf.
    </span>
  );
}

function TrendBadge({ trend }: { trend: RecentTrend }) {
  if (trend === "improving") {
    return <span className="text-[10px] text-emerald-400 font-medium">↗ Improving</span>;
  }
  if (trend === "declining") {
    return <span className="text-[10px] text-rose-400 font-medium">↘ Declining</span>;
  }
  if (trend === "stable") {
    return <span className="text-[10px] text-slate-400 font-medium">→ Stable</span>;
  }
  return null;
}
