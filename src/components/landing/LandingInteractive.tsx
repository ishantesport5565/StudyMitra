"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  FileText,
  Gamepad2,
  GraduationCap,
  Languages,
  Sparkles,
  Timer,
  UploadCloud,
} from "lucide-react";
import { APP_CONFIG } from "../../../config/app.config";
import type { PlanDefinition } from "../../../config/plans.config";
import { useApp } from "@/components/providers/AppProviders";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MathText } from "@/components/common/MathText";
import { ZeroSignupPreview } from "@/components/landing/ZeroSignupPreview";
import { StudyStudioHero3D } from "@/components/three/StudyStudioHero3D";
import { TiltCard3D } from "@/components/three/TiltCard3D";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import type { Language } from "@/lib/types";
import { cn } from "@/lib/utils";

const HERO_PREVIEW_CONTENT: Record<
  Language,
  {
    topicTitle: string;
    pageRef: string;
    why: string;
    analogy: string;
    formula: string;
    mnemonic: string;
  }
> = {
  en: {
    topicTitle: "Laws of Reflection & Spherical Mirrors",
    pageRef: "From page 3",
    why: "Curved mirrors focus light in car headlights, dentist tools, and rear-view mirrors — worth 3–5 marks in board exams.",
    analogy: "Like bouncing a cricket ball off a smooth wall at 30° — it returns at exactly 30° on the other side.",
    formula: "$$\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$$",
    mnemonic: "CON-CAVE = rays CON-verge inside a cave (f < 0). CON-VEX = wide rear-view (f > 0).",
  },
  hi: {
    topicTitle: "परावर्तन के नियम और गोलीय दर्पण (Spherical Mirrors)",
    pageRef: "पेज 3 से",
    why: "गाड़ी की हेडलाइट, डॉक्टर के उपकरण और साइड मिरर में गोलीय दर्पण काम आते हैं — बोर्ड परीक्षा में 3–5 अंक पक्के!",
    analogy: "जैसे क्रिकेट की गेंद दीवार से 30° कोण पर टकराकर ठीक 30° पर वापस लौटती है।",
    formula: "$$\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$$",
    mnemonic: "अवतल (Concave) = अंदर धँसा (f ऋणात्मक); उत्तल (Convex) = बाहर उभरा साइड मिरर (f धनात्मक)!",
  },
  hinglish: {
    topicTitle: "Laws of Reflection & Spherical Mirrors",
    pageRef: "Page 3 se",
    why: "Bike headlight, dentist mirror aur car ke side mirror mein yahi concept lagta hai — exam mein 3–5 marks pakke!",
    analogy: "Jaise cricket ball ko 30° par smooth wall par maaro toh woh exact 30° par wapas bounce hoti hai.",
    formula: "$$\\frac{1}{f} = \\frac{1}{v} + \\frac{1}{u}$$",
    mnemonic: "Con-CAVE matlab gufa jaisa andar (f negative), Con-VEX matlab vehicle side mirror (f positive)!",
  },
};

const FAQ_ITEMS = [
  {
    q: "Can I upload handwritten Hindi or English class notes photos?",
    a: "Yes! Take photos of textbook pages, coaching handouts, or mixed Hindi + English handwritten notebooks. Our multimodal AI reads diagrams, tables, and math formulas directly.",
  },
  {
    q: "How does switching between Hindi, English, and Hinglish work?",
    a: "Every explanation, summary, quiz, game, and exam paper is generated natively in the language you pick (not clunky word-for-word translation), with English scientific terms kept clearly in brackets for Hindi.",
  },
  {
    q: "What are the 20-mark and 80-mark Quick Exams?",
    a: "Topic & Chapter Quick Exams follow a realistic 20-mark blueprint (MCQs, 2-mark short, 4-mark long). Full Syllabus Exams follow an 80-mark pattern distributed by topic importance. You can type answers or upload a photo of your handwritten sheet for AI rubric grading.",
  },
  {
    q: "Are my uploaded PDFs and photos private?",
    a: "Yes. Every uploaded file is stored privately under your account with Row Level Security. You can delete any document or your entire account anytime.",
  },
];

export function LandingInteractive({ plans }: { plans: PlanDefinition[] }) {
  const { language, setLanguage } = useApp();
  const router = useRouter();
  const [enteringDemo, setEnteringDemo] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const preview = HERO_PREVIEW_CONTENT[language];

  async function handleStartDemo() {
    if (isSupabaseConfigured()) {
      router.push("/login?next=/dashboard");
      return;
    }
    setEnteringDemo(true);
    try {
      await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ onboardingCompleted: true }),
      });
      router.push("/dashboard");
      router.refresh();
    } finally {
      setEnteringDemo(false);
    }
  }

  return (
    <div className="studio-bg min-h-screen text-slate-900 dark:text-slate-100">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-sky-200/70 bg-white/75 backdrop-blur-xl dark:border-sky-500/20 dark:bg-slate-950/75">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-sky-500 to-emerald-400 text-white shadow-[0_6px_16px_-4px_rgba(14,165,233,0.55)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="text-lg font-extrabold tracking-tight">{APP_CONFIG.appName}</span>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-semibold text-slate-600 md:flex dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-sky-600 dark:hover:text-sky-400">
              How it works
            </a>
            <a href="#languages" className="hover:text-sky-600 dark:hover:text-sky-400">
              3 Languages
            </a>
            <a href="#pricing" className="hover:text-sky-600 dark:hover:text-sky-400">
              Pricing
            </a>
            <a href="#faq" className="hover:text-sky-600 dark:hover:text-sky-400">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <LanguageSwitcher compact />
            </div>
            <ThemeToggle />
            <Link href="/login">
              <Button variant="outline" size="sm" className="hidden sm:inline-flex">
                Log in
              </Button>
            </Link>
            <Button size="sm" onClick={handleStartDemo} disabled={enteringDemo} data-testid="hero-demo-cta">
              {enteringDemo ? "Opening..." : "Try Demo"}
            </Button>
          </div>
        </div>
      </header>

      {/* Hero Section (Option 2: Interactive WebGL 3D Studio) */}
      <section className="relative overflow-hidden border-b border-sky-200/60 px-4 pt-10 pb-14 sm:px-6 sm:pt-14 sm:pb-20 dark:border-sky-500/15">
        <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <Badge className="px-3 py-1 text-xs">
              Built for Class 6 to Graduation • Hindi, English & Hinglish
            </Badge>
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
              Turn messy PDFs & note photos into{" "}
              <span className="studio-gradient-text">
                crystal-clear topics, games & exams.
              </span>
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              Upload any chapter PDF or handwritten notebook photo. Study in simple{" "}
              <strong>English, हिंदी, or Hinglish</strong> with 60-second revision cards, quizzes,
              touch games, and real 20 & 80-mark exams.
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button size="lg" onClick={handleStartDemo} disabled={enteringDemo} className="w-full sm:w-auto">
                {enteringDemo ? "Loading Demo..." : "Explore Interactive Demo"}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <Link href="/signup" className="w-full sm:w-auto">
                <Button variant="outline" size="lg" className="w-full">
                  Create Free Account
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-500" /> Free 1 subject & demo syllabus
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-500" /> Installable Android PWA
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-500" /> Source page citations
              </span>
            </div>
          </div>

          {/* Interactive 3D WebGL Book & Prism Studio + Live Language Card */}
          <div className="space-y-5 lg:col-span-6" id="languages">
            <StudyStudioHero3D />

            <TiltCard3D intensity={5}>
              <Card className="overflow-hidden border-sky-200/80 shadow-xl dark:border-sky-500/25">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200/60 bg-sky-50/75 px-4 py-3 dark:border-sky-500/20 dark:bg-slate-900/80">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <Languages className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <span>Try switching language live:</span>
                  </div>
                  <div className="flex gap-1 rounded-lg bg-white/90 p-0.5 shadow-xs dark:bg-slate-800">
                    {(["en", "hi", "hinglish"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={cn(
                          "rounded-md px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                          language === lang
                            ? "bg-gradient-to-r from-blue-600 to-sky-500 text-white dark:from-sky-400 dark:to-emerald-400 dark:text-slate-950"
                            : "text-slate-600 hover:bg-sky-50 dark:text-slate-300 dark:hover:bg-slate-700"
                        )}
                      >
                        {lang === "en" ? "English" : lang === "hi" ? "हिंदी" : "Hinglish"}
                      </button>
                    ))}
                  </div>
                </div>

                <CardContent className="space-y-3.5 p-4 sm:p-5 devanagari-safe">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge variant="success" className="mb-1.5">
                        {preview.pageRef}
                      </Badge>
                      <h2 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                        {preview.topicTitle}
                      </h2>
                    </div>
                  </div>

                  {/* Simulated 6-tab bar */}
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-sky-50/90 p-1 text-[11px] font-semibold sm:grid-cols-6 dark:bg-slate-800/80">
                    <span className="rounded-lg bg-white py-1.5 text-center text-sky-700 shadow-xs dark:bg-sky-500/20 dark:text-sky-300">
                      Learn
                    </span>
                    <span className="py-1.5 text-center text-slate-600 dark:text-slate-400">Summary</span>
                    <span className="py-1.5 text-center text-slate-600 dark:text-slate-400">Quiz</span>
                    <span className="py-1.5 text-center text-slate-600 dark:text-slate-400">Challenge</span>
                    <span className="py-1.5 text-center text-slate-600 dark:text-slate-400">Game</span>
                    <span className="py-1.5 text-center text-slate-600 dark:text-slate-400">Exam 20m</span>
                  </div>

                  <div className="rounded-xl border border-sky-200/70 bg-sky-50/70 p-3.5 text-sm dark:border-sky-500/20 dark:bg-sky-950/30">
                    <div className="mb-1 text-xs font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                      Why does this matter?
                    </div>
                    <p className="text-slate-700 dark:text-slate-200">{preview.why}</p>
                  </div>

                  <div className="rounded-xl border border-sky-200/60 bg-white/90 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-950/80">
                    <div className="mb-1 text-xs font-bold text-amber-600 dark:text-amber-400">
                      Everyday Analogy
                    </div>
                    <p className="text-slate-700 dark:text-slate-300">{preview.analogy}</p>
                    <div className="mt-2 rounded-lg bg-sky-50/70 px-3 py-1.5 text-center dark:bg-slate-900">
                      <MathText text={preview.formula} />
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/80 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-500/20 dark:bg-emerald-950/40 dark:text-emerald-200">
                    <strong>Memory Trick:</strong> {preview.mnemonic}
                  </div>
                </CardContent>
              </Card>
            </TiltCard3D>
          </div>
        </div>
      </section>

      {/* Zero-Signup Instant "Aha!" Preview */}
      <ZeroSignupPreview />

      {/* Before -> After Transformation Showcase */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 text-center">
            <Badge variant="outline" className="mb-2">Before → After</Badge>
            <h2 className="text-xl font-extrabold sm:text-2xl">
              From Dense 40-Page Textbook to Clear Visual Mastery
            </h2>
          </div>
          <div className="grid items-stretch gap-5 md:grid-cols-2">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-5 dark:border-rose-900/50 dark:bg-rose-950/20">
              <div className="text-xs font-extrabold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                Before — Raw PDF / Blurry Notebook Page
              </div>
              <div className="mt-3 space-y-2 rounded-xl border border-rose-200/70 bg-white/80 p-3.5 font-mono text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                <p>Ch.12 Pg.47: &ldquo;At const temp T, I prop V =&gt; V/I=R (const). Note: rho = R*A/L ...&rdquo;</p>
                <p className="opacity-80">[Handwritten margin note unreadable... table cut off at corner... 18 pages left to revise tonight]</p>
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="text-xs font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                After — Structured Hindi / English / Hinglish Study Pack
              </div>
              <div className="mt-3 space-y-2 rounded-xl border border-emerald-200/70 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="success">From page 47</Badge>
                  <Badge variant="outline">60s Card</Badge>
                  <Badge variant="outline">Mermaid Diagram</Badge>
                  <Badge variant="outline">Audio Mode</Badge>
                </div>
                <p className="font-bold text-slate-900 dark:text-white">
                  Simple Analogy + Ask Doubt Tutor + 6 Games + 20-Mark Exam
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  &ldquo;Resistance wire ke traffic jam jaisa hai — wire lamba (L) toh zyada jam, wire mota (A) toh kam jam!&rdquo;
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 text-center">
          <Badge variant="outline" className="mb-2">
            3 Simple Steps
          </Badge>
          <h2 className="text-2xl font-extrabold sm:text-3xl">From Raw Notes to Exam Readiness</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: UploadCloud,
              step: "1. Upload PDFs or Phone Photos",
              desc: "Drop textbook chapters (up to 30 MB) or snap photos of handwritten notebook pages directly from your mobile camera.",
            },
            {
              icon: FileText,
              step: "2. AI Structures Your Syllabus",
              desc: "Automatically detects chapters, topics, formulas, diagrams & page numbers. Rename, merge, split, or reorder anytime.",
            },
            {
              icon: GraduationCap,
              step: "3. Learn, Play & Practice Exams",
              desc: "Master every topic with analogies, 60-second cards, 6 touch games, and realistic 20-mark & 80-mark exams with AI grading.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <TiltCard3D key={item.step}>
                <Card className="h-full p-2">
                  <CardHeader>
                    <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/15 via-sky-500/20 to-emerald-400/20 text-sky-600 dark:text-sky-300">
                      <Icon className="h-5 w-5" />
                    </div>
                    <CardTitle>{item.step}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </CardContent>
                </Card>
              </TiltCard3D>
            );
          })}
        </div>

        {/* Highlight Chips */}
        <div className="mt-10 grid gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <BookOpenCheck className="h-6 w-6 shrink-0 text-indigo-600" />
            <div className="text-xs sm:text-sm">
              <div className="font-bold">Grounded in Your Material</div>
              <div className="text-slate-500 dark:text-slate-400">Page citations + labeled Extra Help</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Gamepad2 className="h-6 w-6 shrink-0 text-emerald-600" />
            <div className="text-xs sm:text-sm">
              <div className="font-bold">6 Mobile Revision Games</div>
              <div className="text-slate-500 dark:text-slate-400">Flashcards, Match, Blitz & Boss Battle</div>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Timer className="h-6 w-6 shrink-0 text-amber-600" />
            <div className="text-xs sm:text-sm">
              <div className="font-bold">20 & 80-Mark Quick Exams</div>
              <div className="text-slate-500 dark:text-slate-400">Typed or photo handwritten answer grading</div>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section (Config-driven) */}
      <section
        id="pricing"
        className="border-y border-sky-200/60 bg-white/55 px-4 py-16 backdrop-blur-md sm:px-6 dark:border-sky-500/15 dark:bg-slate-950/55"
      >
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <Badge className="mb-2">Student-Friendly Pricing</Badge>
            <h2 className="text-2xl font-extrabold sm:text-3xl">Start Free, Upgrade When Exams Approach</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Pay safely via UPI, Debit/Credit Cards, or Netbanking with Razorpay.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <TiltCard3D key={plan.slug}>
                <Card
                  className={cn(
                    "flex h-full flex-col justify-between p-6",
                    plan.highlighted &&
                      "border-2 border-sky-500 shadow-[0_14px_40px_-14px_rgba(14,165,233,0.45)] dark:border-sky-400"
                  )}
                >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-extrabold">{plan.name}</h3>
                    {plan.badge && <Badge>{plan.badge}</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{plan.tagline}</p>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-black">
                      {plan.priceInr === 0 ? "Free" : `₹${plan.priceInr}`}
                    </span>
                    {plan.priceInr > 0 && (
                      <span className="text-xs font-medium text-slate-500">
                        /{plan.billingCycle === "weekly" ? "7 days" : plan.billingCycle === "monthly" ? "month" : "year"}
                      </span>
                    )}
                  </div>
                  <ul className="mt-5 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link href="/pricing" className="mt-6 block">
                  <Button
                    variant={plan.highlighted ? "default" : "outline"}
                    className="w-full"
                  >
                    {plan.priceInr === 0 ? "Start Free" : `Choose ${plan.name}`}
                  </Button>
                </Link>
              </Card>
              </TiltCard3D>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="mb-8 text-center text-2xl font-extrabold">What Students Say</h2>
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              name: "Priya K. • Class 10 (Lucknow)",
              quote:
                "Switching to Hinglish made Physics numericals click in 10 minutes. The 60-second revision cards saved me right before pre-boards.",
            },
            {
              name: "Sahil M. • B.Sc. Computer Science (Pune)",
              quote:
                "I snapped photos of 18 pages of handwritten OS notes and got clean chapter topics, quizzes, and a 20-mark mock test the same evening.",
            },
            {
              name: "Neha T. • Class 12 Bio (Jaipur)",
              quote:
                "Uploading my written 4-mark answers and seeing exactly which rubric points I missed helped boost my practice score.",
            },
          ].map((item) => (
            <Card key={item.name} className="p-5">
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                &ldquo;{item.quote}&rdquo;
              </p>
              <div className="mt-4 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                {item.name}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <h2 className="mb-6 text-center text-2xl font-extrabold">Frequently Asked Questions</h2>
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <Card key={item.q} className="overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left text-sm font-bold cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn("h-4 w-4 shrink-0 transition-transform", isOpen && "rotate-180")}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-slate-100 px-4 py-3 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    {item.a}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white px-4 py-8 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div>
            <strong className="text-slate-800 dark:text-slate-200">{APP_CONFIG.appName}</strong> —{" "}
            {APP_CONFIG.notices.uploadRights} {APP_CONFIG.notices.aiDisclaimer}
          </div>
          <div className="flex items-center gap-4 font-semibold">
            <Link href="/legal/terms" className="hover:underline">
              Terms
            </Link>
            <Link href="/legal/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/legal/refund" className="hover:underline">
              Refund Policy
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
