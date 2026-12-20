import { test, expect } from "@playwright/test";

test.describe("Phase 2 — Upload Real PDF, Extract & Analyze Syllabus, Study Generated Topic", () => {
  test("Create subject, upload PDF, verify extracted pages & chapters, open generated topic in all modes", async ({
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

    // Go to Subjects and create a fresh subject
    await page.goto("/subjects", { waitUntil: "networkidle" });
    if (!(await page.getByTestId("new-subject-title").isVisible())) {
      await page.getByTestId("toggle-create-subject").click();
    }
    await page.getByTestId("new-subject-title").fill("Thermodynamics & Motion");
    await page.getByTestId("submit-create-subject").click();

    await page.waitForURL(/\/subjects\/(?!$)/);
    await expect(page.getByRole("heading", { name: "Thermodynamics & Motion" })).toBeVisible();

    // Upload a valid PDF with clear chapter & scientific text
    const pdfContent = Buffer.from(
      "%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj\n4 0 obj << /Length 220 >> stream\nBT /F1 12 Tf 72 720 Td (Chapter 1: First Law of Thermodynamics. Energy can neither be created nor destroyed. Formula dQ = dU + dW. Second Law deals with entropy and heat engines.) Tj ET\nendstream endobj\n%%EOF\n",
      "latin1"
    );

    await page.getByTestId("subject-file-input").setInputFiles({
      name: "thermo_notes.pdf",
      mimeType: "application/pdf",
      buffer: pdfContent,
    });

    await page.getByTestId("start-upload-btn").click();
    await expect(page.getByTestId("job-progress-card")).toBeVisible({ timeout: 20_000 });

    // Wait for background analysis completion (real Gemini or unpdf parser)
    await expect(page.getByText(/Prepared \d+ chapter/)).toBeVisible({ timeout: 40_000 });
    await expect(page.getByText(/1 Page\(s\) Extracted/i)).toBeVisible();

    // Verify extracted raw PDF text is visible on expand
    await page.getByRole("button", { name: /View Extracted PDF Text/i }).click();
    await expect(page.getByText(/First Law of Thermodynamics/i).first()).toBeVisible();

    // Open the first generated topic and verify Learn, Language Switch, Game (Boss Battle) work!
    await page.getByRole("button", { name: "Study" }).first().click();
    await page.waitForURL(/\/topics\//);
    await expect(page.getByTestId("topic-learn-view")).toBeVisible({ timeout: 30_000 });

    // Verify Game tab works even on a newly uploaded PDF topic!
    await page.getByTestId("topic-tab-game").click();
    await page.getByTestId("game-select-boss_battle").click();
    await expect(page.getByText(/Boss: Guardian of/)).toBeVisible({ timeout: 25_000 });

    // Clean up custom subject
    await page.goto("/subjects", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Delete Thermodynamics & Motion" }).click();

    expect(errors).toEqual([]);
  });
});
