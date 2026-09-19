import { APP_CONFIG } from "@/config/constants";
import { IDEContainer } from "@/components/editor";

export default function HomePage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-start p-4 sm:p-6 max-w-6xl mx-auto w-full">
      {/* Title & Tagline Banner */}
      <div className="w-full text-center mb-6">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-xs font-medium mb-3">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          Phase 4: Online Compiler & Secure Execution Foundation
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-cyan-400 mb-2">
          {APP_CONFIG.name}
        </h1>

        <p className="text-sm sm:text-base text-slate-400 max-w-xl mx-auto">
          &ldquo;An AI that doesn&apos;t just fix your code. It diagnoses why you&apos;re stuck and teaches you how to fix it yourself.&rdquo;
        </p>
      </div>

      {/* Online Compiler / IDE Component */}
      <IDEContainer />
    </main>
  );
}
