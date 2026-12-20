"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Phone, Sparkles, ArrowRight } from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/components/providers/AppProviders";

function getSafeNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { toast } = useApp();
  const liveSupabase = isSupabaseConfigured();

  const [authTab, setAuthTab] = useState<"email" | "phone">("email");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleDemoContinue(customEmail?: string) {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: customEmail || undefined,
          fullName: fullName || undefined,
          onboardingCompleted: mode === "login" && !customEmail,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast("Signed in! Let's start studying.", "success");
      const safeNext = getSafeNextPath();
      if (mode === "signup" || customEmail) {
        router.push(safeNext ? `/onboarding?next=${encodeURIComponent(safeNext)}` : "/onboarding");
      } else {
        router.push(safeNext || "/dashboard");
      }
      router.refresh();
    } catch {
      toast("Could not start session. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    if (!liveSupabase) {
      await handleDemoContinue();
      return;
    }
    setLoading(true);
    try {
      const supa = createBrowserSupabaseClient();
      const safeNext = getSafeNextPath();
      const redirectTo = safeNext
        ? `${window.location.origin}/onboarding?next=${encodeURIComponent(safeNext)}`
        : `${window.location.origin}/onboarding`;
      const { error } = await supa.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
        },
      });
      if (error) throw error;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Google sign-in failed", "error");
      setLoading(false);
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!liveSupabase) {
      // In local/demo sandbox mode, sign in directly or simulate OTP step cleanly
      if (!otpSent) {
        setOtpSent(true);
        toast("Local Sandbox Mode: enter any 6-digit code (e.g. 123456) to continue.", "info");
        return;
      }
      await handleDemoContinue(authTab === "email" ? email || "student@studymitra.example" : `${phone}@phone.studymitra.example`);
      return;
    }

    setLoading(true);
    try {
      const supa = createBrowserSupabaseClient();
      if (!otpSent) {
        if (authTab === "email") {
          const { error } = await supa.auth.signInWithOtp({
            email,
            options: { data: { full_name: fullName || "Student" } },
          });
          if (error) throw error;
        } else {
          const { error } = await supa.auth.signInWithOtp({ phone });
          if (error) throw error;
        }
        setOtpSent(true);
        toast("OTP sent! Check your inbox or SMS.", "success");
      } else {
        if (authTab === "email") {
          const { error } = await supa.auth.verifyOtp({ email, token: otp, type: "email" });
          if (error) throw error;
        } else {
          const { error } = await supa.auth.verifyOtp({ phone, token: otp, type: "sms" });
          if (error) throw error;
        }
        const safeNext = getSafeNextPath();
        router.push(safeNext ? `/onboarding?next=${encodeURIComponent(safeNext)}` : "/onboarding");
        router.refresh();
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Authentication failed", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-md space-y-5">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold">{APP_CONFIG.appName}</span>
        </Link>

        <Card className="p-2 shadow-lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{mode === "login" ? "Welcome back" : "Create your study account"}</CardTitle>
              {!liveSupabase && <Badge variant="warning">Local Demo Mode</Badge>}
            </div>
            <CardDescription>
              Sign in with Google, Email OTP, or Phone OTP. Start with your free subject & demo syllabus.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              Continue with Google
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              <span className="mx-3 text-xs font-medium text-slate-400">or use OTP</span>
              <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("email");
                  setOtpSent(false);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  authTab === "email" ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300" : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Mail className="h-3.5 w-3.5" /> Email OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("phone");
                  setOtpSent(false);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  authTab === "phone" ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300" : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Phone className="h-3.5 w-3.5" /> Phone OTP (Optional)
              </button>
            </div>

            <form onSubmit={handleSendOtp} className="space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Your Name
                  </label>
                  <Input
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                  />
                </div>
              )}

              {authTab === "email" ? (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Email Address
                  </label>
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Phone Number (with country code)
                  </label>
                  <Input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                  />
                </div>
              )}

              {otpSent && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    6-Digit OTP Code
                  </label>
                  <Input
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    required
                  />
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {otpSent ? "Verify OTP & Continue" : "Send OTP"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            {!liveSupabase && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-900 dark:bg-indigo-950/30">
                <p className="mb-2 text-xs text-slate-600 dark:text-slate-300">
                  Instant Demo Mode lets you test uploads, 3 languages, games, exams & admin panel immediately:
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => handleDemoContinue()}
                  disabled={loading}
                  data-testid="instant-demo-signin"
                >
                  Enter Instant Demo Student Account
                </Button>
              </div>
            )}

            <p className="text-center text-xs text-slate-500">
              {mode === "login" ? (
                <>
                  New here?{" "}
                  <Link
                    href={(() => {
                      const next = getSafeNextPath();
                      return next ? `/signup?next=${encodeURIComponent(next)}` : "/signup";
                    })()}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Link
                    href={(() => {
                      const next = getSafeNextPath();
                      return next ? `/login?next=${encodeURIComponent(next)}` : "/login";
                    })()}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Log in
                  </Link>
                </>
              )}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
