import { test, expect } from "@playwright/test";

test.describe("Phase 8 — Zero-Signup Preview, Doubt Tutor, Mermaid, Audio, Friend Challenge & ₹49 Pass", () => {
  test("Landing zero-signup instant preview, Before->After, ₹49 Exam Week Pass & mobile fit", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });

    // Before -> After & ₹49 Exam Week Pass visible
    await expect(page.getByText(/Before → After/i)).toBeVisible();
    await expect(page.getByText("Exam Week Pass").first()).toBeVisible();
    await expect(page.getByText("₹49").first()).toBeVisible();

    // Zero-signup preview works without login
    await page.getByTestId("instant-sample-preview-btn").click();
    await expect(page.getByTestId("instant-preview-result")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Ohm's Law/i).first()).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasHorizontalOverflow).toBeFalsy();
    expect(errors).toEqual([]);
  });

  test("Topic workspace shows Mermaid diagram, Audio button, Doubt Solver, ₹49 plan & Friend Challenge", async ({
    page,
    browser,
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

    // Load demo subject & navigate to Topic 1
    await page.evaluate(() => fetch("/api/subjects/demo", { method: "POST" }));
    await page.goto(
      "/subjects/00000000-0000-4000-8000-000000000101/topics/00000000-0000-4000-8000-000000000301",
      { waitUntil: "networkidle" }
    );

    // 1. Audio mode button + Mermaid SVG diagram
    await expect(page.getByTestId("listen-audio-btn").first()).toBeVisible();
    await expect(page.getByTestId("mermaid-diagram-card").first()).toBeVisible();
    await expect(page.getByTestId("mermaid-rendered-svg").first().locator("svg")).toBeVisible({
      timeout: 15_000,
    });

    // 2. Inline Ask StudyMitra Doubt AI Tutor
    await expect(page.getByTestId("doubt-solver-card")).toBeVisible();
    await page.getByTestId("doubt-input").fill("What is the formula for focal length?");
    await page.getByTestId("doubt-submit-btn").click();
    await expect(page.getByTestId("doubt-answer-box").first()).toBeVisible({ timeout: 20_000 });

    // 3. Pricing page shows ₹49 Exam Week Pass
    await page.goto("/pricing", { waitUntil: "networkidle" });
    await expect(page.getByTestId("upgrade-exam_pass-btn")).toBeVisible();

    // 4. Shared Friend Challenge link works publicly without login
    const shareRes = await page.evaluate(async () => {
      const qRes = await fetch(
        "/api/quiz?topicId=00000000-0000-4000-8000-000000000301&lang=en&difficulty=medium"
      );
      const qData = await qRes.json();
      const sRes = await fetch("/api/challenges/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicTitle: "Laws of Reflection",
          creatorScore: 2,
          totalQuestions: 3,
          language: "en",
          questions: (qData.questions ?? []).slice(0, 3),
        }),
      });
      return sRes.json();
    });

    expect(shareRes.sharePath).toMatch(/^\/challenge\/[a-f0-9]+$/);

    const guestContext = await browser.newContext();
    const guestPage = await guestContext.newPage();
    await guestPage.goto(`http://localhost:3000${shareRes.sharePath}`, {
      waitUntil: "networkidle",
    });
    await expect(guestPage.getByText("Beat My Score Challenge")).toBeVisible();
    await guestPage.getByTestId("submit-friend-challenge-btn").click();
    await expect(guestPage.getByTestId("friend-challenge-result")).toBeVisible();
    await guestContext.close();

    expect(errors).toEqual([]);
  });
});
