"use client";

import React, { useState } from "react";
import type {
  CodeHealthReport,
  HealthDimension,
  HealthStatus,
  HealthDimensionType,
  EvidenceSource,
  EvidenceSeverity,
} from "@/types/health";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ShieldAlert,
  Code2,
  Cpu,
  Eye,
  Zap,
  Info,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Search,
} from "lucide-react";

interface CodeHealthCardProps {
  report: CodeHealthReport;
}

export const CodeHealthCard: React.FC<CodeHealthCardProps> = ({ report }) => {
  const [expandedDimensions, setExpandedDimensions] = useState<
    Record<string, boolean>
  >({
    syntax: true,
    logic: true,
    memory: true,
    readability: false,
    efficiency: false,
  });

  const toggleDimension = (dimKey: string) => {
    setExpandedDimensions((prev) => ({
      ...prev,
      [dimKey]: !prev[dimKey],
    }));
  };

  const getStatusBadge = (status: HealthStatus) => {
    switch (status) {
      case "HEALTHY":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            HEALTHY
          </span>
        );
      case "WARNING":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            NEEDS ATTENTION
          </span>
        );
      case "ERROR":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/30">
            <XCircle className="w-3.5 h-3.5 text-red-400" />
            ISSUES DETECTED
          </span>
        );
      case "UNKNOWN":
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            INDETERMINATE
          </span>
        );
    }
  };

  const getDimensionIcon = (dimType: HealthDimensionType) => {
    switch (dimType) {
      case "syntax":
        return <Code2 className="w-4 h-4 text-cyan-400" />;
      case "logic":
        return <Cpu className="w-4 h-4 text-indigo-400" />;
      case "memory":
        return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      case "readability":
        return <Eye className="w-4 h-4 text-emerald-400" />;
      case "efficiency":
        return <Zap className="w-4 h-4 text-amber-400" />;
      default:
        return <Activity className="w-4 h-4 text-cyan-400" />;
    }
  };

  const getDimensionTitle = (dimType: HealthDimensionType) => {
    switch (dimType) {
      case "syntax":
        return "Syntax & Compilation";
      case "logic":
        return "Logic & Execution Behavior";
      case "memory":
        return "Memory Safety & Bounds";
      case "readability":
        return "Code Readability & Style";
      case "efficiency":
        return "Algorithm Efficiency & Resources";
      default:
        return dimType;
    }
  };

  const getSourceBadge = (source: EvidenceSource) => {
    switch (source) {
      case "compiler":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-red-950/80 text-red-400 border border-red-800/60">
            Compiler Diagnostic
          </span>
        );
      case "runtime":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-purple-950/80 text-purple-300 border border-purple-800/60">
            Runtime Signal
          </span>
        );
      case "execution":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-sky-950/80 text-sky-300 border border-sky-800/60">
            Execution Status
          </span>
        );
      case "static_analysis":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-800 text-slate-300 border border-slate-700">
            Static Fact
          </span>
        );
      case "ai_inference":
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-indigo-400" />
            AI Inference
          </span>
        );
      default:
        return (
          <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-slate-800 text-slate-400 border border-slate-700">
            {source}
          </span>
        );
    }
  };

  const getSeverityIndicator = (severity: EvidenceSeverity) => {
    switch (severity) {
      case "error":
        return <span className="w-2 h-2 rounded-full bg-red-400 flex-shrink-0" />;
      case "warning":
        return <span className="w-2 h-2 rounded-full bg-amber-400 flex-shrink-0" />;
      case "info":
      default:
        return <span className="w-2 h-2 rounded-full bg-cyan-400 flex-shrink-0" />;
    }
  };

  return (
    <div className="flex flex-col w-full bg-slate-900/95 border border-cyan-500/30 rounded-2xl p-5 shadow-2xl backdrop-blur gap-5 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-indigo-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400 shadow-md">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-100">
                Code Health Report
              </h3>
              <Sparkles className="w-4 h-4 text-cyan-400" />
            </div>
            <p className="text-xs text-slate-400">
              Evidence-based dimensional evaluation &amp; grounded diagnostics
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
              Overall Status
            </div>
          </div>
          {getStatusBadge(report.overallStatus)}
        </div>
      </div>

      {/* Primary Issue Highlight (if any) */}
      {report.primaryIssue && (
        <div className="p-4 bg-rose-950/30 border border-rose-500/40 rounded-xl flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-300">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span>Primary Issue</span>
            </div>
            {report.primaryIssue.underlyingConcept && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-rose-950/80 text-rose-300 border border-rose-800/60 font-semibold">
                {report.primaryIssue.underlyingConcept}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm font-semibold text-rose-100">
            {report.primaryIssue.title}
          </p>
          <div className="text-xs text-rose-200/90 pt-1 border-t border-rose-900/50">
            {report.primaryIssue.explanation}
          </div>
        </div>
      )}

      {/* 5 Health Dimensions Breakdown */}
      <div className="flex flex-col gap-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-cyan-400" />
          Dimensional Health Breakdown
        </h4>

        <div className="space-y-3">
          {report.dimensions.map((dim: HealthDimension) => {
            const isExpanded = !!expandedDimensions[dim.dimension];
            const title = getDimensionTitle(dim.dimension);

            return (
              <div
                key={dim.dimension}
                className="bg-slate-950/60 border border-slate-800 rounded-xl overflow-hidden transition"
              >
                {/* Header row */}
                <button
                  type="button"
                  onClick={() => toggleDimension(dim.dimension)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-900/40 transition cursor-pointer"
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex-shrink-0">
                      {getDimensionIcon(dim.dimension)}
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-200">
                        {title}
                      </div>
                      <div className="text-xs text-slate-400 line-clamp-1">
                        {dim.summary}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {getStatusBadge(dim.status)}
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {/* Expanded content */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-slate-800/80 flex flex-col gap-3.5 text-xs">
                    {/* Summary */}
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                        Assessment
                      </div>
                      <p className="text-slate-300 leading-relaxed">
                        {dim.summary}
                      </p>
                    </div>

                    {/* Observable Evidence List */}
                    {dim.evidence.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Grounded Evidence ({dim.evidence.length})
                        </div>
                        <div className="space-y-1.5">
                          {dim.evidence.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 bg-slate-900/80 border border-slate-800/80 rounded-lg flex flex-col gap-1 text-slate-300"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  {getSeverityIndicator(item.severity)}
                                  {getSourceBadge(item.source)}
                                </div>
                                {item.location?.line && (
                                  <span className="text-[11px] font-mono text-amber-400 font-semibold">
                                    Line {item.location.line}
                                    {item.location.column
                                      ? `:${item.location.column}`
                                      : ""}
                                  </span>
                                )}
                              </div>
                              <p className="text-slate-200 mt-1 font-mono text-[11px] break-words">
                                {item.message}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="p-2.5 bg-slate-900/40 rounded-lg text-slate-400 italic">
                        No adverse evidence observed for this dimension.
                      </div>
                    )}

                    {/* Dimension Limitations / Disclaimers */}
                    {dim.limitations && dim.limitations.length > 0 && (
                      <div className="p-2.5 bg-indigo-950/20 border border-indigo-900/40 rounded-lg text-indigo-300/90 text-[11px] leading-relaxed">
                        <div className="font-semibold text-indigo-200 mb-0.5">
                          Analysis Scope &amp; Limitations:
                        </div>
                        <ul className="list-disc list-inside space-y-0.5 text-indigo-300/80">
                          {dim.limitations.map((lim, idx) => (
                            <li key={idx}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Global Recommendations */}
      {report.recommendations && report.recommendations.length > 0 && (
        <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl flex flex-col gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span>Priority Next Steps</span>
          </div>
          <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
            {report.recommendations.map((rec, idx) => (
              <li key={idx} className="leading-relaxed">
                {rec}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Global Disclaimer / Honest Limitations */}
      <div className="p-3 bg-slate-950/40 border border-slate-800/60 rounded-xl text-[11px] text-slate-400 flex items-start gap-2 leading-relaxed">
        <Info className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-300">Assessment Integrity:</strong> Code
          health evaluations synthesize compiler diagnostics, runtime outputs,
          and AI pedagogical inferences. Passing static or single-input checks
          does not prove mathematical or memory-safety correctness across all
          edge cases.
        </div>
      </div>
    </div>
  );
};
