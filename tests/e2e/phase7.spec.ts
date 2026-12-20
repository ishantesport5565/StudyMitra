import { test, expect } from "@playwright/test";

test.describe("Phase 7 — Free Plan Enforcement, Razorpay Pro Upgrade & Admin Panel", () => {
  test("Free limit blocks 2nd subject, Pro upgrade via test mode unlocks it, Admin edits plans", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      // Allow expected 403 error message log when hitting Free quota gate
      if (msg.type() === "error" && !msg.text().includes("403")) {
        errors.push(msg.text());
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByTestId("instant-demo-signin").click();
    await page.waitForURL("**/dashboard");

    // 1. Create 1st custom subject (Free plan limit = 1)
    await page.goto("/subjects", { waitUntil: "networkidle" });
    if (!(await page.getByTestId("new-subject-title").isVisible())) {
      await page.getByTestId("toggle-create-subject").click();
    }
    await page.getByTestId("new-subject-title").fill("Subject One Free");
    await page.getByTestId("submit-create-subject").click();
    await page.waitForURL(/\/subjects\/(?!$)/);

    // 2. Try creating 2nd custom subject -> blocked by Free plan quota
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await page.getByTestId("toggle-create-subject").click();
    await page.getByTestId("new-subject-title").fill("Subject Two Blocked");
    await page.getByTestId("submit-create-subject").click();
    await expect(
      page.getByRole("main").getByText(/Free Starter.*allows up to 1 custom subject/i)
    ).toBeVisible();

    // 3. Upgrade to Pro Monthly via Razorpay Test Mode
    await page.goto("/pricing", { waitUntil: "networkidle" });
    await expect(page.getByText("1 / 1")).toBeVisible();
    await page.getByTestId("upgrade-pro_monthly-btn").click();
    await expect(page.getByTestId("razorpay-test-modal")).toBeVisible();
    await page.getByTestId("razorpay-test-pay-upi").click();
    await expect(page.getByText("PRO MONTHLY", { exact: true })).toBeVisible({ timeout: 10_000 });

    // 4. Now 2nd custom subject succeeds!
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await page.getByTestId("toggle-create-subject").click();
    await page.getByTestId("new-subject-title").fill("Subject Two Pro Unlocked");
    await page.getByTestId("submit-create-subject").click();
    await page.waitForURL(/\/subjects\/(?!$)/);
    await expect(page.getByRole("heading", { name: "Subject Two Pro Unlocked" })).toBeVisible();

    // 5. Admin Panel works & plan edits persist
    await page.goto("/admin", { waitUntil: "networkidle" });
    await expect(page.getByTestId("admin-console")).toBeVisible();
    await expect(page.getByText("Users & AI Usage Costs")).toBeVisible();

    await page.getByTestId("admin-plan-pro_monthly-subjects").fill("20");
    await page.getByTestId("save-plan-pro_monthly").click();
    await expect(page.getByText(/Saved Pro Monthly limits/i)).toBeVisible();

    expect(errors).toEqual([]);
  });
});
