import type { Metadata } from "next";
import "./globals.css";
import { APP_CONFIG } from "@/config/constants";
import { Navbar } from "@/components/layout/Navbar";
import { DemoBanner } from "@/components/ui/DemoBanner";
import Link from "next/link";
import { ShieldCheck, Terminal } from "lucide-react";

export const metadata: Metadata = {
  title: `${APP_CONFIG.name} — AI Debugging & Programming-Learning Platform`,
  description: APP_CONFIG.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090d16] text-slate-100 antialiased flex flex-col selection:bg-cyan-500/20 selection:text-cyan-300">
        <DemoBanner />
        <Navbar />

        <div className="flex-1 flex flex-col">{children}</div>
        <footer className="w-full border-t border-slate-800/80 bg-slate-950/60 py-6 px-4 sm:px-8 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-300">{APP_CONFIG.name}</span>
              <span>— {APP_CONFIG.tagline}</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/doctor" className="hover:text-cyan-400 transition flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5" />
                <span>Compiler IDE</span>
              </Link>
              <Link href="/security" className="hover:text-cyan-400 transition flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Security Center</span>
              </Link>
              <span className="text-[11px] font-mono text-slate-600">v{APP_CONFIG.version}</span>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
