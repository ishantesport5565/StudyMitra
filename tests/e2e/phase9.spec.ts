import { test, expect } from "@playwright/test";

test.describe("Phase 9 — Friends System, Study Squads, Exam Competition Rooms & Friends Leaderboard", () => {
  test("Add friend by code, sort Friends Leaderboard, create Study Squad sprint, and compete in Exam Room", async ({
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

    // Load demo subject so Exam Room can generate a 20-mark competition paper
    await page.evaluate(() => fetch("/api/subjects/demo", { method: "POST" }));

    // 1. Visit Friends Hub
    await page.goto("/friends", { waitUntil: "networkidle" });
    await expect(page.getByTestId("friends-hub")).toBeVisible();
    await expect(page.getByTestId("my-friend-code")).toBeVisible();
    await expect(page.getByTestId("leaderboard-row-SM-0002")).toBeVisible();

    // 2. Add friend Rohan by Friend Code SM-0003
    await page.getByTestId("friend-code-input").fill("SM-0003");
    await page.getByTestId("add-friend-btn").click();
    await expect(page.getByTestId("leaderboard-row-SM-0003")).toBeVisible({ timeout: 10_000 });

    // Sort toggle works cleanly
    await page.getByRole("button", { name: "Streak" }).click();
    await page.getByRole("button", { name: "Exam Avg %" }).click();
    await page.getByRole("button", { name: "XP Points" }).click();

    // 3. Study Together Squads: create squad & start Pomodoro sprint
    await page.getByTestId("friends-tab-squads").click();
    await expect(page.getByTestId("study-squads-panel")).toBeVisible();
    await page.getByTestId("new-squad-name").fill("Physics Toppers Club");
    await page.getByTestId("create-squad-btn").click();
    await expect(page.getByRole("heading", { name: "Physics Toppers Club" })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByTestId("squad-timer-btn-SQ-10AB").click();
    await expect(page.getByTestId("squad-timer-btn-SQ-10AB")).toContainText(/Pause Sprint/i);

    // 4. Same-Paper Exam Competition Room
    await page.getByTestId("friends-tab-exams").click();
    await expect(page.getByTestId("exam-rooms-panel")).toBeVisible();
    await page.getByTestId("create-exam-room-btn").click();
    await page.waitForURL(/\/friends\/exam\/EX-/);

    await expect(page.getByTestId("exam-room-page")).toBeVisible();
    await expect(page.getByTestId("exam-room-standings")).toBeVisible();

    // Submit the room exam and verify live room ranking updates
    await page.getByTestId("submit-exam-btn").click();
    await expect(page.getByTestId("exam-result-screen")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByTestId("exam-room-standings")).toContainText("1 Finished");

    // 5. Mobile zero-overflow check on /friends
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/friends", { waitUntil: "networkidle" });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBeFalsy();
    expect(errors).toEqual([]);
  });
});
