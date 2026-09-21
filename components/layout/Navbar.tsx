"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Code2,
  LayoutDashboard,
  TrendingUp,
  BookOpen,
  History,
  ShieldCheck,
  Settings,
  Menu,
  X,
  User,
  LogOut,
  Sparkles,
} from "lucide-react";
import { APP_CONFIG } from "@/config/constants";

interface UserProfile {
  id: string;
  email: string;
  role: string;
  provider: string;
  displayName?: string | null;
}

export function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    async function checkAuth() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const json = await res.json();
          if (isMounted && json.authenticated && json.user) {
            setUser(json.user);
          }
        }
      } catch {
        // Unauthenticated or network error
      } finally {
        if (isMounted) setLoadingAuth(false);
      }
    }
    checkAuth();
    return () => {
      isMounted = false;
    };
  }, [pathname]);

  const navLinks = [
    { href: "/doctor", label: "Code IDE", icon: Code2 },
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/progress", label: "Progress", icon: TrendingUp },
    { href: "/topics", label: "Topics", icon: BookOpen },
    { href: "/history", label: "History", icon: History },
    { href: "/security", label: "Security", icon: ShieldCheck },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  const isActive = (href: string) => {
    if (href === "/doctor" && (pathname === "/doctor" || pathname === "/")) {
      return pathname === "/doctor";
    }
    return pathname.startsWith(href);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-[#090d16]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-cyan-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-950/50 group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-white flex items-center gap-1.5">
                {APP_CONFIG.name}
                <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  v{APP_CONFIG.version}
                </span>
              </span>
              <span className="text-[10px] text-slate-400 hidden sm:inline">
                AI Debugger & Learning Tutor
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? "bg-slate-800 text-cyan-400 font-semibold shadow-sm border border-slate-700/60"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Auth Action Pill */}
        <div className="hidden sm:flex items-center gap-3">
          {loadingAuth ? (
            <div className="w-24 h-7 rounded-lg bg-slate-900 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-3">
              <Link
                href="/settings"
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs text-slate-300 transition"
              >
                <div className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center font-bold text-[10px]">
                  {user.email.charAt(0).toUpperCase()}
                </div>
                <span className="max-w-[120px] truncate font-medium">{user.displayName || user.email.split("@")[0]}</span>
                <span className="text-[10px] font-mono text-cyan-400 uppercase bg-cyan-950 px-1 rounded">
                  {user.role}
                </span>
              </Link>
              <form action="/auth/logout" method="POST">
                <button
                  type="submit"
                  title="Sign Out"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/30 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </form>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-300 hover:text-white transition"
              >
                Sign In
              </Link>
              <Link
                href="/doctor"
                className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-slate-950 font-bold text-xs shadow-md shadow-cyan-950/50 transition"
              >
                Launch IDE
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Menu Toggle */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Navigation Menu"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-800 bg-slate-950/95 px-4 pt-2 pb-4 space-y-2">
          <nav className="grid grid-cols-2 gap-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition ${
                    active
                      ? "bg-cyan-500/10 text-cyan-300 border border-cyan-500/30"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4 text-cyan-400" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
            {user ? (
              <div className="flex items-center justify-between w-full">
                <div className="flex items-center gap-2 text-slate-300">
                  <User className="w-4 h-4 text-cyan-400" />
                  <span className="truncate max-w-[180px]">{user.email}</span>
                </div>
                <form action="/auth/logout" method="POST">
                  <button
                    type="submit"
                    className="px-2.5 py-1 text-rose-400 hover:bg-rose-950/30 rounded text-xs transition"
                  >
                    Logout
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex items-center gap-2 w-full">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2 text-center text-slate-300 bg-slate-900 rounded-lg text-xs"
                >
                  Sign In
                </Link>
                <Link
                  href="/doctor"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 py-2 text-center text-slate-950 font-bold bg-cyan-400 rounded-lg text-xs"
                >
                  Start Coding
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
