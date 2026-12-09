import { expect, type Page } from "@playwright/test";
import type { BuildOrder } from "../src/domain/build.types";
import type { GuideSession } from "../src/domain/guide-session";
import { communityGuide, essentialGuide } from "./fixtures/aoe-companion";
import { guideSession } from "./fixtures/guide-session";
import { deferred, test } from "./fixtures/tauri";

const currentSession = (page: Page) => page.getByRole("region", { name: "Current session" });
const savedBuilds = (page: Page) => page.getByRole("region", { name: "Saved builds" });
const urlField = (page: Page) => page.getByRole("textbox", { name: "AoE Companion guide URL" });
const importButton = (page: Page) => page.getByRole("button", { name: "Import and open overlay" });
const importToggle = (page: Page) => page.getByRole("button", { name: "Import build", exact: true });
const savedRow = (page: Page, title: string) => savedBuilds(page).getByRole("listitem")
  .filter({ has: page.getByText(title, { exact: true }) });
const openSavedBuild = (page: Page, title: string) => savedRow(page, title).getByRole("button");

function summarize(build: BuildOrder) {
  return { key: new URL(build.sourceUrl!).pathname.replace(/\/$/, ""), title: build.title, stepCount: build.steps.length };
}

const saveSingleBuild = ({ build }: Record<string, unknown>) => [summarize(build as BuildOrder)];

async function importGuide(page: Page, url: string) {
  if (await importToggle(page).isVisible()) await importToggle(page).click();
  await urlField(page).fill(url);
  await importButton(page).click();
}

async function expectSavedOrder(page: Page, titles: string[]) {
  const rows = savedBuilds(page).getByRole("listitem");
  await expect(rows).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) {
    await expect(rows.nth(index).getByText(title, { exact: true })).toBeVisible();
  }
}

test("starts empty and focuses blank input without attempting an import", async ({ page, tauri }) => {
  const launcher = await tauri(page, { get_guide_session: () => null, list_saved_builds: () => [] });
  await page.goto("/");
  await expect(page).toHaveTitle("BuildSquire");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BuildSquire");
  await expect.poll(() => launcher.callsFor("get_guide_session").some((call) => call.settled)).toBe(true);
  await expect(currentSession(page)).toHaveCount(0);
  await expect(savedBuilds(page)).toContainText("Imported builds appear here and are available offline.");
  await expect(urlField(page)).toBeVisible();
  await expect(importToggle(page)).toHaveCount(0);
  await urlField(page).fill("   ");
  await importButton(page).click();
  await expect(page.getByRole("alert")).toHaveText("Paste a public AoE Companion guide URL.");
  await expect(urlField(page)).toBeFocused();
  expect(launcher.calls.map((call) => call.command).filter((command) => command !== "list_saved_builds")).toEqual(["get_guide_session"]);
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
      list_saved_builds: () => [],
      fetch_aoe_companion_guide: () => fixture,
      replace_guide: ({ build }) => (session = guideSession(build as BuildOrder)),
      save_build: saveSingleBuild,
      open_overlay: async () => { await overlay.goto("/overlay"); },
    });
    await tauri(overlay, { get_guide_session: () => session });
    await page.goto("/");
    await importGuide(page, fixture.sourceUrl);

    await expect(currentSession(page)).toContainText(fixture.title);
    await expect(currentSession(page)).toContainText(`Step 1 of ${steps}`);
    await expect(openSavedBuild(page, fixture.title)).toBeVisible();
    await expect(overlay.getByRole("heading", { level: 1 })).toHaveText(fixture.title);
    await expect(overlay.getByRole("navigation")).toContainText(`Step 1 of ${steps}`);
    await expect(overlay.getByRole("region", { name: "Step actions" })).toHaveText(firstAction);
    await expect(urlField(page)).toHaveValue("");
    expect(launcher.callsFor("fetch_aoe_companion_guide").map(({ payload }) => payload)).toEqual([{ url: fixture.sourceUrl }]);
    expect(launcher.callsFor("replace_guide")).toHaveLength(1);
    expect(launcher.callsFor("save_build").map(({ payload }) => payload)).toEqual(
      launcher.callsFor("replace_guide").map(({ payload }) => payload),
    );
    expect(launcher.callsFor("open_overlay")).toHaveLength(1);
  });
}

test("serializes repeated submissions while importing and opening", async ({ page, tauri }) => {
  const fetch = deferred<typeof communityGuide>();
  const open = deferred<void>();
  const launcher = await tauri(page, {
    get_guide_session: () => null,
    list_saved_builds: () => [],
    fetch_aoe_companion_guide: () => fetch.promise,
    replace_guide: ({ build }) => guideSession(build as BuildOrder),
    save_build: saveSingleBuild,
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
  await expect(page.getByRole("button", { name: "Resume at step 1" })).toBeDisabled();
  await expect.poll(() => launcher.callsFor("open_overlay").length).toBe(1);
  open.resolve();
  await expect(importButton(page)).toBeEnabled();
  expect(launcher.calls.map(({ command }) => command).filter((command) => command !== "list_saved_builds")).toEqual([
    "get_guide_session", "fetch_aoe_companion_guide", "replace_guide", "save_build", "open_overlay",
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
      list_saved_builds: () => [summarize(previous.build)],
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
      save_build: saveSingleBuild,
      open_overlay: () => undefined,
    });
    await page.goto("/");
    await expect(currentSession(page)).toContainText(previous.build.title);
    await expect(importToggle(page)).toBeVisible();
    await importGuide(page, failure.url ?? communityGuide.sourceUrl);
    await expect(page.getByRole("alert")).toHaveText(failure.message);
    await expect(currentSession(page)).toContainText(previous.build.title);
    await expect(currentSession(page)).toContainText(`Step 2 of ${previous.build.steps.length}`);
    await expect(openSavedBuild(page, previous.build.title)).toBeVisible();
    await expect(page.getByRole("button", { name: "Resume at step 2" })).toBeEnabled();
    expect(launcher.callsFor("open_overlay")).toHaveLength(0);
    expect(launcher.callsFor("replace_guide")).toHaveLength(failure.replaceError ? 1 : 0);
    expect(launcher.callsFor("save_build")).toHaveLength(0);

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
    list_saved_builds: () => [],
    fetch_aoe_companion_guide: () => essentialGuide,
    replace_guide: ({ build }) => guideSession(build as BuildOrder, 0, 2, 2),
    save_build: saveSingleBuild,
    open_overlay: () => {
      if (++openAttempts === 1) throw new Error("Could not create window");
      return reopened.promise;
    },
  });
  await page.goto("/");
  await expect(currentSession(page)).toHaveCount(1);
  await importGuide(page, essentialGuide.sourceUrl);
  await expect(page.getByRole("alert")).toContainText("Could not open the overlay");
  await expect(currentSession(page)).toContainText(essentialGuide.title);
  await expect(currentSession(page)).toContainText("Step 1 of 3");
  await expect(openSavedBuild(page, essentialGuide.title)).toBeEnabled();
  await page.getByRole("button", { name: "Resume at step 1" }).click();
  await expect(currentSession(page).getByRole("button", { name: "Opening overlay…" })).toBeDisabled();
  await expect.poll(() => launcher.callsFor("open_overlay").length).toBe(2);
  reopened.resolve();
  await expect(page.getByRole("button", { name: "Resume at step 1" })).toBeEnabled();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(launcher.callsFor("fetch_aoe_companion_guide")).toHaveLength(1);
  expect(launcher.callsFor("replace_guide")).toHaveLength(1);
  expect(launcher.callsFor("save_build")).toHaveLength(1);
});

test("opens saved copies with the keyboard after relaunch and resumes the active step", async ({ page, tauri }) => {
  const builds = new Map<string, BuildOrder>();
  const summaries = () => Array.from(builds.values(), summarize).reverse();
  let session: GuideSession | null = null;
  let generation = 0;
  let revision = 0;
  let online = true;
  const opened: { title: string; step: number }[] = [];
  const launcher = await tauri(page, {
    get_guide_session: () => session,
    list_saved_builds: summaries,
    fetch_aoe_companion_guide: ({ url }) => {
      if (!online) throw new Error("Could not reach AoE Companion.");
      return url === essentialGuide.sourceUrl ? essentialGuide : communityGuide;
    },
    replace_guide: ({ build }) => (session = guideSession(build as BuildOrder, 0, ++generation, ++revision)),
    save_build: ({ build }) => {
      const saved = build as BuildOrder;
      const { key } = summarize(saved);
      builds.delete(key);
      builds.set(key, saved);
      return summaries();
    },
    read_saved_build: ({ key }) => builds.get(String(key)),
    open_overlay: () => {
      if (!session) throw new Error("Expected an active guide");
      opened.push({ title: session.build.title, step: session.stepIndex + 1 });
    },
  });
  await page.goto("/");
  await importGuide(page, communityGuide.sourceUrl);
  await expect(openSavedBuild(page, communityGuide.title)).toBeEnabled();
  await importGuide(page, essentialGuide.sourceUrl);
  await expect(openSavedBuild(page, essentialGuide.title)).toBeEnabled();

  session = null;
  online = false;
  await page.reload();
  await expectSavedOrder(page, [essentialGuide.title, communityGuide.title]);
  await expect(currentSession(page)).toHaveCount(0);
  await expect(urlField(page)).toBeHidden();
  await expect(importToggle(page)).toHaveAttribute("aria-expanded", "false");
  await expect(openSavedBuild(page, essentialGuide.title)).toHaveAccessibleName(`${essentialGuide.title}, Start at step 1`);
  await importToggle(page).click();
  await expect(urlField(page)).toBeFocused();
  expect(await savedBuilds(page).evaluate((library) =>
    Boolean(library.compareDocumentPosition(document.getElementById("launcher-import")!) & Node.DOCUMENT_POSITION_FOLLOWING),
  )).toBe(true);
  await page.getByRole("button", { name: "Hide import form" }).click();
  await expect(urlField(page)).toBeHidden();
  expect(opened).toHaveLength(2);

  await importToggle(page).focus();
  // macOS WebKit's default Tab behavior skips buttons unless Option is held.
  await page.keyboard.press("Alt+Shift+Tab");
  await expect(openSavedBuild(page, communityGuide.title)).toBeFocused();
  await page.keyboard.press("Alt+Shift+Tab");
  await expect(openSavedBuild(page, essentialGuide.title)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(currentSession(page)).toContainText(essentialGuide.title);
  await expect(currentSession(page)).toContainText("Step 1 of 3");
  await expect.poll(() => opened.at(-1)).toEqual({ title: essentialGuide.title, step: 1 });

  session = guideSession(builds.get(summaries()[0].key), 1, generation, ++revision);
  await launcher.emit("guide-progress", session);
  await expect(currentSession(page)).toContainText("Step 2 of 3");
  await currentSession(page).getByRole("button", { name: "Resume at step 2" }).click();
  await expect.poll(() => opened.at(-1)).toEqual({ title: essentialGuide.title, step: 2 });
  expect(launcher.callsFor("read_saved_build")).toHaveLength(1);

  const restart = openSavedBuild(page, essentialGuide.title);
  await expect(restart).toHaveAccessibleName(`${essentialGuide.title}, Restart at step 1`);
  await restart.click();
  await expect(currentSession(page)).toContainText("Step 1 of 3");
  await openSavedBuild(page, communityGuide.title).click();
  await expect(currentSession(page)).toContainText(communityGuide.title);
  await expect(currentSession(page)).toContainText("Step 1 of 2");
  await expect.poll(() => opened.at(-1)).toEqual({ title: communityGuide.title, step: 1 });
  await expectSavedOrder(page, [essentialGuide.title, communityGuide.title]);
  expect(launcher.callsFor("fetch_aoe_companion_guide")).toHaveLength(2);
  expect(launcher.callsFor("save_build")).toHaveLength(2);
});

test("keeps the saved import when an older library request completes", async ({ page, tauri }) => {
  const previous = summarize(guideSession().build);
  const initialLibrary = deferred<Array<typeof previous>>();
  const launcher = await tauri(page, {
    get_guide_session: () => null,
    list_saved_builds: () => initialLibrary.promise,
    fetch_aoe_companion_guide: () => communityGuide,
    replace_guide: ({ build }) => guideSession(build as BuildOrder),
    save_build: ({ build }) => [summarize(build as BuildOrder), previous],
    open_overlay: () => undefined,
  });
  await page.goto("/");
  await expect.poll(() => launcher.callsFor("list_saved_builds").length).toBeGreaterThan(0);
  await importGuide(page, communityGuide.sourceUrl);
  await expect(openSavedBuild(page, communityGuide.title)).toBeEnabled();
  initialLibrary.resolve([previous]);
  await expect.poll(() => launcher.callsFor("list_saved_builds").every(({ settled }) => settled)).toBe(true);
  await expect(openSavedBuild(page, communityGuide.title)).toBeEnabled();
  await expect(openSavedBuild(page, previous.title)).toBeEnabled();
});

test("retries a failed local save without fetching, reopening or resetting progress", async ({ page, tauri }) => {
  const previous = guideSession(undefined, 1);
  let imported: GuideSession | undefined;
  let attempts = 0;
  const launcher = await tauri(page, {
    get_guide_session: () => previous,
    list_saved_builds: () => [summarize(previous.build)],
    fetch_aoe_companion_guide: () => communityGuide,
    replace_guide: ({ build }) => (imported = guideSession(build as BuildOrder, 0, 2, 2)),
    save_build: ({ build }) => {
      if (++attempts === 1) throw new Error("Could not write the saved builds file.");
      return [summarize(build as BuildOrder), summarize(previous.build)];
    },
    open_overlay: () => undefined,
  });
  await page.goto("/");
  await expect(importToggle(page)).toBeVisible();
  await importGuide(page, communityGuide.sourceUrl);
  const retrySave = page.getByRole("button", { name: "Retry save" });
  await expect(retrySave).toBeEnabled();
  await expect(currentSession(page)).toContainText(communityGuide.title);
  await expect(currentSession(page)).toContainText("Step 1 of 2");
  await expect(openSavedBuild(page, previous.build.title)).toBeEnabled();
  await expect(openSavedBuild(page, communityGuide.title)).toHaveCount(0);
  expect(launcher.callsFor("open_overlay")).toHaveLength(1);

  if (!imported) throw new Error("Expected the imported session");
  await launcher.emit("guide-progress", { ...imported, stepIndex: 1, revision: 3 });
  await expect(currentSession(page)).toContainText("Step 2 of 2");
  await retrySave.click();
  await expect(openSavedBuild(page, communityGuide.title)).toBeEnabled();
  await expect(currentSession(page)).toContainText("Step 2 of 2");
  await expect(retrySave).toHaveCount(0);
  const writes = launcher.callsFor("save_build");
  expect(writes).toHaveLength(2);
  expect(writes[1].payload).toEqual(writes[0].payload);
  expect(launcher.callsFor("fetch_aoe_companion_guide")).toHaveLength(1);
  expect(launcher.callsFor("replace_guide")).toHaveLength(1);
  expect(launcher.callsFor("open_overlay")).toHaveLength(1);
});

test("recovers a failed library load and preserves the current step when a saved copy is missing", async ({ page, tauri }) => {
  const current = guideSession(undefined, 1);
  const missing = { key: "/b/missing", title: "Missing saved build", stepCount: 2 };
  let libraryAvailable = false;
  const launcher = await tauri(page, {
    get_guide_session: () => current,
    list_saved_builds: () => {
      if (!libraryAvailable) throw new Error("Could not read the saved builds file.");
      return [missing];
    },
    read_saved_build: () => { throw new Error("This saved build could not be found."); },
  });
  await page.goto("/");
  await expect(savedBuilds(page).getByRole("alert")).toBeVisible();
  await expect(importButton(page)).toBeEnabled();
  libraryAvailable = true;
  await savedBuilds(page).getByRole("button", { name: "Retry loading" }).click();
  await expect(savedBuilds(page).getByRole("alert")).toHaveCount(0);
  await expect(currentSession(page)).toContainText("Step 2 of");

  await openSavedBuild(page, missing.title).click();
  await expect(savedRow(page, missing.title).getByRole("alert")).toContainText("Could not open this saved build.");
  await expect(currentSession(page)).toContainText(current.build.title);
  await expect(currentSession(page)).toContainText("Step 2 of");
  expect(launcher.callsFor("read_saved_build").map(({ payload }) => payload)).toEqual([{ key: missing.key }]);
  expect(launcher.callsFor("fetch_aoe_companion_guide")).toHaveLength(0);
  expect(launcher.callsFor("replace_guide")).toHaveLength(0);
  expect(launcher.callsFor("open_overlay")).toHaveLength(0);
});

test("shows opening and overlay recovery on the selected row without starting over on retry", async ({ page, tauri }) => {
  const guide = guideSession().build;
  const other = summarize({ ...guide, sourceUrl: "https://aoecompanion.com/b/other", title: "Other build" });
  const saved = summarize(guide);
  const additionalBuilds = Array.from({ length: 7 }, (_, index) => ({
    key: `/b/older-${index}`, title: `Older build ${index}`, stepCount: 12,
  }));
  const read = deferred<BuildOrder>();
  let openAttempts = 0;
  const launcher = await tauri(page, {
    get_guide_session: () => null,
    list_saved_builds: () => [other, ...additionalBuilds, saved],
    read_saved_build: () => read.promise,
    replace_guide: ({ build }) => guideSession(build as BuildOrder),
    open_overlay: () => {
      if (++openAttempts === 1) throw new Error("Could not create window");
    },
  });
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("/");
  const selected = openSavedBuild(page, saved.title);
  const neighbor = openSavedBuild(page, other.title);
  await selected.focus();
  await page.keyboard.press("Enter");
  await expect(selected).toHaveAccessibleName(`${saved.title}, Opening…`);
  await expect(selected).toBeFocused();
  await expect(neighbor).toHaveAccessibleName(`${other.title}, Start at step 1`);
  await expect(neighbor).toBeDisabled();

  read.resolve(guide);
  const alert = savedRow(page, saved.title).getByRole("alert");
  await expect(alert).toHaveText("Build loaded. Could not open the overlay.");
  await expect(alert).toBeInViewport({ ratio: 1 });
  await expect(selected).toHaveAccessibleName(`${saved.title}, Retry overlay`);
  await expect(selected).toHaveAccessibleDescription(/Could not open the overlay/);
  await expect(currentSession(page).getByRole("alert")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(alert).toHaveCount(0);
  await expect(selected).toHaveAccessibleName(`${saved.title}, Restart at step 1`);
  await expect(selected).toBeEnabled();
  expect(launcher.callsFor("read_saved_build")).toHaveLength(1);
  expect(launcher.callsFor("replace_guide")).toHaveLength(1);
  expect(launcher.callsFor("open_overlay")).toHaveLength(2);
});
