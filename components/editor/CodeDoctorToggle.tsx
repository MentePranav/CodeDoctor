"use client";

import React from "react";
import { Terminal, Sparkles } from "lucide-react";

interface CodeDoctorToggleProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  disabled?: boolean;
}

export const CodeDoctorToggle: React.FC<CodeDoctorToggleProps> = ({
  enabled,
  onToggle,
  disabled = false,
}) => {
  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="mode-selector"
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 uppercase tracking-wider"
      >
        {enabled ? (
          <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" aria-hidden="true" />
        ) : (
          <Terminal className="w-4 h-4 text-slate-400" aria-hidden="true" />
        )}
        <span>Mode:</span>
      </label>

      <div
        id="mode-selector"
        role="group"
        aria-label="Editor Mode Selection"
        className="inline-flex rounded-lg bg-slate-950 p-1 border border-slate-800"
      >
        <button
          type="button"
          onClick={() => onToggle(false)}
          disabled={disabled}
          aria-pressed={!enabled}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            !enabled
              ? "bg-slate-800 text-slate-100 shadow-sm border border-slate-700/80"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Normal Compiler
        </button>

        <button
          type="button"
          onClick={() => onToggle(true)}
          disabled={disabled}
          aria-pressed={enabled}
          className={`px-3 py-1.5 rounded-md text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            enabled
              ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>CodeDoctor</span>
        </button>
      </div>
    </div>
  );
};

