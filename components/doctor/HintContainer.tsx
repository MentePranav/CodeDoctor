"use client";

import React, { useState, useEffect, useCallback } from "react";
import type { Hint, SolutionReveal, ProgressiveHintLevel } from "@/types/hint";
import { HINT_LEVEL_NAMES, HINT_LEVEL_DESCRIPTIONS } from "@/types/hint";
import {
  Lightbulb,
  Sparkles,
  ChevronRight,
  Loader2,
  AlertTriangle,
  Code2,
  CheckCircle2,
  HelpCircle,
  BookOpen,
  Compass,
  Zap,
  Eye,
} from "lucide-react";

interface HintContainerProps {
  diagnosisId: string;
}

export const HintContainer: React.FC<HintContainerProps> = ({ diagnosisId }) => {
  const [hints, setHints] = useState<Hint[]>([]);
  const [solution, setSolution] = useState<SolutionReveal | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isLoadingSolution, setIsLoadingSolution] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSolutionModal, setShowSolutionModal] = useState<boolean>(false);

  // Fetch initial hint state for this diagnosis
  const fetchHintState = useCallback(async () => {
    try {
      const res = await fetch(`/api/hints?diagnosisId=${encodeURIComponent(diagnosisId)}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setHints(data.data.hints || []);
        if (data.data.solution) {
          setSolution(data.data.solution);
        }
      }
    } catch {
      // Non-blocking initial fetch error
    }
  }, [diagnosisId]);

  useEffect(() => {
    fetchHintState();
  }, [fetchHintState]);

  // Request next sequential hint
  const handleRequestNextHint = async () => {
    const nextLevel = (hints.length + 1) as ProgressiveHintLevel;
    if (nextLevel > 4 || isLoading) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/hints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diagnosisId,
          level: nextLevel,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || data.error || "Failed to generate hint.");
        return;
      }

      setHints((prev) => {
        // Prevent duplicate appending
        if (prev.some((h) => h.hintLevel === data.data.hint.hintLevel)) {
          return prev;
        }
        return [...prev, data.data.hint];
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Network error requesting hint.");
    } finally {
      setIsLoading(false);
    }
  };

  // Request solution reveal
  const handleRevealSolution = async () => {
    if (isLoadingSolution) return;
    setIsLoadingSolution(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/hints/reveal-solution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diagnosisId }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setErrorMessage(data.error?.message || data.error || "Failed to reveal solution.");
        return;
      }

      setSolution(data.data.solution);
      setShowSolutionModal(false);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Network error revealing solution.");
    } finally {
      setIsLoadingSolution(false);
    }
  };

  const getHintIcon = (level: number) => {
    switch (level) {
      case 1:
        return <HelpCircle className="w-4 h-4 text-cyan-400" />;
      case 2:
        return <BookOpen className="w-4 h-4 text-indigo-400" />;
      case 3:
        return <Compass className="w-4 h-4 text-amber-400" />;
      case 4:
        return <Zap className="w-4 h-4 text-emerald-400" />;
      default:
        return <Lightbulb className="w-4 h-4 text-cyan-400" />;
    }
  };

  const nextLevelToUnlock = (hints.length + 1) as ProgressiveHintLevel;

  return (
    <div className="flex flex-col w-full bg-slate-900/90 border border-indigo-500/30 rounded-2xl p-5 shadow-2xl backdrop-blur gap-4 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
            <Lightbulb className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              Progressive Socratic Hints
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            </h3>
            <span className="text-[11px] text-slate-400">
              Layered clues to help you solve it independently
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs px-2.5 py-1 rounded-full font-semibold border bg-indigo-500/10 text-indigo-300 border-indigo-500/30">
            {hints.length} / 4 Hints Unlocked
          </span>
        </div>
      </div>

      {/* Error Message */}
      {errorMessage && (
        <div className="flex items-center gap-2 p-3 bg-red-950/40 border border-red-800/60 rounded-xl text-xs text-red-300">
          <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Unlocked Hints List */}
      {hints.length > 0 ? (
        <div className="flex flex-col gap-3">
          {hints.map((hint) => {
            const level = hint.hintLevel as ProgressiveHintLevel;
            return (
              <div
                key={hint.id || hint.hintLevel}
                className="flex flex-col gap-2 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl animate-fadeIn"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                    {getHintIcon(level)}
                    <span className="text-indigo-300 font-mono">
                      HINT {level}: {HINT_LEVEL_NAMES[level]}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500">
                    {HINT_LEVEL_DESCRIPTIONS[level]}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pl-6">
                  {hint.hintText}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center p-6 bg-slate-950/40 border border-dashed border-slate-800 rounded-xl text-center gap-2">
          <Lightbulb className="w-8 h-8 text-slate-600 animate-pulse" />
          <p className="text-xs text-slate-400 font-medium">
            Stuck on what to do next? Request a small nudge to get pointed in the right direction.
          </p>
        </div>
      )}

      {/* Action Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {/* Next Hint Button */}
        {nextLevelToUnlock <= 4 && !solution ? (
          <button
            type="button"
            onClick={handleRequestNextHint}
            disabled={isLoading || isLoadingSolution}
            aria-label={`Request Hint Level ${nextLevelToUnlock}`}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-indigo-950/40 transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating Hint {nextLevelToUnlock}...</span>
              </>
            ) : (
              <>
                <span>Request Hint {nextLevelToUnlock} ({HINT_LEVEL_NAMES[nextLevelToUnlock]})</span>
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        ) : hints.length === 4 && !solution ? (
          <div className="flex items-center gap-2 text-xs text-amber-300 font-medium bg-amber-950/30 px-3 py-1.5 rounded-lg border border-amber-500/20">
            <CheckCircle2 className="w-4 h-4 text-amber-400" />
            <span>You&apos;ve unlocked all 4 progressive hints! Try testing your fix in the editor.</span>
          </div>
        ) : null}

        {/* Reveal Solution Button */}
        {!solution && (
          <button
            type="button"
            onClick={() => setShowSolutionModal(true)}
            disabled={isLoading || isLoadingSolution}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-red-400 hover:bg-red-500/10 border border-slate-700 hover:border-red-500/30 rounded-xl transition cursor-pointer ml-auto"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Reveal Solution</span>
          </button>
        )}
      </div>

      {/* Solution Reveal Confirmation Modal */}
      {showSolutionModal && !solution && (
        <div className="flex flex-col gap-3 p-4 bg-red-950/30 border border-red-500/40 rounded-xl animate-fadeIn">
          <div className="flex items-center gap-2 text-xs font-bold text-red-300 uppercase">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <span>Confirm Solution Reveal</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            Revealing the solution will show the complete code fix directly. For the best learning experience, we recommend trying to fix the bug yourself first using the progressive hints.
          </p>
          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowSolutionModal(false)}
              className="px-3 py-1 text-xs text-slate-300 hover:bg-slate-800 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleRevealSolution}
              disabled={isLoadingSolution}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg shadow transition cursor-pointer"
            >
              {isLoadingSolution ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Revealing...</span>
                </>
              ) : (
                <span>Yes, Reveal Solution</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Revealed Solution Card */}
      {solution && (
        <div className="flex flex-col gap-3 p-4 bg-slate-950/80 border border-emerald-500/40 rounded-xl animate-fadeIn">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase tracking-wider">
              <Code2 className="w-4 h-4 text-emerald-400" />
              <span>Full Solution Fix</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
              REVEALED
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] text-slate-400 font-semibold">Recommended Fix:</span>
            <pre className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-xs font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap">
              {solution.solutionCode}
            </pre>
          </div>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-slate-400 font-semibold">Why this works:</span>
            <p className="text-xs text-slate-300 leading-relaxed">
              {solution.explanation}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
