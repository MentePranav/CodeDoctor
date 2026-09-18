import Link from "next/link";
import { APP_CONFIG } from "@/config/constants";

export default function HomePage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center p-6 max-w-5xl mx-auto w-full text-center">
      {/* Header Banner */}
      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-medium mb-6">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
        Phase 1: Project Foundation & Architecture Active
      </div>

      <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-cyan-400 mb-4">
        {APP_CONFIG.name}
      </h1>

      <p className="text-lg sm:text-xl text-slate-400 max-w-2xl mb-8 leading-relaxed">
        &ldquo;An AI that doesn&apos;t just fix your code. It diagnoses why you&apos;re stuck and
        teaches you how to fix it yourself.&rdquo;
      </p>

      {/* Architectural Concept Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full text-left mb-12">
        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-xl backdrop-blur">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 font-bold mb-3">
            1
          </div>
          <h2 className="font-semibold text-slate-200 text-base mb-1">Standard IDE Mode</h2>
          <p className="text-xs text-slate-400">
            Toggle OFF: Multi-language code editor, standard compile/run output, compiler diagnostics.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900/80 border border-cyan-500/30 shadow-xl shadow-cyan-950/20 backdrop-blur">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-bold mb-3">
            2
          </div>
          <h2 className="font-semibold text-cyan-300 text-base mb-1">CodeDoctor AI Mode</h2>
          <p className="text-xs text-slate-400">
            Toggle ON: Pedagogical root cause analysis, progressive Socratic hints, and code health reports.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-slate-900/80 border border-slate-800 shadow-xl backdrop-blur">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-bold mb-3">
            3
          </div>
          <h2 className="font-semibold text-slate-200 text-base mb-1">Student Knowledge Model</h2>
          <p className="text-xs text-slate-400">
            Personalized mastery tracking, misconception detection, and adaptive learning paths.
          </p>
        </div>
      </div>

      {/* Navigation / Architecture Status */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/api/health"
          target="_blank"
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium border border-slate-700 transition"
        >
          Check API Health Endpoint
        </Link>
      </div>
    </main>
  );
}
