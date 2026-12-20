import { test, expect } from "@playwright/test";

test.describe("Phase 5 — Quick Exam Mode (20-Mark Topic & 80-Mark Full Syllabus) + AI Grading", () => {
  test("Topic 20-mark exam and Full 80-mark exam launch, answer, mark-for-review, submit & show analytics", async ({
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

    // 1. Open Topic 1 -> Quick Exam tab -> Launch 20-Mark Topic Exam
    await page.goto(
      "/subjects/00000000-0000-4000-8000-000000000101/topics/00000000-0000-4000-8000-000000000301",
      { waitUntil: "networkidle" }
    );
    await page.getByTestId("lang-switch-en").first().click();
    await page.getByTestId("topic-tab-exam").click();
    await page.getByTestId("launch-topic-20-exam").click();

    await page.waitForURL(/\/exams\/new/);
    await expect(page.getByText("6 × 1 = 6 marks")).toBeVisible();
    await page.getByTestId("launch-exam-btn").click();

    await page.waitForURL(/\/exams\/(?!new)[a-zA-Z0-9-]+/);
    await expect(page.getByTestId("live-exam-runner")).toBeVisible();
    await expect(page.getByText("Question Palette (20 Marks)")).toBeVisible();

    // Answer Q1 MCQ & Mark for review on Q2
    await page.getByRole("button", { name: "35°" }).click();
    await page.getByRole("button", { name: "Save & Next" }).click();
    await page.getByTestId("mark-review-btn").click();
    await expect(page.getByRole("button", { name: /Marked for Review/i })).toBeVisible();

    // Jump to Question 7 (Section B short answer) via palette & type an answer
    await page.getByRole("button", { name: "7", exact: true }).click();
    await page
      .getByTestId("exam-written-textarea")
      .fill("Angle of incidence equals angle of reflection and both rays with normal lie in the same plane.");

    // Submit 20-mark exam
    await page.getByTestId("submit-exam-btn").click();
    await expect(page.getByTestId("exam-result-screen")).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/\/ 20 \(/)).toBeVisible();
    await expect(page.getByText("Section-wise Score Breakdown")).toBeVisible();
    await expect(page.getByText("Revise These Topics")).toBeVisible();

    // 2. Launch 80-Mark Full Syllabus Exam
    await page.goto(
      "/exams/new?subjectId=00000000-0000-4000-8000-000000000101&type=full_80",
      { waitUntil: "networkidle" }
    );
    await expect(page.getByText(/20 × 1 = 20 marks/)).toBeVisible();
    await page.getByTestId("launch-exam-btn").click();

    await page.waitForURL(/\/exams\/(?!new)[a-zA-Z0-9-]+/);
    await expect(page.getByText("Question Palette (80 Marks)")).toBeVisible();
    await expect(page.getByText("Full Syllabus Exam (80 Marks)")).toBeVisible();

    // Submit 80-mark exam & confirm 80-mark total & 4 sections
    await page.getByTestId("submit-exam-btn").click();
    await expect(page.getByTestId("exam-result-screen")).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(/\/ 80 \(/)).toBeVisible();
    await expect(page.getByText(/Section D:/)).toBeVisible();

    expect(errors).toEqual([]);
  });
});
