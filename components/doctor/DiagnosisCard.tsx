"use client";

import React from "react";
import type { Diagnosis } from "@/types/diagnosis";
import {
  Stethoscope,
  Lightbulb,
  AlertTriangle,
  Brain,
  Search,
  BookOpen,
  Sparkles,
} from "lucide-react";

interface DiagnosisCardProps {
  diagnosis: Diagnosis;
}

export const DiagnosisCard: React.FC<DiagnosisCardProps> = ({ diagnosis }) => {
  const getSeverityBadgeClass = (severity: string) => {
    switch (severity) {
      case "critical":
        return "bg-red-500/10 text-red-400 border-red-500/30";
      case "warning":
        return "bg-amber-500/10 text-amber-400 border-amber-500/30";
      case "pedagogical_nudge":
        return "bg-cyan-500/10 text-cyan-300 border-cyan-500/30";
      case "optimization":
        return "bg-emerald-500/10 text-emerald-300 border-emerald-500/30";
      default:
        return "bg-slate-800 text-slate-400 border-slate-700";
    }
  };

  return (
    <div className="flex flex-col w-full bg-slate-900/90 border border-cyan-500/30 rounded-2xl p-5 shadow-2xl backdrop-blur gap-4 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
            <Stethoscope className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              CodeDoctor Diagnosis
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            </h3>
            <span className="text-[11px] text-slate-400">
              AI Pedagogical Root-Cause Analysis
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs px-2.5 py-1 rounded-full font-semibold border ${getSeverityBadgeClass(
              diagnosis.severity
            )}`}
          >
            {diagnosis.severity.toUpperCase()}
          </span>

          <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
            {Math.round(diagnosis.confidence * 100)}% confidence
          </span>
        </div>
      </div>

      {/* Section 1: Primary Root Cause */}
      <div className="flex flex-col gap-1.5 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          <span>Primary Issue</span>
        </div>
        <p className="text-xs sm:text-sm font-semibold text-slate-200 leading-relaxed">
          {diagnosis.rootCause}
        </p>
      </div>

      {/* Section 2: Pedagogical Explanation */}
      <div className="flex flex-col gap-1.5 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl">
        <div className="flex items-center gap-2 text-xs font-bold text-cyan-300 uppercase tracking-wider">
          <Lightbulb className="w-3.5 h-3.5 text-cyan-400" />
          <span>Why This Happens</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          {diagnosis.explanation}
        </p>
      </div>

      {/* Section 3: Underlying Concept & Misconception Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Concept Card */}
        <div className="flex flex-col gap-1.5 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 uppercase tracking-wider">
            <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
            <span>Core Concept</span>
          </div>
          <span className="text-xs sm:text-sm font-mono font-medium text-slate-200">
            {diagnosis.underlyingConcept}
          </span>
          <span className="text-[11px] text-slate-400">
            Category: <strong className="text-slate-300">{diagnosis.bugCategory}</strong>
          </span>
        </div>

        {/* Misconception Card (if detected) */}
        {diagnosis.misconception && diagnosis.misconception.detected ? (
          <div className="flex flex-col gap-1.5 p-3.5 bg-indigo-950/30 border border-indigo-500/30 rounded-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-indigo-300 uppercase tracking-wider">
                <Brain className="w-3.5 h-3.5 text-indigo-400" />
                <span>Detected Misconception</span>
              </div>
              <span className="text-[10px] text-indigo-300 font-mono">
                {Math.round(diagnosis.misconception.confidence * 100)}% match
              </span>
            </div>
            <span className="text-xs font-semibold text-indigo-200">
              {diagnosis.misconception.concept}
            </span>
            {diagnosis.misconception.explanation && (
              <p className="text-[11px] text-slate-300 leading-snug">
                {diagnosis.misconception.explanation}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl justify-center">
            <span className="text-xs text-slate-500 italic">
              No systematic misconception detected.
            </span>
          </div>
        )}
      </div>

      {/* Section 4: Grounded Observable Evidence */}
      {diagnosis.evidence && diagnosis.evidence.length > 0 && (
        <div className="flex flex-col gap-2 p-3.5 bg-slate-950/60 border border-slate-800 rounded-xl">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
            <Search className="w-3.5 h-3.5 text-cyan-400" />
            <span>Grounded Evidence</span>
          </div>

          <div className="flex flex-col gap-1.5">
            {diagnosis.evidence.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2 text-xs font-mono text-slate-300 bg-slate-900/80 p-2 rounded-lg border border-slate-800"
              >
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 font-bold uppercase">
                  {item.type}
                </span>
                {item.location?.line && (
                  <span className="text-[11px] text-amber-400 font-semibold">
                    Line {item.location.line}
                    {item.location.column ? `:${item.location.column}` : ""}:
                  </span>
                )}
                <span className="flex-1 text-slate-300">{item.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
