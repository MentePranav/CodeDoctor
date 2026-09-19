"use client";

import React, { useState, useCallback } from "react";
import type { SupportedLanguage } from "@/types/submission";
import { getLanguageDefinition } from "@/config/languages";
import { LanguageSelector } from "./LanguageSelector";
import { CodeDoctorToggle } from "./CodeDoctorToggle";
import { CodeEditor } from "./CodeEditor";
import { IOConsole, type ExecutionResultUI } from "./IOConsole";
import { Play, Loader2, AlertTriangle, ShieldCheck } from "lucide-react";

export const IDEContainer: React.FC = () => {
  const [language, setLanguage] = useState<SupportedLanguage>("c");
  const [sourceCode, setSourceCode] = useState<string>(getLanguageDefinition("c").defaultTemplate);
  const [stdin, setStdin] = useState<string>("");
  const [codeDoctorEnabled, setCodeDoctorEnabled] = useState<boolean>(false);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [executionResult, setExecutionResult] = useState<ExecutionResultUI>({
    status: "idle",
    stdout: "",
    stderr: "",
    exitCode: null,
    durationMs: null,
    memoryKb: null,
  });

  // Handle language switch
  const handleSelectLanguage = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    const def = getLanguageDefinition(newLang);
    setSourceCode(def.defaultTemplate);
    setExecutionResult({
      status: "idle",
      stdout: "",
      stderr: "",
      exitCode: null,
      durationMs: null,
      memoryKb: null,
    });
    setErrorMessage(null);
  };

  // Reset to default template
  const handleResetTemplate = () => {
    const def = getLanguageDefinition(language);
    setSourceCode(def.defaultTemplate);
  };

  // Execute Code
  const handleRunCode = useCallback(async () => {
    if (isRunning) return;
    setIsRunning(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/execution/run", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          language,
          sourceCode,
          input: stdin,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        if (response.status === 401) {
          setErrorMessage("You must be logged in to execute code. Please sign in to continue.");
        } else {
          setErrorMessage(data.error || "An error occurred during execution.");
        }

        setExecutionResult({
          status: "system_error",
          stdout: "",
          stderr: data.error || "Failed to execute code.",
          exitCode: 1,
          durationMs: null,
          memoryKb: null,
        });
        return;
      }

      // Successful execution response from boundary
      const res = data.data;
      setExecutionResult({
        status: res.status,
        stdout: res.stdout || "",
        stderr: res.stderr || "",
        exitCode: res.exitCode,
        durationMs: res.executionDurationMs,
        memoryKb: res.memoryUsageKb,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error occurred.";
      setErrorMessage(msg);
      setExecutionResult({
        status: "system_error",
        stdout: "",
        stderr: `Network/Client Error: ${msg}`,
        exitCode: 1,
        durationMs: null,
        memoryKb: null,
      });
    } finally {
      setIsRunning(false);
    }
  }, [isRunning, language, sourceCode, stdin]);

  return (
    <div className="flex flex-col w-full gap-4 max-w-6xl mx-auto">
      {/* Top Toolbar: Language Selector, CodeDoctor Toggle, Run Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl backdrop-blur">
        <div className="flex flex-wrap items-center gap-4">
          <LanguageSelector
            selectedLanguage={language}
            onSelectLanguage={handleSelectLanguage}
            disabled={isRunning}
          />
          <div className="hidden sm:block h-6 w-px bg-slate-800" />
          <CodeDoctorToggle
            enabled={codeDoctorEnabled}
            onToggle={setCodeDoctorEnabled}
            disabled={isRunning}
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleRunCode}
            disabled={isRunning || !sourceCode.trim()}
            aria-label="Run program"
            className="flex items-center gap-2 px-5 py-2 bg-gradient-to-r from-cyan-500 to-sky-500 hover:from-cyan-400 hover:to-sky-400 text-slate-950 font-bold text-sm rounded-xl shadow-lg shadow-cyan-500/20 transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
          >
            {isRunning ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Running...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Run Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unauthenticated / Execution Error Banner */}
      {errorMessage && (
        <div className="flex items-center gap-2 p-3 bg-amber-950/40 border border-amber-800/60 rounded-xl text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* CodeDoctor AI Notice Banner when toggle is ON */}
      {codeDoctorEnabled && (
        <div className="flex items-center justify-between gap-2 px-4 py-2 bg-cyan-950/40 border border-cyan-500/30 rounded-xl text-xs text-cyan-300 animate-fadeIn">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>
              <strong>CodeDoctor AI Mode Active (UI Preview):</strong> AI root-cause diagnosis and progressive hints will activate in future phases.
            </span>
          </div>
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex flex-col gap-4">
        {/* Code Editor */}
        <CodeEditor
          value={sourceCode}
          onChange={setSourceCode}
          onRun={handleRunCode}
          onResetTemplate={handleResetTemplate}
          language={language}
          readOnly={isRunning}
        />

        {/* Input / Output Console */}
        <IOConsole
          stdin={stdin}
          onStdinChange={setStdin}
          result={executionResult}
          isRunning={isRunning}
        />
      </div>
    </div>
  );
};
