import { expect, type Page } from "@playwright/test";
import type { BuildOrder } from "../src/domain/build.types";
import type { GuideSession } from "../src/domain/guide-session";
import { communityGuide, essentialGuide } from "./fixtures/aoe-companion";
import { guideSession } from "./fixtures/guide-session";
import { deferred, test } from "./fixtures/tauri";

const currentSession = (page: Page) => page.getByRole("region", { name: "Current session" });
const urlField = (page: Page) => page.getByRole("textbox", { name: "AoE Companion guide URL" });
const importButton = (page: Page) => page.getByRole("button", { name: "Import and open overlay" });

async function importGuide(page: Page, url: string) {
  await urlField(page).fill(url);
  await importButton(page).click();
}

test("starts empty and focuses blank input without attempting an import", async ({ page, tauri }) => {
  const launcher = await tauri(page, { get_guide_session: () => null });
  await page.goto("/");
  await expect.poll(() => launcher.callsFor("get_guide_session").some((call) => call.settled)).toBe(true);
  await expect(currentSession(page)).toHaveCount(0);
  await urlField(page).fill("   ");
  await importButton(page).click();
  await expect(page.getByRole("alert")).toHaveText("Paste a public AoE Companion guide URL.");
  await expect(urlField(page)).toBeFocused();
  expect(launcher.calls.map((call) => call.command)).toEqual(["get_guide_session"]);
});

for (const { fixture, steps, firstAction } of [
  { fixture: communityGuide, steps: 2, firstAction: "Send scouts" },
  { fixture: essentialGuide, steps: 3, firstAction: "Queue up" },
]) {
  test(`imports ${fixture.title} through the launcher and opens at step 1`, async ({ page, context, tauri }) => {
    const overlay = await context.newPage();
    let session: GuideSession | null = null;
    const launcher = await tauri(page, {
      get_guide_session: () => session,
      fetch_aoe_companion_guide: () => fixture,
      replace_guide: ({ build }) => (session = guideSession(build as BuildOrder)),
      open_overlay: async () => { await overlay.goto("/overlay"); },
    });
    await tauri(overlay, { get_guide_session: () => session });
    await page.goto("/");
    await importGuide(page, fixture.sourceUrl);

    await expect(currentSession(page)).toContainText(fixture.title);
    await expect(currentSession(page)).toContainText(`Step 1 of ${steps}`);
    await expect(overlay.getByRole("heading", { level: 1 })).toHaveText(fixture.title);
    await expect(overlay.getByRole("navigation")).toContainText(`Step 1 of ${steps}`);
    await expect(overlay.getByRole("region", { name: "Step actions" })).toHaveText(firstAction);
    await expect(urlField(page)).toHaveValue("");
    expect(launcher.callsFor("fetch_aoe_companion_guide").map(({ payload }) => payload)).toEqual([{ url: fixture.sourceUrl }]);
    expect(launcher.callsFor("replace_guide")).toHaveLength(1);
    expect(launcher.callsFor("open_overlay")).toHaveLength(1);
  });
}

test("serializes repeated submissions while importing and opening", async ({ page, tauri }) => {
  const fetch = deferred<typeof communityGuide>();
  const open = deferred<void>();
  const launcher = await tauri(page, {
    get_guide_session: () => null,
    fetch_aoe_companion_guide: () => fetch.promise,
    replace_guide: ({ build }) => guideSession(build as BuildOrder),
    open_overlay: () => open.promise,
  });
  await page.goto("/");
  await expect.poll(() => launcher.callsFor("get_guide_session").some((call) => call.settled)).toBe(true);
  await urlField(page).fill(communityGuide.sourceUrl);
  await page.locator("form").evaluate((form) => {
    for (let attempt = 0; attempt < 2; attempt++) {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    }
  });
  await expect(page.getByRole("button", { name: "Importing guide…" })).toBeDisabled();
  await expect(urlField(page)).toBeDisabled();
  await expect.poll(() => launcher.callsFor("fetch_aoe_companion_guide").length).toBe(1);
  expect(launcher.callsFor("open_overlay")).toHaveLength(0);

  fetch.resolve(communityGuide);
  await expect(page.getByRole("button", { name: "Opening overlay…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Reopen overlay" })).toBeDisabled();
  await expect.poll(() => launcher.callsFor("open_overlay").length).toBe(1);
  open.resolve();
  await expect(importButton(page)).toBeEnabled();
  expect(launcher.calls.map(({ command }) => command)).toEqual([
    "get_guide_session", "fetch_aoe_companion_guide", "replace_guide", "open_overlay",
  ]);
});

const failures = [
  { name: "unsupported URL", url: "https://example.com/guide", error: "Enter a public HTTPS AoE Companion community or essential guide URL.", message: /public HTTPS.*try again/ },
  { name: "missing guide", error: "AoE Companion returned HTTP 404.", message: /guide could not be found/ },
  { name: "gone guide", error: "AoE Companion returned HTTP 410.", message: /guide could not be found/ },
  { name: "unreachable service", error: "Could not reach AoE Companion.", message: /Check your connection and try again/ },
  { name: "timeout", error: "AoE Companion did not respond in time.", message: /Check your connection and try again/ },
  { name: "unreadable guide body", error: "Could not read the AoE Companion guide.", message: /Could not read.*try again/ },
  { name: "unrecognized guide HTML", html: "<h1>Guide unavailable</h1>", message: /does not contain an AoE Companion guide.*try again/ },
  { name: "rejected guide replacement", replaceError: "The imported guide has missing or invalid step details.", message: /missing or invalid step details.*try again/ },
];

for (const failure of failures) {
  test(`preserves the active session after ${failure.name} and accepts a retry`, async ({ page, tauri }) => {
    let attempt = 0;
    const previous = guideSession(undefined, 1);
    const launcher = await tauri(page, {
      get_guide_session: () => previous,
      fetch_aoe_companion_guide: () => {
        attempt++;
        if (attempt !== 1) return communityGuide;
        if (failure.error) throw new Error(failure.error);
        return { ...communityGuide, html: failure.html ?? communityGuide.html };
      },
      replace_guide: ({ build }) => {
        if (attempt === 1 && failure.replaceError) throw new Error(failure.replaceError);
        return guideSession(build as BuildOrder, 0, 2, 2);
      },
      open_overlay: () => undefined,
    });
    await page.goto("/");
    await expect(currentSession(page)).toContainText(previous.build.title);
    await importGuide(page, failure.url ?? communityGuide.sourceUrl);
    await expect(page.getByRole("alert")).toHaveText(failure.message);
    await expect(currentSession(page)).toContainText(previous.build.title);
    await expect(currentSession(page)).toContainText(`Step 2 of ${previous.build.steps.length}`);
    await expect(page.getByRole("button", { name: "Reopen overlay" })).toBeEnabled();
    expect(launcher.callsFor("open_overlay")).toHaveLength(0);
    expect(launcher.callsFor("replace_guide")).toHaveLength(failure.replaceError ? 1 : 0);

    await importGuide(page, communityGuide.sourceUrl);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(currentSession(page)).toContainText(communityGuide.title);
    await expect(currentSession(page)).toContainText("Step 1 of 2");
    await expect.poll(() => launcher.callsFor("open_overlay").length).toBe(1);
  });
}

test("reopens a committed guide after a window-open failure without importing again", async ({ page, tauri }) => {
  let openAttempts = 0;
  const reopened = deferred<void>();
  const launcher = await tauri(page, {
    get_guide_session: () => guideSession(undefined, 1),
    fetch_aoe_companion_guide: () => essentialGuide,
    replace_guide: ({ build }) => guideSession(build as BuildOrder, 0, 2, 2),
    open_overlay: () => {
      if (++openAttempts === 1) throw new Error("Could not create window");
      return reopened.promise;
    },
  });
  await page.goto("/");
  await expect(currentSession(page)).toHaveCount(1);
  await importGuide(page, essentialGuide.sourceUrl);
  await expect(page.getByRole("alert")).toContainText("Select Reopen overlay to try again");
  await expect(currentSession(page)).toContainText(essentialGuide.title);
  await expect(currentSession(page)).toContainText("Step 1 of 3");
  await page.getByRole("button", { name: "Reopen overlay" }).click();
  await expect(currentSession(page).getByRole("button", { name: "Opening overlay…" })).toBeDisabled();
  await expect.poll(() => launcher.callsFor("open_overlay").length).toBe(2);
  reopened.resolve();
  await expect(page.getByRole("button", { name: "Reopen overlay" })).toBeEnabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(launcher.callsFor("fetch_aoe_companion_guide")).toHaveLength(1);
  expect(launcher.callsFor("replace_guide")).toHaveLength(1);
});
