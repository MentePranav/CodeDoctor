import Link from "next/link";
import { APP_CONFIG } from "@/config/constants";
import {
  Terminal,
  Sparkles,
  Stethoscope,
  Lightbulb,
  ShieldCheck,
  TrendingUp,
  ArrowRight,
  CheckCircle2,
  Cpu,
  BookOpen,
} from "lucide-react";

export const metadata = {
  title: `${APP_CONFIG.name} — AI Debugging & Programming-Learning Platform`,
  description:
    "An AI that doesn't just fix your code. It diagnoses why you're stuck and teaches you how to fix it yourself.",
};

export default function HomePage() {
  const steps = [
    {
      num: "01",
      title: "Write Code",
      desc: "Write and edit C programs in an online compiler with syntax highlighting.",
      icon: Terminal,
      color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
    },
    {
      num: "02",
      title: "Run & Observe",
      desc: "Execute code with standard input and receive compiler diagnostics and runtime outputs.",
      icon: Cpu,
      color: "text-blue-400 bg-blue-500/10 border-blue-500/30",
    },
    {
      num: "03",
      title: "Understand the Error",
      desc: "Turn on CodeDoctor to receive a pedagogical diagnosis explaining the root cause without giving away the fix.",
      icon: Stethoscope,
      color: "text-purple-400 bg-purple-500/10 border-purple-500/30",
    },
    {
      num: "04",
      title: "Get a Progressive Hint",
      desc: "Request Socratic hints from small nudges to concept reminders instead of instant solution reveals.",
      icon: Lightbulb,
      color: "text-amber-400 bg-amber-500/10 border-amber-500/30",
    },
    {
      num: "05",
      title: "Fix It Yourself",
      desc: "Apply the concept yourself to solve the problem independently.",
      icon: CheckCircle2,
      color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    },
    {
      num: "06",
      title: "Build Topic Mastery",
      desc: "Independent solves strengthen your Student Knowledge Model and unlock personalized learning paths.",
      icon: TrendingUp,
      color: "text-indigo-400 bg-indigo-500/10 border-indigo-500/30",
    },
  ];

  return (
    <div className="flex-1 flex flex-col items-center justify-start max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-16 space-y-16 sm:space-y-24">
      {/* Hero Section */}
      <section className="text-center space-y-6 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-semibold shadow-inner">
          <Sparkles className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span>Socratic AI Debugging & Learning Tutor</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
          Don&apos;t just copy fixes.{" "}
          <span className="bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 via-teal-300 to-indigo-400">
            Learn why you&apos;re stuck.
          </span>
        </h1>

        <p className="text-base sm:text-lg text-slate-400 leading-relaxed max-w-2xl mx-auto">
          &ldquo;An AI that doesn&apos;t just fix your code. It diagnoses why you&apos;re stuck and teaches you how to fix it yourself.&rdquo;
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/doctor"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-bold text-sm shadow-xl shadow-cyan-950/60 flex items-center justify-center gap-2 transition-all transform hover:-translate-y-0.5"
          >
            <span>Launch CodeDoctor IDE</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/topics"
            className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white font-medium text-sm flex items-center justify-center gap-2 transition"
          >
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <span>Explore Topics</span>
          </Link>
        </div>
      </section>

      {/* Dual Mode Contrast Section */}
      <section className="w-full space-y-6">
        <div className="text-center space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-cyan-400">Two Modes In One</h2>
          <p className="text-2xl font-bold text-slate-100">You Choose How AI Assists You</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Normal Compiler Card */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4 relative overflow-hidden flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md bg-slate-800 text-slate-400 font-mono text-xs font-semibold">
                  TOGGLE: OFF (Default)
                </span>
                <Terminal className="w-5 h-5 text-slate-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100">Normal Compiler Mode</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                A clean, distraction-free online coding environment. Run code, supply stdin, and inspect compiler diagnostics without AI interruption.
              </p>
              <ul className="text-xs text-slate-300 space-y-2 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Fast, isolated C execution with stdout & stderr</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Standard input console & execution timings</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span>Zero automated AI requests or unwanted popups</span>
                </li>
              </ul>
            </div>
            <Link
              href="/doctor"
              className="mt-4 pt-4 border-t border-slate-800 text-xs text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1.5 group"
            >
              <span>Open Online Compiler</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>

          {/* CodeDoctor Mode Card */}
          <div className="bg-gradient-to-b from-indigo-950/40 via-slate-900/80 to-slate-900/60 border border-indigo-500/40 rounded-2xl p-6 sm:p-8 space-y-4 relative overflow-hidden flex flex-col justify-between shadow-xl shadow-indigo-950/20">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 font-mono text-xs font-semibold border border-indigo-500/30">
                  TOGGLE: ON (Active)
                </span>
                <Sparkles className="w-5 h-5 text-indigo-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-100">CodeDoctor Learning Mode</h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Activate the Socratic learning layer when you are stuck. Receive root-cause diagnoses, progressive hints, and code health reports.
              </p>
              <ul className="text-xs text-slate-300 space-y-2 pt-2">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>Pedagogical diagnosis of the underlying programming concept</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>4-tier progressive hints (Nudge → Concept → Guidance → Solution)</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>Teach Me This snippet inspector & Code Health evaluation</span>
                </li>
              </ul>
            </div>
            <Link
              href="/doctor"
              className="mt-4 pt-4 border-t border-indigo-900/60 text-xs text-indigo-300 hover:text-indigo-200 font-semibold flex items-center gap-1.5 group"
            >
              <span>Experience CodeDoctor Mode</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      </section>

      {/* Socratic Learning Loop */}
      <section className="w-full space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-cyan-400">The Learning Loop</h2>
          <p className="text-2xl font-bold text-slate-100">How You Build Real Programming Mastery</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="bg-slate-900/50 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-slate-700 transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-slate-500">{step.num}</span>
                  <div className={`p-2 rounded-lg border ${step.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <h3 className="text-sm font-bold text-slate-100">{step.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Isolation Banner */}
      <section className="w-full bg-slate-900/40 border border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-100">Transparent Security & User Isolation</h3>
            <p className="text-xs text-slate-400">
              User data is strictly isolated. Code execution runs in isolated sandbox containers with non-root privileges.
            </p>
          </div>
        </div>
        <Link
          href="/security"
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 shrink-0 transition"
        >
          View Security Center
        </Link>
      </section>
    </div>
  );
}
