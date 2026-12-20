import { test, expect } from "@playwright/test";

test.describe("Phase 6 — Progress Dashboard, Gamification, Tour & Offline Cache", () => {
  test("Dashboard displays progress rings, streak calendar, badges, continue/revise & tour", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByTestId("instant-demo-signin").click();
    await page.waitForURL("**/dashboard");

    // Load optional sample demo subject via Dashboard CTA
    const loadDemoBtn = page.getByTestId("dashboard-load-demo-btn");
    if (await loadDemoBtn.isVisible()) {
      await loadDemoBtn.click();
      await page.waitForURL(/\/subjects\//);
      await page.goto("/dashboard", { waitUntil: "networkidle" });
    }

    // 1. Tour shows on fresh demo seed & can be completed
    const tour = page.getByTestId("first-time-tour");
    if (await tour.isVisible()) {
      await page.getByRole("button", { name: /Next Tip/i }).click();
      await page.getByRole("button", { name: /Next Tip/i }).click();
      await page.getByTestId("finish-tour-btn").click();
      await expect(tour).toBeHidden();
    }

    // 2. Progress ring, Continue where you left off, Revise today, Streak calendar, Badges
    await expect(page.getByText(/Continue where you left off/i)).toBeVisible();
    await expect(page.getByText(/Revise today/i)).toBeVisible();
    await expect(page.getByText("14-Day Study Streak Calendar")).toBeVisible();
    await expect(page.getByText(/Achievement Badges/i)).toBeVisible();
    await expect(page.getByRole("img", { name: /% progress/ }).first()).toBeVisible();

    // 3. Open a topic so it caches into offline localStorage, verify cache entry exists
    await page.getByRole("button", { name: /Resume/i }).click();
    await page.waitForURL(/\/topics\//);
    await expect(page.getByTestId("topic-learn-view")).toBeVisible({ timeout: 15_000 });

    const cachedKeys = await page.evaluate(() =>
      Object.keys(window.localStorage).filter((k) => k.startsWith("sm_offline_topic_"))
    );
    expect(cachedKeys.length).toBeGreaterThan(0);

    expect(errors).toEqual([]);
  });
});
