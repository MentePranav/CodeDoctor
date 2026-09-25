"use client";

import React, { useState, useEffect } from "react";
import { RotateCcw, Check, Sparkles } from "lucide-react";


export function DemoBanner() {
  const [isDemo, setIsDemo] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  useEffect(() => {
    // Check if demo mode is enabled via public environment or API
    const isEnvDemo =
      process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE === "true" ||
      process.env.NODE_ENV === "development";

    if (process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE === "true") {
      setIsDemo(true);
      return;
    }

    // Probe security status to check if server-side demo mode is active
    fetch("/api/security/status")
      .then((res) => res.json())
      .then((json) => {
        if (json?.data?.environment?.isDemoMode) {
          setIsDemo(true);
        }
      })
      .catch(() => {
        if (isEnvDemo) setIsDemo(true);
      });
  }, []);

  const handleReset = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        setResetSuccess(true);
        setTimeout(() => {
          setResetSuccess(false);
          window.location.reload();
        }, 800);
      }
    } catch {
      // Ignore reset failure
    } finally {
      setResetting(false);
    }
  };

  if (!isDemo) return null;

  return (
    <div className="w-full bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-200">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px] tracking-wider uppercase border border-amber-500/40">
            <Sparkles className="w-3 h-3" />
            DEMO MODE
          </span>
          <span className="text-slate-300 text-[11px] sm:text-xs">
            Simulated execution active. Real Docker sandbox and remote Supabase are not active.
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting || resetSuccess}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 transition text-[11px] font-medium cursor-pointer disabled:opacity-50"
          >
            {resetSuccess ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Reset Complete</span>
              </>
            ) : resetting ? (
              <>
                <RotateCcw className="w-3 h-3 animate-spin" />
                <span>Resetting...</span>
              </>
            ) : (
              <>
                <RotateCcw className="w-3 h-3" />
                <span>Reset Demo State</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
