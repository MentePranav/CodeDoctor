"use client";

import React from "react";
import { Stethoscope, Sparkles } from "lucide-react";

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
    <div className="flex items-center gap-3 bg-slate-900/90 border border-slate-800 px-3 py-1.5 rounded-xl shadow-inner">
      <div className="flex items-center gap-2">
        <div
          className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors ${
            enabled
              ? "bg-cyan-500/20 text-cyan-400 border border-cyan-500/40"
              : "bg-slate-800 text-slate-400 border border-slate-700"
          }`}
        >
          {enabled ? (
            <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
          ) : (
            <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </div>
        <div className="flex flex-col">
          <span className="text-xs font-semibold text-slate-200">
            CodeDoctor AI Mode
          </span>
          <span className="text-[10px] text-slate-400">
            {enabled ? "AI Tutor Activated (Preview)" : "Standard IDE Mode"}
          </span>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={enabled}
        aria-label="Toggle CodeDoctor AI Mode"
        disabled={disabled}
        onClick={() => onToggle(!enabled)}
        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 focus:ring-offset-slate-950 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          enabled ? "bg-cyan-500" : "bg-slate-700"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            enabled ? "translate-x-6" : "translate-x-1"
          }`}
        />
      </button>
    </div>
  );
};
