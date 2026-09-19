"use client";

import React, { useState } from "react";
import type { ExecutionStatus } from "@/types/submission";
import { Terminal, ArrowDownToLine, Clock, Hash, CheckCircle2, AlertCircle, XCircle, Info } from "lucide-react";

export interface ExecutionResultUI {
  status: ExecutionStatus | "idle";
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number | null;
  memoryKb: number | null;
}

interface IOConsoleProps {
  stdin: string;
  onStdinChange: (value: string) => void;
  result: ExecutionResultUI;
  isRunning?: boolean;
}

export const IOConsole: React.FC<IOConsoleProps> = ({
  stdin,
  onStdinChange,
  result,
  isRunning = false,
}) => {
  const [activeTab, setActiveTab] = useState<"output" | "input">("output");

  const getStatusBadge = (status: ExecutionStatus | "idle") => {
    switch (status) {
      case "idle":
        return (
          <span className="flex items-center gap-1 text-slate-500 text-xs">
            <Info className="w-3.5 h-3.5" /> Ready
          </span>
        );
      case "completed":
        return (
          <span className="flex items-center gap-1 text-emerald-400 text-xs font-medium">
            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
          </span>
        );
      case "compile_error":
        return (
          <span className="flex items-center gap-1 text-amber-400 text-xs font-medium">
            <AlertCircle className="w-3.5 h-3.5" /> Compilation Error
          </span>
        );
      case "runtime_error":
        return (
          <span className="flex items-center gap-1 text-red-400 text-xs font-medium">
            <XCircle className="w-3.5 h-3.5" /> Runtime Error
          </span>
        );
      case "time_limit_exceeded":
        return (
          <span className="flex items-center gap-1 text-amber-400 text-xs font-medium">
            <Clock className="w-3.5 h-3.5" /> Time Limit Exceeded
          </span>
        );
      case "system_error":
        return (
          <span className="flex items-center gap-1 text-rose-400 text-xs font-medium">
            <AlertCircle className="w-3.5 h-3.5" /> Backend Notice
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-slate-400 text-xs">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col w-full bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Console Tab Header */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("output")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "output"
                ? "bg-slate-800 text-cyan-300 border border-slate-700 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Output</span>
            {result.status !== "idle" && (
              <span className="w-2 h-2 rounded-full bg-cyan-400 ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("input")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "input"
                ? "bg-slate-800 text-cyan-300 border border-slate-700 shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <ArrowDownToLine className="w-3.5 h-3.5" />
            <span>Standard Input (stdin)</span>
            {stdin.length > 0 && (
              <span className="text-[10px] text-slate-500 font-mono">
                ({stdin.length})
              </span>
            )}
          </button>
        </div>

        {/* Telemetry info when output active */}
        {activeTab === "output" && (
          <div className="flex items-center gap-3 text-xs">
            {isRunning ? (
              <span className="flex items-center gap-1.5 text-cyan-400 animate-pulse font-medium">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                Executing...
              </span>
            ) : (
              <>
                {getStatusBadge(result.status)}
                {result.exitCode !== null && (
                  <span className="hidden sm:flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                    <Hash className="w-3 h-3 text-slate-500" /> Exit: {result.exitCode}
                  </span>
                )}
                {result.durationMs !== null && (
                  <span className="hidden sm:flex items-center gap-1 text-slate-400 font-mono text-[11px]">
                    <Clock className="w-3 h-3 text-slate-500" /> {result.durationMs}ms
                  </span>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Tab Content Body */}
      <div className="min-h-[140px] max-h-[220px] overflow-auto p-3 bg-slate-950/90 font-mono text-xs">
        {activeTab === "input" ? (
          <div className="flex flex-col h-full">
            <textarea
              value={stdin}
              onChange={(e) => onStdinChange(e.target.value)}
              aria-label="Standard Input (stdin)"
              placeholder="Provide program standard input (stdin) here..."
              className="w-full h-full min-h-[120px] bg-transparent text-slate-200 font-mono text-xs resize-none outline-none border-none placeholder:text-slate-600"
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {isRunning ? (
              <div className="flex items-center gap-2 text-cyan-400 py-4">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>Sending execution request to server boundary...</span>
              </div>
            ) : result.status === "idle" ? (
              <div className="text-slate-600 italic py-2">
                Program output and compiler messages will appear here after clicking &quot;Run&quot;.
              </div>
            ) : (
              <>
                {/* Standard Output */}
                {result.stdout && (
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Standard Output:
                    </span>
                    <pre className="text-emerald-300 whitespace-pre-wrap break-all leading-5">
                      {result.stdout}
                    </pre>
                  </div>
                )}

                {/* Standard Error / Diagnostics */}
                {result.stderr && (
                  <div className="flex flex-col">
                    <span className="text-[10px] uppercase font-bold text-rose-400 mb-1">
                      {result.status === "system_error" ? "System Notice:" : "Diagnostics / Stderr:"}
                    </span>
                    <pre className="text-rose-300 bg-rose-950/30 border border-rose-900/50 p-2.5 rounded-lg whitespace-pre-wrap break-all leading-5">
                      {result.stderr}
                    </pre>
                  </div>
                )}

                {!result.stdout && !result.stderr && (
                  <div className="text-slate-500 italic">
                    (Program completed with no output)
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
