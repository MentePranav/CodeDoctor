"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Zap,
  Target,
  Clock,
  ArrowRight,
  Code2,
  AlertTriangle,
  Lightbulb,
  BookOpen,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import type { StudentProgressAnalytics } from "@/types/progress";
import type { PersonalizedLearningPath } from "@/types/learning";

export function DashboardView() {
  const [progress, setProgress] = useState<StudentProgressAnalytics | null>(null);
  const [learningPath, setLearningPath] = useState<PersonalizedLearningPath | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadDashboardData() {
      try {
        setLoading(true);
        setError(null);

        const [progressRes, pathRes] = await Promise.all([
          fetch("/api/progress"),
          fetch("/api/learning/path"),
        ]);

        if (progressRes.status === 401 || pathRes.status === 401) {
          setError("Please sign in to view your personalized dashboard.");
          return;
        }

        const progressJson = await progressRes.json();
        const pathJson = await pathRes.json();

        if (isMounted) {
          if (progressRes.ok && progressJson.success) {
            setProgress(progressJson.data);
          }
          if (pathRes.ok && pathJson.success) {
            setLearningPath(pathJson.data);
          }
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load dashboard data");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16 text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Loading Learning Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 max-w-5xl mx-auto w-full">
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
          <h2 className="text-lg font-bold text-slate-200">Authentication Required</h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">{error}</p>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              href="/login?redirectTo=/dashboard"
              className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl transition"
            >
              Sign In
            </Link>
            <Link
              href="/doctor"
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition"
            >
              Try Compiler Anonymously
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const overview = progress?.overview;
  const recommendedTopics = learningPath?.recommendedTopics || [];
  const misconceptions = progress?.misconceptions || [];

  return (
    <div className="space-y-8 max-w-6xl mx-auto w-full pb-12">
      {/* Welcome & Quick Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 bg-gradient-to-r from-slate-900/90 via-slate-900/70 to-indigo-950/40 border border-slate-800 rounded-2xl shadow-xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 text-[11px] font-semibold border border-cyan-500/20">
            <Sparkles className="w-3 h-3" />
            <span>Learning Dashboard</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Welcome Back</h1>
          <p className="text-xs text-slate-400">
            Track your problem-solving metrics, concept mastery, and personalized focus recommendations.
          </p>
        </div>

        <Link
          href="/doctor"
          className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-950/40 transition shrink-0"
        >
          <Code2 className="w-4 h-4" />
          <span>Resume Coding in IDE</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Problems Solved */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Problems Solved</span>
            <Award className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-slate-100">{overview?.solvedCount ?? 0}</div>
          <p className="text-[11px] text-slate-500">Across verified submissions</p>
        </div>

        {/* Independent Solve Rate */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Independent Solves</span>
            <Zap className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-400">
            {overview?.independentSuccessRate !== null && overview?.independentSuccessRate !== undefined
              ? `${Math.round(overview.independentSuccessRate * 100)}%`
              : "N/A"}
          </div>
          <p className="text-[11px] text-slate-500">Solved without hints</p>
        </div>

        {/* Total Attempts */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">Total Attempts</span>
            <Clock className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-bold text-slate-100">{overview?.totalAttempts ?? 0}</div>
          <p className="text-[11px] text-slate-500">Code runs recorded</p>
        </div>

        {/* First Attempt Rate */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">First-Try Rate</span>
            <Target className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400">
            {overview?.firstAttemptSuccessRate !== null && overview?.firstAttemptSuccessRate !== undefined
              ? `${Math.round(overview.firstAttemptSuccessRate * 100)}%`
              : "N/A"}
          </div>
          <p className="text-[11px] text-slate-500">Solved on initial run</p>
        </div>
      </div>

      {/* Two-Column Section: Recommended Learning Focus & Misconceptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recommended Learning Focus */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-cyan-400">
                <Target className="w-5 h-5" />
                <h2 className="text-sm font-bold text-slate-100">Recommended Learning Focus</h2>
              </div>
              <Link href="/progress" className="text-xs text-cyan-400 hover:underline">
                View Full Path
              </Link>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Topics prioritized by your deterministic prerequisite model and evidence gaps.
            </p>

            {recommendedTopics.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-800 rounded-xl">
                <BookOpen className="w-6 h-6 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400 font-medium">No active recommendations</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Solve problems in the IDE to calibrate your learning path.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {recommendedTopics.slice(0, 3).map((item) => (
                  <div
                    key={item.topicId}
                    className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xs font-bold text-slate-200">{item.topicName}</h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        {item.reasons.length > 0 ? item.reasons[0] : `${item.masteryPercentage}% mastery`}
                      </p>
                    </div>
                    <Link
                      href="/doctor"
                      className="px-2.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-[11px] font-semibold rounded-lg shrink-0 transition"
                    >
                      Practice
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <Link
              href="/topics"
              className="text-xs text-slate-400 hover:text-cyan-400 font-medium flex items-center justify-between group"
            >
              <span>Explore all curriculum concepts</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Recurring Misconceptions & Diagnostic Findings */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-indigo-400">
                <Lightbulb className="w-5 h-5" />
                <h2 className="text-sm font-bold text-slate-100">Recurring Misconceptions</h2>
              </div>
              <span className="text-[11px] font-mono text-slate-500">From AI Diagnoses</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Common conceptual pitfalls observed during your CodeDoctor debug sessions.
            </p>

            {misconceptions.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-800 rounded-xl">
                <CheckCircle2 className="w-6 h-6 text-emerald-500/60 mx-auto mb-2" />
                <p className="text-xs text-slate-300 font-medium">No recurring misconceptions</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Great job! As you diagnose bugs with CodeDoctor, recurring patterns appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {misconceptions.slice(0, 3).map((item) => (
                  <div
                    key={item.id || item.category}
                    className="p-3 bg-slate-950/60 border border-slate-800/80 rounded-xl flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xs font-bold text-slate-200 capitalize">
                        {item.name || item.category.replace(/_/g, " ")}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        {item.exampleDescription || `${item.count} ${item.count === 1 ? "occurrence" : "occurrences"} recorded`}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                      {item.count}x
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800/80">
            <Link
              href="/history"
              className="text-xs text-slate-400 hover:text-indigo-400 font-medium flex items-center justify-between group"
            >
              <span>Review past submission diagnoses</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

