import { test, expect } from "@playwright/test";

test.use({
  launchOptions: {
    executablePath:
      process.env.PLAYWRIGHT_CHROME_PATH ||
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  },
});

test.describe("Squad Voice Rooms (WebRTC)", () => {
  test("Student can join Squad Voice Room, toggle mic/deafen, and connect two tabs locally", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      permissions: ["microphone"],
    });
    const page1 = await context.newPage();
    const errors: string[] = [];
    page1.on("pageerror", (err) => errors.push(err.message));

    await page1.goto("/login", { waitUntil: "networkidle" });
    await page1.getByTestId("instant-demo-signin").click();
    await page1.waitForURL("**/dashboard");

    await page1.goto("/friends", { waitUntil: "networkidle" });
    await page1.getByTestId("friends-tab-squads").click();
    await expect(page1.getByTestId("study-squads-panel")).toBeVisible();

    await page1.getByTestId("new-squad-name").fill("Voice Study Squad");
    await page1.getByTestId("create-squad-btn").click();

    const joinBtn = page1.locator('[data-testid^="join-voice-btn-"]').first();
    await expect(joinBtn).toBeVisible({ timeout: 10_000 });
    const squadAttr = await joinBtn.getAttribute("data-testid");
    const squadCode = squadAttr!.replace("join-voice-btn-", "");

    await joinBtn.click();
    await expect(page1.getByTestId(`voice-participants-${squadCode}`)).toBeVisible({
      timeout: 10_000,
    });
    await expect(page1.getByTestId("voice-peer-self")).toBeVisible();

    // Mute and unmute controls
    const muteBtn = page1.getByTestId(`voice-mute-btn-${squadCode}`);
    await expect(muteBtn).toContainText(/Mic On/i);
    await muteBtn.click();
    await expect(muteBtn).toContainText(/Muted/i);
    await muteBtn.click();
    await expect(muteBtn).toContainText(/Mic On/i);

    // Deafen toggle
    const deafenBtn = page1.getByTestId(`voice-deafen-btn-${squadCode}`);
    await deafenBtn.click();
    await deafenBtn.click();

    // Open a second tab in the same browser context to test BroadcastChannel P2P handshake
    const page2 = await context.newPage();
    await page2.goto("/friends", { waitUntil: "networkidle" });
    await page2.getByTestId("friends-tab-squads").click();
    await page2.getByTestId(`join-voice-btn-${squadCode}`).click();
    await expect(page2.getByTestId(`voice-participants-${squadCode}`)).toBeVisible({
      timeout: 10_000,
    });

    // Leave cleanly
    await page2.getByTestId(`leave-voice-btn-${squadCode}`).click();
    await expect(page2.getByTestId(`join-voice-btn-${squadCode}`)).toBeVisible();
    await page1.getByTestId(`leave-voice-btn-${squadCode}`).click();
    await expect(page1.getByTestId(`join-voice-btn-${squadCode}`)).toBeVisible();

    expect(errors).toEqual([]);
    await context.close();
  });
});
