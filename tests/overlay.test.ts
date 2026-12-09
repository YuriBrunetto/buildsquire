import { expect, type Page } from "@playwright/test";
import type { BuildOrder } from "../src/domain/build.types";
import type { GuideSession } from "../src/domain/guide-session";
import { mockBuild } from "../src/mocks/build.mock";
import { essentialGuide } from "./fixtures/aoe-companion";
import { guideSession } from "./fixtures/guide-session";
import { deferred, test } from "./fixtures/tauri";

const actions = (page: Page) => page.getByRole("region", { name: "Step actions" });
const navigation = (page: Page) => page.getByRole("navigation", { name: "Build steps" });
const backButton = (page: Page) => navigation(page).getByRole("button", { name: "Back" });
const nextButton = (page: Page) => navigation(page).getByRole("button", { name: "Next" });
const sessionCard = (page: Page) => page.getByRole("region", { name: "Current session" });

const practice: BuildOrder = {
  ...mockBuild,
  id: "practice",
  title: "Overlay practice",
  steps: [
    {
      id: "prepare",
      villagers: { from: 3, to: 3 },
      actions: [{ id: "food", description: "Gather food." }],
    },
    {
      id: "build",
      villagers: { from: 4, to: 6 },
      age: "dark",
      actions: [
        { id: "build", description: "Build a camp.", followUps: [{ description: "Send one villager." }, { description: "Start gathering." }] },
        { id: "scout", description: "Scout the area." },
      ],
    },
    {
      id: "train",
      villagers: { from: 30 },
      age: "feudal",
      actions: [{ id: "train", description: "Train scouts." }],
    },
  ],
};

test("keeps both windows dark when the system appearance changes", async ({ page, context, tauri }) => {
  const overlay = await context.newPage();
  await tauri(page, { get_guide_session: () => null, list_saved_builds: () => [] });
  await tauri(overlay, { get_guide_session: () => guideSession(practice) });
  await Promise.all([page.emulateMedia({ colorScheme: "light" }), overlay.emulateMedia({ colorScheme: "light" })]);
  await page.goto("/");
  await overlay.goto("/overlay");
  await expect(navigation(overlay)).toContainText("Step 1 of 3");

  async function expectDarkWindows() {
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(page.locator("html")).toHaveCSS("background-color", "rgb(25, 25, 25)");
    await expect(page.getByRole("button", { name: "Import and open overlay" })).toHaveCSS("background-color", "rgb(222, 222, 222)");
    await expect(overlay.locator("html")).toHaveCSS("color-scheme", "dark");
    await expect(overlay.getByRole("main")).toHaveCSS("background-color", "rgb(36, 36, 36)");
    await expect(actions(overlay)).toHaveCSS("color", "rgb(244, 244, 244)");
    await expect(nextButton(overlay)).toHaveCSS("background-color", "rgb(222, 222, 222)");
  }

  await expectDarkWindows();
  await Promise.all([page.emulateMedia({ colorScheme: "dark" }), overlay.emulateMedia({ colorScheme: "dark" })]);
  await expectDarkWindows();
});

test("shows loading and empty states without offering navigation", async ({ page, tauri }) => {
  const read = deferred<null>();
  await tauri(page, { get_guide_session: () => read.promise });
  await page.goto("/overlay");
  await expect(page.getByRole("status")).toHaveText("Loading guide…");
  await expect(navigation(page)).toHaveCount(0);
  read.resolve(null);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("BuildSquire");
  await expect(page.getByRole("status")).toHaveText("Import a guide from the BuildSquire launcher.");
  await expect(navigation(page)).toHaveCount(0);
});

test("offers a launcher retry when reading the session fails", async ({ page, tauri }) => {
  await tauri(page, { get_guide_session: () => { throw new Error("Session unavailable"); } });
  await page.goto("/overlay");
  await expect(page.getByRole("alert")).toContainText("Reopen the overlay from the launcher to retry.");
  await expect(navigation(page)).toHaveCount(0);
});

test("renders ordered steps and transfers keyboard focus at each boundary", async ({ page, tauri }) => {
  let index = 0;
  let revision = 1;
  const overlay = await tauri(page, {
    get_guide_session: () => guideSession(practice),
    move_guide_step: ({ direction }) => {
      index += direction === "next" ? 1 : -1;
      return guideSession(practice, index, 1, ++revision);
    },
  });
  await page.goto("/overlay");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(practice.title);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("3 villagers");
  await expect(navigation(page)).toContainText("Step 1 of 3");
  await expect(backButton(page)).toBeDisabled();
  await expect(backButton(page)).toHaveAttribute("tabindex", "-1");
  await backButton(page).dispatchEvent("click");
  await nextButton(page).focus();
  await page.keyboard.press("Enter");

  await expect(navigation(page)).toContainText("Step 2 of 3");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(/4–6 villagers · dark Age/i);
  await expect(actions(page).getByRole("listitem")).toHaveText([
    /Build a camp\.\s*Follow up: Send one villager\.\s*Follow up: Start gathering\./,
    "Scout the area.",
  ]);
  await expect(nextButton(page)).toBeFocused();
  await expect(nextButton(page)).toBeEnabled();
  await page.keyboard.press("Enter");

  await expect(navigation(page)).toContainText("Step 3 of 3");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(/30\+ villagers · feudal Age/i);
  await expect(actions(page)).toHaveText("Train scouts.");
  await expect(nextButton(page)).toBeDisabled();
  await expect(nextButton(page)).toHaveAttribute("tabindex", "-1");
  await expect(backButton(page)).toBeFocused();
  await nextButton(page).dispatchEvent("click");
  await page.keyboard.press("Enter");
  await expect(navigation(page)).toContainText("Step 2 of 3");
  await expect(backButton(page)).toBeEnabled();
  await page.keyboard.press("Enter");

  await expect(navigation(page)).toContainText("Step 1 of 3");
  await expect(actions(page)).toHaveText("Gather food.");
  await expect(nextButton(page)).toBeFocused();
  expect(overlay.callsFor("move_guide_step").map(({ payload }) => payload)).toEqual([
    { generation: 1, direction: "next" }, { generation: 1, direction: "next" },
    { generation: 1, direction: "back" }, { generation: 1, direction: "back" },
  ]);
});

test("keeps both navigation controls inert for a one-step guide", async ({ page, tauri }) => {
  const oneStep = { ...practice, steps: practice.steps.slice(0, 1) };
  const overlay = await tauri(page, { get_guide_session: () => guideSession(oneStep) });
  await page.goto("/overlay");
  await expect(navigation(page)).toContainText("Step 1 of 1");
  await expect(backButton(page)).toBeDisabled();
  await expect(nextButton(page)).toBeDisabled();
  await backButton(page).dispatchEvent("click");
  await nextButton(page).dispatchEvent("click");
  expect(overlay.callsFor("move_guide_step")).toHaveLength(0);
});

test("keeps focus on a failed move and ignores repeated keyboard input during retry", async ({ page, tauri }) => {
  const retry = deferred<GuideSession>();
  let moves = 0;
  const overlay = await tauri(page, {
    get_guide_session: () => guideSession(practice),
    move_guide_step: () => {
      if (++moves === 1) throw new Error("Move failed");
      return retry.promise;
    },
  });
  await page.goto("/overlay");
  await nextButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveText("Could not change steps. Try again.");
  await expect(navigation(page)).toContainText("Step 1 of 3");
  await expect(nextButton(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(nextButton(page)).toBeDisabled();
  await expect(nextButton(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect.poll(() => overlay.callsFor("move_guide_step").length).toBe(2);
  retry.resolve(guideSession(practice, 1, 1, 2));
  await expect(navigation(page)).toContainText("Step 2 of 3");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(nextButton(page)).toBeFocused();
  expect(overlay.callsFor("move_guide_step")).toHaveLength(2);
});

test("keeps navigation visible at overlay size and resets the scroll position after a step change", async ({ page, tauri }) => {
  await page.setViewportSize({ width: 300, height: 320 });
  const longStep = {
    ...practice.steps[0],
    actions: Array.from({ length: 12 }, (_, index) => ({
      id: `action-${index}`,
      description: `Task ${index + 1}. Send villagers to the next resource and prepare another group.`,
      followUps: [{ description: "Resume production when the task is complete." }],
    })),
  };
  const longGuide = { ...practice, steps: [longStep, practice.steps[2]] };
  let revision = 1;
  await tauri(page, {
    get_guide_session: () => guideSession(longGuide),
    move_guide_step: ({ direction }) => guideSession(longGuide, direction === "next" ? 1 : 0, 1, ++revision),
  });
  await page.goto("/overlay");
  for (const height of [320, 260]) {
    await page.setViewportSize({ width: 300, height });
    await expect(page.getByText("Scroll for more")).toBeVisible();
    await expect(page.getByText("Task 1. Send villagers to the next resource and prepare another group.")).toHaveCSS("font-size", "16px");
    expect(await actions(page).evaluate((viewport) => viewport.scrollWidth > viewport.clientWidth)).toBe(false);
    await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
  }
  await actions(page).evaluate((viewport) => { viewport.scrollTop = viewport.scrollHeight; });
  await expect(page.getByText("Scroll for more")).toHaveCount(0);
  await expect(nextButton(page)).toBeInViewport({ ratio: 1 });
  await nextButton(page).click();
  await expect(navigation(page)).toContainText("Step 2 of 2");
  await expect(backButton(page)).toBeInViewport({ ratio: 1 });
  await backButton(page).click();
  await expect(navigation(page)).toContainText("Step 1 of 2");
  await expect(page.getByText("Scroll for more")).toBeVisible();
  expect(await actions(page).evaluate((viewport) => viewport.scrollTop)).toBe(0);
});

test("only primary header drags and the close button call the overlay window commands", async ({ page, tauri }) => {
  const overlay = await tauri(page, {
    get_guide_session: () => guideSession(practice),
    "plugin:window|start_dragging": () => undefined,
    "plugin:window|close": () => undefined,
  });
  await page.goto("/overlay");
  const title = page.getByRole("heading", { name: practice.title });
  await title.dispatchEvent("mousedown", { button: 2 });
  await title.dispatchEvent("mousedown", { button: 0 });
  await page.getByRole("button", { name: "Close overlay" }).click();
  await expect.poll(() => overlay.calls.filter(({ command }) => command.startsWith("plugin:window|"))
    .map(({ command, payload }) => ({ command, payload }))).toEqual([
    { command: "plugin:window|start_dragging", payload: { label: "overlay" } },
    { command: "plugin:window|close", payload: { label: "overlay" } },
  ]);
});

test("keeps a replacement when an older overlay mount reply completes", async ({ page, tauri }) => {
  const read = deferred<GuideSession>();
  const overlay = await tauri(page, { get_guide_session: () => read.promise });
  await page.goto("/overlay");
  await expect.poll(() => overlay.callsFor("get_guide_session").length).toBe(1);
  await overlay.emit("guide-replaced", guideSession(practice, 0, 2, 3));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(practice.title);
  read.resolve(guideSession(mockBuild, 1, 1, 2));
  await expect.poll(() => overlay.callsFor("get_guide_session")[0]?.settled).toBe(true);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(practice.title);
  await expect(navigation(page)).toContainText("Step 1 of 3");
  await expect(actions(page)).toHaveText("Gather food.");
  await expect(backButton(page)).toBeDisabled();
  await expect(nextButton(page)).toBeEnabled();
});

test("keeps newer progress when an older launcher mount reply completes", async ({ page, tauri }) => {
  const read = deferred<GuideSession>();
  const launcher = await tauri(page, { get_guide_session: () => read.promise, list_saved_builds: () => [] });
  await page.goto("/");
  await expect.poll(() => launcher.callsFor("get_guide_session").length).toBe(1);
  await launcher.emit("guide-progress", guideSession(practice, 1, 2, 4));
  await expect(sessionCard(page)).toContainText("Step 2 of 3");
  read.resolve(guideSession(mockBuild, 0, 1, 2));
  await expect.poll(() => launcher.callsFor("get_guide_session")[0]?.settled).toBe(true);
  await expect(sessionCard(page)).toContainText(practice.title);
  await expect(sessionCard(page)).toContainText("Step 2 of 3");
});

test("syncs both windows and ignores an older move after live guide replacement", async ({ page, context, tauri }) => {
  const overlayPage = await context.newPage();
  const lateMove = deferred<GuideSession>();
  const previous = guideSession(practice);
  let moves = 0;
  const overlay = await tauri(overlayPage, {
    get_guide_session: () => previous,
    move_guide_step: async ({ direction }) => {
      if (++moves === 4) return lateMove.promise;
      const progress = guideSession(practice, direction === "next" ? 1 : 0, 1, moves + 1);
      await launcher.emit("guide-progress", progress);
      return progress;
    },
  });
  const launcher = await tauri(page, {
    get_guide_session: () => previous,
    list_saved_builds: () => [],
    fetch_aoe_companion_guide: () => essentialGuide,
    replace_guide: async ({ build }) => {
      const replacement = guideSession(build as BuildOrder, 0, 2, 6);
      await overlay.emit("guide-replaced", replacement);
      return replacement;
    },
    save_build: () => [],
    open_overlay: () => undefined,
  });
  await Promise.all([page.goto("/"), overlayPage.goto("/overlay")]);
  await expect(sessionCard(page)).toContainText("Step 1 of 3");
  await nextButton(overlayPage).click();
  await expect(sessionCard(page)).toContainText("Step 2 of 3");
  await backButton(overlayPage).click();
  await expect(sessionCard(page)).toContainText("Step 1 of 3");
  await nextButton(overlayPage).click();
  await expect(navigation(overlayPage)).toContainText("Step 2 of 3");
  await nextButton(overlayPage).click();
  await expect.poll(() => overlay.callsFor("move_guide_step").length).toBe(4);

  await page.getByRole("textbox", { name: "AoE Companion guide URL" }).fill(essentialGuide.sourceUrl);
  await page.getByRole("button", { name: "Import and open overlay" }).click();
  await expect(sessionCard(page)).toContainText(essentialGuide.title);
  await expect(sessionCard(page)).toContainText("Step 1 of 3");
  await expect(overlayPage.getByRole("heading", { level: 1 })).toHaveText(essentialGuide.title);

  lateMove.resolve(guideSession(practice, 2, 1, 5));
  await expect.poll(() => overlay.callsFor("move_guide_step")[3]?.settled).toBe(true);
  await expect(overlayPage.getByRole("heading", { level: 1 })).toHaveText(essentialGuide.title);
  await expect(navigation(overlayPage)).toContainText("Step 1 of 3");
  await expect(actions(overlayPage)).toHaveText("Queue up");
  await expect(backButton(overlayPage)).toBeDisabled();
  await expect(nextButton(overlayPage)).toBeEnabled();
  expect(overlay.callsFor("move_guide_step")[3]?.payload).toEqual({ generation: 1, direction: "next" });
});
