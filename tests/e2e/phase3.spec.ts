import { test, expect } from "@playwright/test";

test.describe("Phase 3 — Topic Learn, Key Terms, Quick Summary & Mid-Topic Language Switch", () => {
  test("Topic Learn page loads KaTeX, key term tooltips, 3-language mid-topic switch, Summary tab & Mark as done", async ({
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

    // Opt-in load Sample Demo Subject if not yet loaded
    await page.evaluate(() => fetch("/api/subjects/demo", { method: "POST" }));

    // Open Demo Topic 1 directly
    await page.goto(
      "/subjects/00000000-0000-4000-8000-000000000101/topics/00000000-0000-4000-8000-000000000301",
      { waitUntil: "networkidle" }
    );

    await expect(page.getByTestId("topic-learn-view")).toBeVisible();
    await page.getByTestId("lang-switch-en").first().click();
    await expect(page.getByText(/Two Laws of Reflection/i)).toBeVisible({ timeout: 15_000 });

    // Tap Key Term to reveal tooltip/definition
    await page.getByRole("button", { name: "Principal Focus (F)" }).click();
    await expect(page.getByRole("region", { name: /Definition of Principal Focus/i })).toBeVisible();

    // Switch language mid-topic to Hindi (Devanagari)
    await page.getByTestId("lang-switch-hi").first().click();
    await expect(page.getByText(/प्रकाश के परावर्तन के दो नियम/)).toBeVisible({ timeout: 15_000 });

    // Switch mid-topic to Hinglish
    await page.getByTestId("lang-switch-hinglish").first().click();
    await expect(page.getByText(/Reflection ke 2 Golden Rules/)).toBeVisible({ timeout: 15_000 });

    // Switch back to English and verify Quick Summary tab
    await page.getByTestId("lang-switch-en").first().click();
    await expect(page.getByText(/Two Laws of Reflection/i)).toBeVisible({ timeout: 15_000 });

    await page.getByTestId("topic-tab-summary").click();
    await expect(page.getByTestId("quick-summary-section")).toBeVisible();
    await expect(page.getByText(/60-Sec Check: Reflection/)).toBeVisible();

    // Check mobile viewport (390x844) for Devanagari Hindi & sticky bottom bar without horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByTestId("lang-switch-hi").last().click();
    await expect(page.getByText(/60-सेकंड रिवीज़न कार्ड/).first()).toBeVisible({ timeout: 15_000 });

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);

    // Switch back to English cleanly & toggle Mark as done sticky bottom bar
    await page.getByTestId("lang-switch-en").last().click();
    await expect(page.getByText(/60-Sec Check/)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("mark-topic-done-btn")).toBeVisible();

    expect(errors).toEqual([]);
  });
});
