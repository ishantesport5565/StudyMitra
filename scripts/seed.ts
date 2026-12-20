/**
 * Idempotent seed script for StudyMitra AI.
 * Seeds plans & demo subject into local sandbox DB (and Supabase if live credentials are set).
 * Run: npm run seed
 */
import { localRepo } from "../src/lib/data/local-repo";
import { DEFAULT_PLAN_RECORDS, DEMO_USER_ID } from "../src/lib/data/seed-data";
import { createServiceRoleSupabaseClient, isSupabaseServerConfigured } from "../src/lib/supabase/server";

async function main() {
  const withDemo = process.argv.includes("--with-demo");
  console.log(`Seeding StudyMitra AI local sandbox database (${withDemo ? "with demo subject" : "clean empty syllabus"})...`);
  const db = localRepo.resetDemoSeed(withDemo);
  console.log(
    `Local seed complete: ${db.plans.length} plans, ${db.subjects.length} subject(s), ${db.topics.length} topics, ${db.questionBank.length} questions.`
  );

  if (isSupabaseServerConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log("Supabase credentials detected — syncing plans table...");
    const supa = createServiceRoleSupabaseClient();
    for (const plan of DEFAULT_PLAN_RECORDS) {
      const { error } = await supa.from("plans").upsert({
        slug: plan.slug,
        name: plan.name,
        tagline: plan.tagline,
        price_inr: plan.priceInr,
        billing_cycle: plan.billingCycle,
        limits_json: plan.limits,
        features_json: plan.features,
        is_active: plan.isActive,
      });
      if (error) {
        console.error(`Failed to upsert plan ${plan.slug}:`, error.message);
      }
    }
    console.log(`Synced plans to Supabase. Note: Demo subject auto-attaches for ${DEMO_USER_ID} or new signups.`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
