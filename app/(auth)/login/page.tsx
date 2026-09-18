"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  signInWithGoogle,
  signInWithEmail,
  signInWithPhone,
  verifyPhoneOtp,
} from "@/lib/auth/supabase-browser";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { getSafeRedirectUrl } from "@/lib/auth/redirect";

type AuthTab = "google" | "email" | "phone";

function LoginForm() {
  const searchParams = useSearchParams();
  const rawRedirect = searchParams.get("redirectTo") || searchParams.get("next");
  const safeRedirect = getSafeRedirectUrl(rawRedirect, "/dashboard");
  const urlError = searchParams.get("error");

  const [activeTab, setActiveTab] = useState<AuthTab>("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [phoneStep, setPhoneStep] = useState<"send" | "verify">("send");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (urlError === "auth_callback_failed") {
      setMessage({
        type: "error",
        text: "Authentication callback failed or expired. Please try signing in again.",
      });
    }
  }, [urlError]);

  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setMessage(null);
      const { error } = await signInWithGoogle(safeRedirect);
      if (error) {
        setMessage({ type: "error", text: error.message });
      }
    } catch {
      setMessage({ type: "error", text: "An unexpected error occurred during Google Sign-in." });
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    try {
      setLoading(true);
      setMessage(null);
      const { error } = await signInWithEmail(email, safeRedirect);
      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        setMessage({
          type: "success",
          text: `Magic sign-in link sent to ${email}. Please check your inbox.`,
        });
      }
    } catch {
      setMessage({ type: "error", text: "An unexpected error occurred. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;

    try {
      setLoading(true);
      setMessage(null);
      const { error } = await signInWithPhone(phone);
      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        setPhoneStep("verify");
        setMessage({
          type: "success",
          text: `Verification code sent to ${phone}. Enter the code below.`,
        });
      }
    } catch {
      setMessage({ type: "error", text: "Failed to send SMS OTP. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone || !otpToken) return;

    try {
      setLoading(true);
      setMessage(null);
      const { error } = await verifyPhoneOtp(phone, otpToken);
      if (error) {
        setMessage({ type: "error", text: error.message });
      } else {
        window.location.href = safeRedirect;
      }
    } catch {
      setMessage({ type: "error", text: "Verification failed. Please check the code." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md mx-auto border-slate-800 bg-slate-900/90 shadow-2xl backdrop-blur">
      <CardHeader className="text-center pb-2">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-bold flex items-center justify-center mx-auto mb-3">
          CD
        </div>
        <CardTitle className="text-2xl font-bold text-slate-100">Sign in to CodeDoctor</CardTitle>
        <p className="text-xs text-slate-400 mt-1">
          Secure, passwordless authentication for your learning environment
        </p>
      </CardHeader>

      <CardContent className="space-y-5 pt-4">
        {/* Status / Error Message Banner */}
        {message && (
          <div
            className={`p-3 rounded-lg text-xs leading-relaxed ${
              message.type === "error"
                ? "bg-rose-950/60 border border-rose-500/40 text-rose-300"
                : "bg-emerald-950/60 border border-emerald-500/40 text-emerald-300"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Tab Selector */}
        <div className="flex rounded-lg bg-slate-800/80 p-1 border border-slate-700/60">
          <button
            type="button"
            onClick={() => {
              setActiveTab("email");
              setMessage(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition ${
              activeTab === "email"
                ? "bg-cyan-500 text-slate-950 font-semibold shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Email Link
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("google");
              setMessage(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition ${
              activeTab === "google"
                ? "bg-cyan-500 text-slate-950 font-semibold shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Google
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("phone");
              setMessage(null);
            }}
            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition ${
              activeTab === "phone"
                ? "bg-cyan-500 text-slate-950 font-semibold shadow"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Phone OTP
          </button>
        </div>

        {/* 1. Google OAuth Tab */}
        {activeTab === "google" && (
          <div className="space-y-4 pt-2">
            <p className="text-xs text-slate-400 text-center">
              Authenticate securely via your Google account.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-100 border-slate-700"
            >
              {loading ? "Connecting to Google..." : "Continue with Google"}
            </Button>
          </div>
        )}

        {/* 2. Email Magic Link Tab */}
        {activeTab === "email" && (
          <form onSubmit={handleEmailSignIn} className="space-y-3 pt-2">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-300 mb-1">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                placeholder="student@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
            </div>
            <Button type="submit" variant="primary" disabled={loading || !email} className="w-full">
              {loading ? "Sending Magic Link..." : "Send Magic Link"}
            </Button>
          </form>
        )}

        {/* 3. Phone OTP Tab */}
        {activeTab === "phone" && (
          <div className="space-y-3 pt-2">
            {phoneStep === "send" ? (
              <form onSubmit={handlePhoneSendOtp} className="space-y-3">
                <div>
                  <label htmlFor="phone" className="block text-xs font-medium text-slate-300 mb-1">
                    Phone number (with country code)
                  </label>
                  <input
                    id="phone"
                    type="tel"
                    required
                    placeholder="+1234567890"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={loading || !phone}
                  className="w-full"
                >
                  {loading ? "Sending OTP..." : "Send SMS Code"}
                </Button>
              </form>
            ) : (
              <form onSubmit={handlePhoneVerifyOtp} className="space-y-3">
                <div>
                  <label htmlFor="otp" className="block text-xs font-medium text-slate-300 mb-1">
                    Enter 6-digit SMS Code
                  </label>
                  <input
                    id="otp"
                    type="text"
                    required
                    maxLength={6}
                    placeholder="123456"
                    value={otpToken}
                    onChange={(e) => setOtpToken(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-slate-950 border border-slate-700 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={loading || !otpToken}
                  className="w-full"
                >
                  {loading ? "Verifying..." : "Verify & Sign In"}
                </Button>
                <button
                  type="button"
                  onClick={() => setPhoneStep("send")}
                  className="w-full text-center text-xs text-slate-400 hover:text-slate-200 pt-1"
                >
                  Change phone number
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            Authentication is powered by Supabase Auth with Row Level Security.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <Suspense fallback={<div className="text-slate-400 text-sm">Loading sign-in...</div>}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
