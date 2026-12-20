import { test, expect } from "@playwright/test";

test.describe("Phase 1 — Landing, Auth, Clean Empty Dashboard, Onboarding & Mobile Shell", () => {
  test("Landing page language switch, theme toggle, clean empty start, onboarding & mobile layout", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Desktop landing page
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "networkidle" });
    await expect(page.getByText("StudyMitra AI").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Free Starter" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Pro Monthly" })).toBeVisible();

    // 2. Interactive 3-language preview switcher on landing
    const langSection = page.locator("#languages");
    await langSection.getByRole("button", { name: "हिंदी", exact: true }).click();
    await expect(langSection.getByText(/परावर्तन के नियम/)).toBeVisible();

    await langSection.getByRole("button", { name: "Hinglish", exact: true }).click();
    await expect(langSection.getByText(/Bike headlight/)).toBeVisible();

    await langSection.getByRole("button", { name: "English", exact: true }).click();
    await expect(langSection.getByText(/Curved mirrors focus light/)).toBeVisible();

    // 3. Theme toggle
    const themeBtn = page.getByTestId("theme-toggle");
    await themeBtn.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await themeBtn.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);

    // 4. Legal page works
    await page.goto("/legal/terms", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();

    // 5. Login via Instant Demo button -> Starts CLEAN with zero pre-loaded syllabus!
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByTestId("instant-demo-signin").click();
    await page.waitForURL("**/dashboard");
    await expect(page.getByTestId("empty-create-subject-cta")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Class 10 Science (Demo)" })).toHaveCount(0);

    // 6. Onboarding flow
    await page.goto("/onboarding", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Hinglish/i }).click();
    await page.getByRole("button", { name: /Class 10/i }).click();
    await page.getByRole("button", { name: /Open My Study Dashboard/i }).click();
    await page.waitForURL("**/dashboard");

    // 7. Mobile viewport check (no horizontal overflow + drawer works)
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("link", { name: "Mere Subjects" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Close navigation menu" }).click();

    // Switch back to English via compact header switcher
    await page.getByTestId("lang-switch-en").last().click();
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("link", { name: "My Subjects" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Close navigation menu" }).click();

    expect(errors).toEqual([]);
  });
});
