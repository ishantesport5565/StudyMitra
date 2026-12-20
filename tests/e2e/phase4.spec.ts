import { test, expect } from "@playwright/test";

test.describe("Phase 4 — Quizzes, Challenges & Mobile Games", () => {
  test("Topic Quiz, Challenge Explain-It-Back & Boss Battle / Flashcards games", async ({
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
    await page.evaluate(() => fetch("/api/subjects/demo", { method: "POST" }));

    // Open Demo Topic 1
    await page.goto(
      "/subjects/00000000-0000-4000-8000-000000000101/topics/00000000-0000-4000-8000-000000000301",
      { waitUntil: "networkidle" }
    );
    await page.getByTestId("lang-switch-en").first().click();

    // 1. Quiz tab
    await page.getByTestId("topic-tab-quiz").click();
    await expect(page.getByTestId("quiz-runner")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Question 1 of 10/)).toBeVisible();

    // Answer question 1 (True/False or MCQ or Match depending on mix)
    const tfBtn = page.getByRole("button", { name: "false", exact: true });
    if (await tfBtn.isVisible()) {
      await tfBtn.click();
      await page.getByTestId("quiz-check-btn").click();
      await expect(page.getByTestId("quiz-feedback")).toBeVisible();
      await page.getByTestId("quiz-next-btn").click();
    }

    // 2. Challenge tab -> Explain It Back
    await page.getByTestId("topic-tab-challenge").click();
    await expect(page.getByTestId("challenge-hub")).toBeVisible();
    await page.getByTestId("challenge-mode-explain").click();
    await page
      .getByTestId("explain-back-textarea")
      .fill("Angle of incidence equals angle of reflection, and concave mirrors converge parallel light rays to a negative focal length.");
    await page.getByTestId("explain-back-submit").click();
    await expect(page.getByTestId("explain-back-result")).toBeVisible({ timeout: 15_000 });

    // 3. Game tab -> Flashcard Flip & Boss Battle
    await page.getByTestId("topic-tab-game").click();
    await expect(page.getByTestId("games-arcade")).toBeVisible();
    await expect(page.getByText(/Card 1 of/)).toBeVisible();

    await page.getByTestId("game-select-boss_battle").click();
    await expect(page.getByText(/Boss: Guardian of/)).toBeVisible();

    // 4. Standalone /challenges page
    await page.goto("/challenges", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: /Daily Challenges/i })).toBeVisible();

    expect(errors).toEqual([]);
  });
});
