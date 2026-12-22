"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, Phone, Lock, Sparkles, ArrowRight, RotateCcw } from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import { createBrowserSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/components/providers/AppProviders";

function normalizeIndianPhone(raw: string): { ok: boolean; e164: string; error?: string } {
  const cleaned = raw.replace(/[\s()-]/g, "");
  if (/^\d{10}$/.test(cleaned)) {
    return { ok: true, e164: `+91${cleaned}` };
  }
  if (/^91\d{10}$/.test(cleaned)) {
    return { ok: true, e164: `+${cleaned}` };
  }
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return { ok: true, e164: cleaned };
  }
  return {
    ok: false,
    e164: cleaned,
    error: "Enter a valid 10-digit Indian mobile number or international format (e.g. +919876543210).",
  };
}

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const { toast } = useApp();
  const liveSupabase = isSupabaseConfigured();

  const [nextPath, setNextPath] = useState<string | null>(null);
  const [authTab, setAuthTab] = useState<"email" | "phone" | "password">(
    liveSupabase ? "password" : "email"
  );
  const [googleEnabled, setGoogleEnabled] = useState(!liveSupabase);
  const [phoneEnabled, setPhoneEnabled] = useState(!liveSupabase);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sentTarget, setSentTarget] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawNext = params.get("next");
    if (rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")) {
      setNextPath(rawNext);
    }
    if (params.get("error") === "auth_callback_failed") {
      toast("Sign-in session expired or cancelled. Please try again.", "error");
    }
  }, [toast]);

  useEffect(() => {
    if (!liveSupabase) return;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) return;
    let active = true;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.external) return;
        setGoogleEnabled(Boolean(data.external.google));
        setPhoneEnabled(Boolean(data.external.phone));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [liveSupabase]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  function routeAfterAuth(onboardingCompleted: boolean) {
    if (!onboardingCompleted) {
      router.push(nextPath ? `/onboarding?next=${encodeURIComponent(nextPath)}` : "/onboarding");
    } else {
      router.push(nextPath || "/dashboard");
    }
    router.refresh();
  }

  async function handleDemoContinue(opts?: { email?: string; phone?: string }) {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: opts?.email || undefined,
          phone: opts?.phone || undefined,
          fullName: fullName.trim() || undefined,
          onboardingCompleted: mode === "login" && !opts?.email && !opts?.phone,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed");
      toast("Signed in! Let's start studying.", "success");
      routeAfterAuth(Boolean(json.profile?.onboardingCompleted));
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
      const callbackUrl = nextPath
        ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
        : `${window.location.origin}/auth/callback`;
      const { error } = await supa.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl },
      });
      if (error) throw error;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Google sign-in failed", "error");
      setLoading(false);
    }
  }

  async function sendOtpRequest() {
    if (authTab === "email") {
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        toast("Please enter a valid email address.", "error");
        return false;
      }
      if (!liveSupabase) {
        setSentTarget(trimmedEmail);
        setOtpSent(true);
        setResendCooldown(15);
        toast("Sandbox OTP ready — enter 123456 to sign in.", "info");
        return true;
      }
      const supa = createBrowserSupabaseClient();
      const { error } = await supa.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: nextPath
            ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`
            : `${window.location.origin}/auth/callback`,
          data: { full_name: fullName.trim() || "Student" },
        },
      });
      if (error) throw error;
      setSentTarget(trimmedEmail);
      setOtpSent(true);
      setResendCooldown(30);
      toast(`OTP sent to ${trimmedEmail}! Check your inbox or spam folder.`, "success");
      return true;
    }

    const phoneCheck = normalizeIndianPhone(phone);
    if (!phoneCheck.ok) {
      toast(phoneCheck.error || "Invalid phone number", "error");
      return false;
    }
    setPhone(phoneCheck.e164);

    if (!liveSupabase) {
      setSentTarget(phoneCheck.e164);
      setOtpSent(true);
      setResendCooldown(15);
      toast("Sandbox SMS OTP ready — enter 123456 to sign in.", "info");
      return true;
    }

    const supa = createBrowserSupabaseClient();
    const { error } = await supa.auth.signInWithOtp({
      phone: phoneCheck.e164,
      options: { data: { full_name: fullName.trim() || "Student" } },
    });
    if (error) throw error;
    setSentTarget(phoneCheck.e164);
    setOtpSent(true);
    setResendCooldown(30);
    toast(`SMS OTP sent to ${phoneCheck.e164}!`, "success");
    return true;
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (authTab === "password") {
        const trimmedEmail = email.trim();
        if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
          toast("Please enter a valid email address.", "error");
          return;
        }
        if (password.length < 6) {
          toast("Password must be at least 6 characters.", "error");
          return;
        }
        if (!liveSupabase) {
          await handleDemoContinue({ email: trimmedEmail });
          return;
        }
        const supa = createBrowserSupabaseClient();
        if (mode === "signup") {
          const { data, error } = await supa.auth.signUp({
            email: trimmedEmail,
            password,
            options: { data: { full_name: fullName.trim() || "Student" } },
          });
          if (error) throw error;
          if (!data.session) {
            const { error: signInErr } = await supa.auth.signInWithPassword({
              email: trimmedEmail,
              password,
            });
            if (signInErr) throw signInErr;
          }
        } else {
          const { error } = await supa.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (error) throw error;
        }
        const profRes = await fetch("/api/profile");
        const profJson = profRes.ok ? await profRes.json().catch(() => ({})) : {};
        toast("Signed in! Saving all data to Supabase.", "success");
        routeAfterAuth(Boolean(profJson.profile?.onboardingCompleted));
        return;
      }

      if (!otpSent) {
        await sendOtpRequest();
        return;
      }

      const cleanOtp = otp.trim();
      if (!/^\d{6}$/.test(cleanOtp)) {
        toast("Please enter a valid 6-digit numeric OTP code.", "error");
        return;
      }

      if (!liveSupabase) {
        if (cleanOtp !== "123456") {
          toast("In Local Sandbox Mode, enter test OTP 123456 to verify.", "error");
          return;
        }
        await handleDemoContinue(
          authTab === "email"
            ? { email: sentTarget || email.trim() }
            : { phone: sentTarget || normalizeIndianPhone(phone).e164 }
        );
        return;
      }

      const supa = createBrowserSupabaseClient();
      if (authTab === "email") {
        const { error } = await supa.auth.verifyOtp({
          email: sentTarget || email.trim(),
          token: cleanOtp,
          type: "email",
        });
        if (error) throw error;
      } else {
        const { error } = await supa.auth.verifyOtp({
          phone: sentTarget || normalizeIndianPhone(phone).e164,
          token: cleanOtp,
          type: "sms",
        });
        if (error) throw error;
      }

      // Check existing onboarding state so returning users jump directly to dashboard or invite
      const profRes = await fetch("/api/profile");
      const profJson = profRes.ok ? await profRes.json().catch(() => ({})) : {};
      toast("Verified! Welcome to StudyMitra AI.", "success");
      routeAfterAuth(Boolean(profJson.profile?.onboardingCompleted));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Authentication failed", "error");
    } finally {
      setLoading(false);
    }
  }

  function resetOtpFlow() {
    setOtpSent(false);
    setOtp("");
    setSentTarget("");
  }

  return (
    <div className="studio-bg flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <Link href="/" className="flex items-center justify-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-400 text-white shadow-[0_6px_18px_-4px_rgba(14,165,233,0.55)]">
            <Sparkles className="h-5 w-5" />
          </div>
          <span className="text-xl font-extrabold">{APP_CONFIG.appName}</span>
        </Link>

        <Card className="p-2 shadow-lg">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{mode === "login" ? "Welcome back" : "Create your study account"}</CardTitle>
              {!liveSupabase && <Badge variant="warning">Local Demo Mode</Badge>}
            </div>
            <CardDescription>
              {googleEnabled
                ? "Sign in with Google, Email, Password, or Phone OTP. Start with your free subject."
                : "Sign in or create an account with Email & Password (or Email OTP)."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {googleEnabled && (
              <>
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
                  <span className="mx-3 text-xs font-medium text-slate-400">or continue with</span>
                  <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                </div>
              </>
            )}

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                data-testid="auth-tab-email"
                onClick={() => {
                  setAuthTab("email");
                  resetOtpFlow();
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  authTab === "email"
                    ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Mail className="h-3.5 w-3.5" /> Email OTP
              </button>
              <button
                type="button"
                data-testid="auth-tab-password"
                onClick={() => {
                  setAuthTab("password");
                  resetOtpFlow();
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  authTab === "password"
                    ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Lock className="h-3.5 w-3.5" /> Password
              </button>
              <button
                type="button"
                data-testid="auth-tab-phone"
                onClick={() => {
                  setAuthTab("phone");
                  resetOtpFlow();
                }}
                className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-semibold cursor-pointer ${
                  authTab === "phone"
                    ? "bg-white text-indigo-700 shadow-xs dark:bg-slate-900 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <Phone className="h-3.5 w-3.5" /> Phone
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-3">
              {mode === "signup" && !otpSent && (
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

              {authTab === "email" || authTab === "password" ? (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Email Address
                    </label>
                    <Input
                      type="email"
                      required
                      disabled={otpSent}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.com"
                    />
                  </div>
                  {authTab === "password" && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                        Password (min 6 characters)
                      </label>
                      <Input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                      />
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-2">
                  {!phoneEnabled && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      SMS Phone OTP is not enabled on this Supabase project yet (requires Twilio). Use{" "}
                      <button
                        type="button"
                        onClick={() => setAuthTab("password")}
                        className="font-bold underline"
                      >
                        Password
                      </button>{" "}
                      or{" "}
                      <button
                        type="button"
                        onClick={() => setAuthTab("email")}
                        className="font-bold underline"
                      >
                        Email OTP
                      </button>{" "}
                      instead.
                    </div>
                  )}
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Phone Number (10 digits or +91...)
                  </label>
                  <Input
                    type="tel"
                    required
                    disabled={otpSent || !phoneEnabled}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 9876543210"
                  />
                </div>
              )}

              {otpSent && (
                <div className="space-y-2">
                  <div
                    data-testid="otp-status-banner"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"
                  >
                    {liveSupabase ? (
                      <>
                        Email sent to <strong>{sentTarget}</strong>!{" "}
                        {authTab === "email"
                          ? "Click the Sign-In link inside that email (or enter the 6-digit OTP if your SMTP template sends one)."
                          : "Enter the 6-digit SMS code sent to your phone."}
                      </>
                    ) : (
                      <>
                        <strong>Sandbox Test Mode:</strong> No real email/SMS sent locally. Enter{" "}
                        <code className="rounded bg-white/80 px-1 font-bold dark:bg-slate-900">123456</code>{" "}
                        for <strong>{sentTarget}</strong>.
                      </>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      6-Digit OTP Code
                    </label>
                    <div className="flex items-center gap-3 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={resetOtpFlow}
                        className="text-slate-500 hover:underline"
                      >
                        Change
                      </button>
                      <button
                        type="button"
                        disabled={resendCooldown > 0 || loading}
                        onClick={() => void sendOtpRequest()}
                        className="inline-flex items-center gap-1 text-indigo-600 hover:underline disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : "Resend OTP"}
                      </button>
                    </div>
                  </div>
                  <Input
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    required
                  />
                </div>
              )}

              <Button
                type="submit"
                className="w-full"
                disabled={loading || (authTab === "phone" && !phoneEnabled)}
              >
                {authTab === "password"
                  ? mode === "signup"
                    ? "Create Account & Continue"
                    : "Sign In with Password"
                  : otpSent
                    ? "Verify OTP & Continue"
                    : "Send OTP"}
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
                    href={nextPath ? `/signup?next=${encodeURIComponent(nextPath)}` : "/signup"}
                    className="font-bold text-indigo-600 hover:underline"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{" "}
                  <Link
                    href={nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login"}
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
