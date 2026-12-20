# StudyMitra AI

> Configurable AI Study Companion PWA for Indian school & college students (Class 6 to graduation & competitive exam beginners).

Students upload subject PDFs or photos of handwritten notes/textbook pages and receive simple, grounded topic-wise explanations in **English, हिंदी (Devanagari), or Hinglish**, complete with **Quick Summaries**, **60-second revision cards**, **Adaptive Quizzes**, **Challenges**, **6 Touch Games**, and **20-mark / 80-mark Quick Exams** with AI rubric grading.

---

## Key Features

- **Configurable Brand & Plans:** Brand name, support email, upload limits (`config/app.config.ts`), pricing tiers, quotas, exam blueprints, and XP rules (`config/plans.config.ts`) live in config and the editable Admin Panel — zero hardcoded limits.
- **3 Native Study Languages:** Global switcher (`English` | `हिंदी` | `Hinglish`) cached independently per `(topic_id, language)` with `Noto Sans Devanagari` + `Plus Jakarta Sans` typography and KaTeX math rendering.
- **Multimodal AI Pipeline (`lib/ai/provider.ts`):** Built on `@google/genai` (default `gemini-4-hydrogen` / `gemini-3.5-flash-lite` via `AI_MODEL` / `AI_FAST_MODEL`) with Zod structured-output validation + retries, prompt-injection sandboxing, source page citations (`From page X`), and token/cost logging.
- **6-Tab Topic Workspace:** `Learn` → `Quick Summary` → `Quiz` → `Challenge` → `Game` (6 touch games) → `Quick Exam` (20-mark Topic/Chapter & 80-mark weighted Full Syllabus exams with typed or handwritten photo answer grading).
- **Freemium + Razorpay Payments:** Free Starter vs Pro Monthly/Yearly enforced on the server, Razorpay UPI/Card checkout + HMAC-SHA256 webhook verification (`/api/webhooks/razorpay`), plus full Test-Mode simulation when keys are absent.
- **PWA & Offline Support:** Installable Web App Manifest + Service Worker + local caching of previously opened topics and summaries.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router), TypeScript, Tailwind CSS v4
- **Database, Auth & Storage:** Supabase (PostgreSQL + Row Level Security, Google/Email OTP/Phone OTP Auth, private Storage buckets) + built-in local JSON sandbox mode (`NEXT_PUBLIC_DEMO_MODE="true"`)
- **AI:** `@google/genai` behind `src/lib/ai/provider.ts`
- **Payments:** Razorpay SDK + HMAC webhook verification
- **Testing:** Vitest (unit tests) + Playwright (real Chrome E2E tests)

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   - For instant local exploration without external keys, keep `NEXT_PUBLIC_DEMO_MODE="true"` and `AI_PROVIDER="fallback"`.
   - To enable live Gemini multimodal PDF/image processing, set `AI_PROVIDER="gemini"` and `GEMINI_API_KEY="..."`.

3. **Seed demo data (Demo Subject + 3 Plans + 171 localized questions):**
   ```bash
   npm run seed
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) and click **Explore Interactive Demo** (or sign in at `/login`).

---

## Environment Variables (`.env.example`)

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | Public | Product display name (default: `StudyMitra AI`) |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical URL (e.g. `https://studymitra.in`) |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Public | Displayed in legal & refund pages |
| `NEXT_PUBLIC_DEMO_MODE` | Public | `"true"` enables local sandbox DB without Supabase |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Server-side privileged client for webhooks & admin |
| `AI_PROVIDER` | Server | `"gemini"` (live) or `"fallback"` (local deterministic) |
| `GEMINI_API_KEY` | Server | Google AI Studio / Gemini API key (never expose publicly) |
| `AI_MODEL` | Server | Primary multimodal model (`gemini-4-hydrogen`) |
| `AI_FAST_MODEL` | Server | Fast question/grading model (`gemini-3.5-flash-lite`) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Public | Razorpay key ID (test or live) |
| `RAZORPAY_KEY_SECRET` | Server | Razorpay order signing secret |
| `RAZORPAY_WEBHOOK_SECRET` | Server | Razorpay webhook HMAC secret |
| `ADMIN_EMAILS` | Server | Comma-separated emails granted `/admin` access |

---

## Database Migrations (Supabase)

1. Create a new Supabase project.
2. Run the migration file in the Supabase SQL Editor (or via Supabase CLI):
   - [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql)
3. Enable **Google OAuth**, **Email (OTP)**, and optionally **Phone (SMS via Twilio/MSG91)** under *Authentication → Providers* in Supabase.
4. Add `https://your-domain.com/auth/callback` and `http://localhost:3000/auth/callback` under *Authentication → URL Configuration → Redirect URLs*.
5. Run `npm run seed` with Supabase credentials in `.env.local` to populate the `plans` table.

---

## Deploying to Vercel + Supabase (or AWS Amplify)

### Vercel + Supabase
This repo includes [`vercel.json`](vercel.json) pre-configured for Next.js App Router (`bom1` Mumbai region, `60s` API function timeout for Gemini multimodal PDF/exam routes, and PWA service-worker headers).

1. Go to [vercel.com/new](https://vercel.com/new) and import `ishantesport5565/StudyMitra`.
2. Framework Preset is auto-detected as **Next.js** (Build Command: `npm run build`, Output Directory: default `.next`).
3. Add Environment Variables in Vercel Project Settings → Environment Variables:
   - **Quick Sandbox / Zero-Database Preview:** Leave Supabase blank and set `NEXT_PUBLIC_DEMO_MODE="true"`, `AI_PROVIDER="gemini"`, and `GEMINI_API_KEY="..."` (the app automatically writes demo sandbox state to `/tmp` on Vercel).
   - **Full Production Mode:** Set `NEXT_PUBLIC_DEMO_MODE="false"`, `NEXT_PUBLIC_APP_URL="https://your-project.vercel.app"`, `AI_PROVIDER="gemini"`, `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, plus Razorpay keys (`NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`).
4. Click **Deploy**! Vercel automatically handles Next.js App Router and `after()` background document jobs.
5. Configure Razorpay Dashboard webhook URL to `https://your-project.vercel.app/api/webhooks/razorpay` (event: `payment.captured`).

### Hosting on AWS (AWS Amplify / App Runner)
- Connect the same GitHub repo to **AWS Amplify Hosting** (SSR Next.js supported out of the box), add the same server environment variables in Amplify Environment Variables, and deploy.

---

## Testing

```bash
# TypeScript typecheck
npx tsc --noEmit

# Unit tests (exam paper assembly, scoring, quotas, upload validation, sanitization)
npm run test:unit

# End-to-end Playwright browser tests (start dev server on port 3000 first)
npx playwright test

# Production build check
npm run build
```
