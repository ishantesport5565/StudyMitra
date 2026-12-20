# How to Launch and Sell StudyMitra AI — Checklist

Use this checklist before onboarding paying students in production.

## 1. Domain & Brand
- [ ] Update `appName`, `shortName`, `legalEntityName`, and `supportEmail` in `config/app.config.ts`.
- [ ] Connect a clean `.in` or `.com` domain (e.g., `studymitra.in`) in Vercel / AWS Amplify with automatic HTTPS.
- [ ] Update `NEXT_PUBLIC_APP_URL` and Supabase Auth Redirect URLs (`/onboarding`).

## 2. Supabase Production Hardening
- [ ] Run `supabase/migrations/001_initial_schema.sql` and verify **Row Level Security (RLS)** is enabled on every table (`profiles`, `subjects`, `documents`, `topic_content`, `exams`, `subscriptions`, `usage_logs`).
- [ ] Verify storage buckets (`study-materials`, `answer-sheets`) remain **private** (`public = false`).
- [ ] Enable Google OAuth + Email OTP (configure custom SMTP in Supabase so OTP emails never hit spam).
- [ ] Set `ADMIN_EMAILS` to your founder email(s) and set `NEXT_PUBLIC_DEMO_MODE="false"`.

## 3. Gemini AI & Cost Guardrails
- [ ] Set `AI_PROVIDER="gemini"` and `GEMINI_API_KEY` (server-side only).
- [ ] Set a monthly budget alert in Google Cloud / AI Studio.
- [ ] Review Free vs Pro `dailyAiCalls` and `monthlyUploads` in `/admin` so Free users get a wow experience while heavy exam prep converts to Pro.

## 4. Razorpay Live Mode
- [ ] Complete Razorpay KYC for your business/individual merchant account.
- [ ] Enable **UPI**, **Cards**, and **Netbanking** in Razorpay Dashboard.
- [ ] Switch `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from `rzp_test_...` to `rzp_live_...`.
- [ ] Add live webhook endpoint `https://your-domain.com/api/webhooks/razorpay` for `payment.captured` and store `RAZORPAY_WEBHOOK_SECRET`.
- [ ] Test one ₹1 / real Pro checkout end-to-end and verify `/admin` shows the subscription and revenue.

## 5. Legal, Trust & Support
- [ ] Review `/legal/terms`, `/legal/privacy`, and `/legal/refund` with your support email and entity name.
- [ ] Set up a support inbox (`support@yourdomain.in`) and WhatsApp/Telegram student community channel.
- [ ] Monitor `/admin` Flagged Content Queue daily during your first 2 weeks.

## 6. Go-to-Market Launch
- [ ] Pre-load 2–3 popular board/semester sample PDFs or invite 20 beta classmates for feedback on Hindi/Hinglish clarity.
- [ ] Share short 30-second mobile screen recordings showing: **Photo of notebook → Hinglish explanation + 60-sec card + 20-mark Quick Exam**.
- [ ] Offer an exam-season promo or annual student pass (`Pro Yearly`) right before mid-terms and board exams.
