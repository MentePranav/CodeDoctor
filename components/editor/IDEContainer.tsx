"use client";

import React, { useState, useCallback } from "react";
import type { SupportedLanguage } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import type { CodeHealthReport } from "@/types/health";
import type { TeachOutput } from "@/types/teach";
import { getLanguageDefinition } from "@/config/languages";
import { LanguageSelector } from "./LanguageSelector";
import { CodeDoctorToggle } from "./CodeDoctorToggle";
import { CodeEditor, type CodeSelection } from "./CodeEditor";
import { IOConsole, type ExecutionResultUI } from "./IOConsole";
import {
  DiagnosisCard,
  HintContainer,
  CodeHealthCard,
  TeachMeThisModal,
} from "@/components/doctor";
import Link from "next/link";
import { DEMO_CODE_SAMPLES } from "@/config/demo";
import {
  Play,
  Loader2,
  AlertTriangle,
  Stethoscope,
  Activity,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  ArrowRight,
  BookOpen,
} from "lucide-react";


interface IDEContainerProps {
  initialMode?: "compiler" | "doctor";
}

export const IDEContainer: React.FC<IDEContainerProps> = ({
  initialMode = "compiler",
}) => {
  const [language, setLanguage] = useState<SupportedLanguage>("c");
  const [sourceCode, setSourceCode] = useState<string>(
    getLanguageDefinition("c").defaultTemplate
  );
  const [stdin, setStdin] = useState<string>("");
  const [codeDoctorEnabled, setCodeDoctorEnabled] = useState<boolean>(
    initialMode === "doctor"
  );
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isDiagnosing, setIsDiagnosing] = useState<boolean>(false);
  const [isCheckingHealth, setIsCheckingHealth] = useState<boolean>(false);
  const [lastSubmissionId, setLastSubmissionId] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [codeHealthReport, setCodeHealthReport] =
    useState<CodeHealthReport | null>(null);
  const [activeDoctorTab, setActiveDoctorTab] = useState<"diagnosis" | "health">(
    "diagnosis"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);


  // Teach Me This State
  const [teachModalOpen, setTeachModalOpen] = useState<boolean>(false);
  const [selectedCodeForTeach, setSelectedCodeForTeach] = useState<string>("");
  const [currentSelectionIndices, setCurrentSelectionIndices] = useState<{
    start: number;
    end: number;
  } | null>(null);
  const [teachOutput, setTeachOutput] = useState<TeachOutput | null>(null);
  const [isTeaching, setIsTeaching] = useState<boolean>(false);
  const [isDeepTeaching, setIsDeepTeaching] = useState<boolean>(false);
  const [teachErrorMessage, setTeachErrorMessage] = useState<string | null>(null);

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
    setLastSubmissionId(null);
    setDiagnosis(null);
    setCodeHealthReport(null);
    setTeachOutput(null);
    setTeachModalOpen(false);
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

  // Handle CodeDoctor mode toggle
  const handleToggleCodeDoctor = (enabled: boolean) => {
    setCodeDoctorEnabled(enabled);
    if (!enabled) {
      setDiagnosis(null);
      setCodeHealthReport(null);
      setTeachOutput(null);
      setTeachModalOpen(false);
    }
  };

  // Reset to default template
  const handleResetTemplate = () => {
    const def = getLanguageDefinition(language);
    setSourceCode(def.defaultTemplate);
    setLastSubmissionId(null);
    setDiagnosis(null);
    setCodeHealthReport(null);
    setTeachOutput(null);
    setTeachModalOpen(false);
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
          setErrorMessage(
            "You must be logged in to execute code. Please sign in to continue."
          );
        } else {
          setErrorMessage(
            data.error?.message || data.error || "An error occurred during execution."
          );
        }

        setExecutionResult({
          status: "system_error",
          stdout: "",
          stderr:
            data.error?.message || data.error || "Failed to execute code.",
          exitCode: 1,
          durationMs: null,
          memoryKb: null,
        });
        return;
      }

      // Successful execution response from boundary
      const res = data.data;
      setLastSubmissionId(res.submissionId);
      setExecutionResult({
        status: res.status,
        stdout: res.stdout || "",
        stderr: res.stderr || "",
        exitCode: res.exitCode,
        durationMs: res.executionDurationMs,
        memoryKb: res.memoryUsageKb,
      });

      // Reset diagnosis and code health on fresh execution
      setDiagnosis(null);
      setCodeHealthReport(null);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Network error occurred.";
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

  // Request CodeDoctor Diagnosis
  const handleDiagnose = useCallback(async () => {
    if (!lastSubmissionId || isDiagnosing) return;
    setIsDiagnosing(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/diagnosis", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId: lastSubmissionId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(
          data.error?.message || data.error || "Failed to generate diagnosis."
        );
        return;
      }

      setDiagnosis(data.data);
      setActiveDoctorTab("diagnosis");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Network error generating diagnosis."
      );
    } finally {
      setIsDiagnosing(false);
    }
  }, [lastSubmissionId, isDiagnosing]);

  // Request Code Health Report
  const handleGetCodeHealth = useCallback(async () => {
    if (!lastSubmissionId || isCheckingHealth) return;
    setIsCheckingHealth(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/code-health", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId: lastSubmissionId,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setErrorMessage(
          data.error?.message ||
            data.error ||
            "Failed to generate Code Health Report."
        );
        return;
      }

      setCodeHealthReport(data.data);
      setActiveDoctorTab("health");
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error generating Code Health Report."
      );
    } finally {
      setIsCheckingHealth(false);
    }
  }, [lastSubmissionId, isCheckingHealth]);

  // Handle Teach Me This contextual trigger
  const handleTeachMeThis = useCallback(
    async (selection: CodeSelection) => {
      setSelectedCodeForTeach(selection.selectedCode);
      setCurrentSelectionIndices({
        start: selection.selectionStart,
        end: selection.selectionEnd,
      });
      setTeachModalOpen(true);
      setTeachErrorMessage(null);
      setTeachOutput(null);

      // Check if submission exists
      if (!lastSubmissionId) {
        setTeachErrorMessage(
          "Please click 'Run Code' first to establish a submission session before using Teach Me This."
        );
        return;
      }

      setIsTeaching(true);

      try {
        const response = await fetch("/api/teach", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            submissionId: lastSubmissionId,
            language,
            selectedCode: selection.selectedCode,
            selectionStart: selection.selectionStart,
            selectionEnd: selection.selectionEnd,
            surroundingCode: selection.surroundingCode || sourceCode,
            detailLevel: "concise",
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          setTeachErrorMessage(
            data.error?.message ||
              data.error ||
              "Failed to generate explanation for selected code."
          );
          return;
        }

        setTeachOutput(data.data);
      } catch (err) {
        setTeachErrorMessage(
          err instanceof Error
            ? err.message
            : "Network error requesting explanation."
        );
      } finally {
        setIsTeaching(false);
      }
    },
    [lastSubmissionId, language, sourceCode]
  );

  // Handle "Explain More" deep level request
  const handleExplainMore = useCallback(async () => {
    if (!lastSubmissionId || !currentSelectionIndices || isDeepTeaching) return;
    setIsDeepTeaching(true);
    setTeachErrorMessage(null);

    try {
      const response = await fetch("/api/teach", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          submissionId: lastSubmissionId,
          language,
          selectedCode: selectedCodeForTeach,
          selectionStart: currentSelectionIndices.start,
          selectionEnd: currentSelectionIndices.end,
          surroundingCode: sourceCode,
          detailLevel: "deep",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setTeachErrorMessage(
          data.error?.message ||
            data.error ||
            "Failed to fetch deeper explanation."
        );
        return;
      }

      setTeachOutput(data.data);
    } catch (err) {
      setTeachErrorMessage(
        err instanceof Error
          ? err.message
          : "Network error requesting deeper explanation."
      );
    } finally {
      setIsDeepTeaching(false);
    }
  }, [
    lastSubmissionId,
    language,
    selectedCodeForTeach,
    currentSelectionIndices,
    sourceCode,
    isDeepTeaching,
  ]);

  const isBusy = isRunning || isDiagnosing || isCheckingHealth;

  return (
    <div className="flex flex-col w-full gap-4 max-w-6xl mx-auto">
      {/* Top Toolbar: Language Selector, CodeDoctor Toggle, Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-xl backdrop-blur">
        <div className="flex flex-wrap items-center gap-4">
          <LanguageSelector
            selectedLanguage={language}
            onSelectLanguage={handleSelectLanguage}
            disabled={isBusy}
          />
          <div className="hidden sm:block h-6 w-px bg-slate-800" />
          <CodeDoctorToggle
            enabled={codeDoctorEnabled}
            onToggle={handleToggleCodeDoctor}
            disabled={isBusy}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {codeDoctorEnabled && lastSubmissionId && (
            <>
              {/* Code Health Report Button */}
              <button
                type="button"
                onClick={handleGetCodeHealth}
                disabled={isBusy}
                aria-label="Generate code health report"
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 font-bold text-xs sm:text-sm rounded-xl shadow-lg transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
              >
                {isCheckingHealth ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                    <span>Analyzing Health...</span>
                  </>
                ) : (
                  <>
                    <Activity className="w-4 h-4 text-cyan-400" />
                    <span>Code Health Report</span>
                  </>
                )}
              </button>

              {/* Diagnose Button */}
              <button
                type="button"
                onClick={handleDiagnose}
                disabled={isBusy}
                aria-label="Diagnose code with AI"
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white font-bold text-xs sm:text-sm rounded-xl shadow-lg shadow-cyan-950/40 transition transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none cursor-pointer"
              >
                {isDiagnosing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Diagnosing...</span>
                  </>
                ) : (
                  <>
                    <Stethoscope className="w-4 h-4" />
                    <span>Diagnose with CodeDoctor</span>
                  </>
                )}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleRunCode}
            disabled={isBusy || !sourceCode.trim()}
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

      {/* Error Banner */}
      {errorMessage && (
        <div className="flex items-center gap-2 p-3 bg-amber-950/40 border border-amber-800/60 rounded-xl text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Execution Completed Celebration Banner (CodeDoctor Mode Only) */}
      {codeDoctorEnabled && executionResult.status === "completed" && executionResult.exitCode === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 animate-fadeIn shadow-lg shadow-emerald-950/20">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-slate-100">Program executed cleanly (Exit Code 0).</span>
              <p className="text-[11px] text-emerald-400/90 mt-0.5">
                Independent fixes reinforce concept mastery in your Student Knowledge Model.
              </p>
            </div>
          </div>
          <Link
            href="/progress"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-semibold self-start sm:self-auto transition shrink-0"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>View Progress &amp; Mastery</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      )}

      {/* CodeDoctor AI Notice Banner when toggle is ON and nothing generated yet */}
      {codeDoctorEnabled && !diagnosis && !codeHealthReport && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-cyan-950/40 border border-cyan-500/30 rounded-xl text-xs text-cyan-300 animate-fadeIn">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400 flex-shrink-0" />
            <span>
              <strong>CodeDoctor Mode:</strong> AI debugging and learning assistance enabled. Run code for diagnostics &amp; health, or highlight code for <em>&quot;Teach Me This&quot;</em>.
            </span>
          </div>
        </div>
      )}

      {/* CodeDoctor Output Section (Tabs if both diagnosis and health report are available) */}
      {codeDoctorEnabled && (diagnosis || codeHealthReport) && (
        <div className="flex flex-col gap-3">
          {diagnosis && codeHealthReport && (
            <div className="flex items-center gap-2 p-1 bg-slate-900/90 border border-slate-800 rounded-xl w-fit">
              <button
                type="button"
                onClick={() => setActiveDoctorTab("diagnosis")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeDoctorTab === "diagnosis"
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Diagnosis &amp; Hints</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveDoctorTab("health")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  activeDoctorTab === "health"
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Code Health Report</span>
              </button>
            </div>
          )}

          {/* Diagnosis & Hints Tab View */}
          {diagnosis && (!codeHealthReport || activeDoctorTab === "diagnosis") && (
            <div className="flex flex-col gap-4">
              <DiagnosisCard diagnosis={diagnosis} />
              <HintContainer diagnosisId={diagnosis.id} />
            </div>
          )}

          {/* Code Health Report Tab View */}
          {codeHealthReport &&
            (!diagnosis || activeDoctorTab === "health") && (
              <CodeHealthCard report={codeHealthReport} />
            )}
        </div>
      )}

      {/* Main Workspace Layout */}
      <div className="flex flex-col gap-4">
        {/* Quick Demo Code Presets for C (Only in CodeDoctor Mode) */}
        {codeDoctorEnabled && language === "c" && (
          <div className="flex flex-wrap items-center gap-2 p-2.5 bg-slate-900/60 border border-slate-800/80 rounded-xl text-xs">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400 px-1">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Demo Presets:</span>
            </span>
            <button
              type="button"
              onClick={() => setSourceCode(DEMO_CODE_SAMPLES.BROKEN_SCANF)}
              disabled={isBusy}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] transition cursor-pointer"
            >
              Broken scanf (Demo)
            </button>
            <button
              type="button"
              onClick={() => setSourceCode(DEMO_CODE_SAMPLES.FIXED_SCANF)}
              disabled={isBusy}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] transition cursor-pointer"
            >
              Fixed scanf (Demo)
            </button>
            <button
              type="button"
              onClick={() => setSourceCode(DEMO_CODE_SAMPLES.SYNTAX_ERROR)}
              disabled={isBusy}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] transition cursor-pointer"
            >
              Syntax Error (Demo)
            </button>
            <button
              type="button"
              onClick={() => setSourceCode(DEMO_CODE_SAMPLES.INFINITE_LOOP)}
              disabled={isBusy}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 text-[11px] transition cursor-pointer"
            >
              Timeout Loop (Demo)
            </button>
          </div>
        )}

        {/* Code Editor */}
        <CodeEditor
          value={sourceCode}
          onChange={setSourceCode}
          onRun={handleRunCode}
          onResetTemplate={handleResetTemplate}
          language={language}
          readOnly={isBusy}
          codeDoctorEnabled={codeDoctorEnabled}
          onTeachMeThis={codeDoctorEnabled ? handleTeachMeThis : undefined}
        />


        {/* Input / Output Console */}
        <IOConsole
          stdin={stdin}
          onStdinChange={setStdin}
          result={executionResult}
          isRunning={isRunning}
        />
      </div>

      {/* Teach Me This Modal */}
      <TeachMeThisModal
        isOpen={teachModalOpen}
        onClose={() => setTeachModalOpen(false)}
        selectedCode={selectedCodeForTeach}
        teachOutput={teachOutput}
        isLoading={isTeaching}
        isDeepLoading={isDeepTeaching}
        errorMessage={teachErrorMessage}
        onExplainMore={handleExplainMore}
      />
    </div>
  );
};
