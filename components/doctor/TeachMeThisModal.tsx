"use client";

import React from "react";
import type { TeachOutput } from "@/types/teach";
import {
  BookOpen,
  Sparkles,
  X,
  Loader2,
  AlertTriangle,
  Lightbulb,
  CheckCircle2,
  Code2,
} from "lucide-react";

interface TeachMeThisModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedCode: string;
  teachOutput: TeachOutput | null;
  isLoading: boolean;
  isDeepLoading?: boolean;
  errorMessage?: string | null;
  onExplainMore?: () => void;
}

export const TeachMeThisModal: React.FC<TeachMeThisModalProps> = ({
  isOpen,
  onClose,
  selectedCode,
  teachOutput,
  isLoading,
  isDeepLoading = false,
  errorMessage = null,
  onExplainMore,
}) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="teach-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn"
    >
      <div className="flex flex-col w-full max-w-xl bg-slate-900 border border-cyan-500/40 rounded-2xl shadow-2xl overflow-hidden max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-slate-900 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="teach-modal-title"
                className="text-sm font-bold text-slate-100 flex items-center gap-1.5"
              >
                Teach Me This
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              </h3>
              <p className="text-[11px] text-slate-400">
                Pedagogical explanation of your selected code
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close teaching modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex flex-col p-5 overflow-y-auto gap-4 text-xs sm:text-sm">
          {/* Selected Code Chip */}
          <div className="flex flex-col gap-1.5 p-3 bg-slate-950/80 border border-slate-800 rounded-xl">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Code2 className="w-3.5 h-3.5 text-cyan-400" />
              Selected Fragment
            </span>
            <pre className="font-mono text-xs text-cyan-300 whitespace-pre-wrap break-words max-h-28 overflow-y-auto">
              {selectedCode}
            </pre>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center py-8 gap-3 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
              <span className="text-xs font-semibold text-slate-300">
                Teaching... formulating pedagogical explanation
              </span>
            </div>
          )}

          {/* Error Message */}
          {!isLoading && errorMessage && (
            <div className="flex items-start gap-2.5 p-3.5 bg-amber-950/40 border border-amber-800/60 rounded-xl text-xs text-amber-300">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Teaching Output Content */}
          {!isLoading && teachOutput && (
            <div className="flex flex-col gap-4 animate-fadeIn">
              {/* Core Explanation */}
              <div className="flex flex-col gap-1.5 p-4 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Lightbulb className="w-3.5 h-3.5 text-cyan-400" />
                  <span>What This Means &amp; Why It Works</span>
                </div>
                <p className="text-slate-200 leading-relaxed text-xs sm:text-sm">
                  {teachOutput.explanation}
                </p>
              </div>

              {/* Key Points */}
              {teachOutput.keyPoints && teachOutput.keyPoints.length > 0 && (
                <div className="flex flex-col gap-2 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Key Takeaways</span>
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {teachOutput.keyPoints.map((point, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-cyan-400 font-bold">•</span>
                        <span className="leading-snug">{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Illustrative Example (if present) */}
              {teachOutput.example && (
                <div className="flex flex-col gap-1.5 p-3.5 bg-slate-950/60 border border-slate-800/80 rounded-xl">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                    Example Usage:
                  </div>
                  <pre className="font-mono text-xs text-slate-200 bg-slate-900 p-2.5 rounded-lg border border-slate-800 whitespace-pre-wrap overflow-x-auto">
                    {teachOutput.example}
                  </pre>
                </div>
              )}

              {/* Common Mistake Note (if present) */}
              {teachOutput.commonMistake && (
                <div className="flex flex-col gap-1 p-3 bg-amber-950/20 border border-amber-500/30 rounded-xl text-xs text-amber-200/90">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Common Pitfall</span>
                  </div>
                  <p className="leading-snug">{teachOutput.commonMistake}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 border-t border-slate-800 gap-3">
          <div>
            {!isLoading &&
              teachOutput &&
              teachOutput.detailLevel === "concise" &&
              onExplainMore && (
                <button
                  type="button"
                  onClick={onExplainMore}
                  disabled={isDeepLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 hover:text-indigo-200 rounded-lg text-xs font-semibold transition cursor-pointer disabled:opacity-50"
                >
                  {isDeepLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Elaborating...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Explain More</span>
                    </>
                  )}
                </button>
              )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
