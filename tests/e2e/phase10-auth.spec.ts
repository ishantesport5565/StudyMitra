import { test, expect } from "@playwright/test";

test.describe("Phase 10 — Login, Email OTP, Phone OTP, Returning User Redirect & Mobile Auth", () => {
  test("Email OTP + returning user bypasses onboarding, and Phone OTP normalizes 10-digit number", async ({
    page,
    browser,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Mobile 390px Email OTP Flow on /login
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login", { waitUntil: "networkidle" });
    await expect(page.getByText("Welcome back")).toBeVisible();

    await page.getByPlaceholder("student@example.com").fill("otp_tester@studymitra.example");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await expect(page.getByTestId("otp-status-banner")).toBeVisible();

    // Wrong OTP rejected in sandbox mode
    await page.getByPlaceholder("123456").fill("999999");
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await expect(page.getByText(/enter test OTP 123456/i)).toBeVisible();

    // Correct OTP succeeds -> new user goes to /onboarding
    await page.getByPlaceholder("123456").fill("123456");
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await page.waitForURL("**/onboarding**");
    await page.getByRole("button", { name: /Open My Study Dashboard/i }).click();
    await page.waitForURL("**/dashboard");

    // Log out and sign back in with same email -> goes directly to /dashboard (no repeat onboarding)
    await page.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByPlaceholder("student@example.com").fill("otp_tester@studymitra.example");
    await page.getByRole("button", { name: "Send OTP" }).click();
    await page.getByPlaceholder("123456").fill("123456");
    await page.getByRole("button", { name: /Verify OTP/i }).click();
    await page.waitForURL("**/dashboard");

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBeFalsy();

    // 2. Phone OTP Flow with 10-digit Indian mobile number in a clean context
    const phoneCtx = await browser.newContext();
    const phonePage = await phoneCtx.newPage();
    phonePage.on("pageerror", (err) => errors.push(err.message));
    phonePage.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await phonePage.goto("http://localhost:3000/login", { waitUntil: "networkidle" });
    await phonePage.getByTestId("auth-tab-phone").click();
    await phonePage.getByPlaceholder("+91 9876543210").fill("9876543210");
    await phonePage.getByRole("button", { name: "Send OTP" }).click();
    await expect(phonePage.getByTestId("otp-status-banner")).toContainText("+919876543210");

    await phonePage.getByPlaceholder("123456").fill("123456");
    await phonePage.getByRole("button", { name: /Verify OTP/i }).click();
    await phonePage.waitForURL("**/onboarding**");
    await phonePage.getByRole("button", { name: /Open My Study Dashboard/i }).click();
    await phonePage.waitForURL("**/dashboard");

    // 3. Password Tab Sign Up / Login flow works cleanly
    await phonePage.evaluate(() => fetch("/api/auth/logout", { method: "POST" }));
    await phonePage.goto("http://localhost:3000/signup", { waitUntil: "networkidle" });
    await phonePage.getByTestId("auth-tab-password").click();
    await phonePage.getByPlaceholder("e.g. Aarav Sharma").fill("Priya Password");
    await phonePage.getByPlaceholder("student@example.com").fill("pw_user@studymitra.example");
    await phonePage.getByPlaceholder("••••••••").fill("secret123");
    await phonePage.getByRole("button", { name: /Create Account/i }).click();
    await phonePage.waitForURL("**/onboarding**");
    await phonePage.getByRole("button", { name: /Open My Study Dashboard/i }).click();
    await phonePage.waitForURL("**/dashboard");

    await phoneCtx.close();

    expect(errors).toEqual([]);
  });
});
