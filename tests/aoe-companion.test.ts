import { expect, test, type Page } from "@playwright/test";
import { action, communityGuide, essentialGuide, guide, marker, step } from "./fixtures/aoe-companion";

function parseGuide(page: Page, { html, sourceUrl }: { html: string; sourceUrl: string }) {
  return page.evaluate(async ({ html, sourceUrl, parserPath }) => {
    const { parseAoeCompanionGuide } = await import(parserPath) as typeof import("../src/importers/aoe-companion");
    return parseAoeCompanionGuide(html, sourceUrl);
  }, { html, sourceUrl, parserPath: "/src/importers/aoe-companion.ts" });
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tests/aoe-companion.html");
});

test("normalizes a community guide and skips its note row", async ({ page }) => {
  expect(await parseGuide(page, communityGuide)).toStrictEqual({
    id: "b/original-test",
    title: "Practice & timing",
    game: "aoe2",
    sourceUrl: communityGuide.sourceUrl,
    author: "Test Author",
    steps: [
      {
        id: "step-1",
        villagers: { from: 3, to: 3 },
        actions: [{ id: "step-1-action-1", description: "Send scouts" }],
      },
      {
        id: "step-2",
        villagers: { from: 4, to: 6 },
        actions: [{ id: "step-2-action-1", description: "Collect wood" }],
      },
    ],
  });
});

test("normalizes an essential guide with repeated counts across ages and ordered follow-ups", async ({ page }) => {
  expect(await parseGuide(page, essentialGuide)).toStrictEqual({
    id: "build-guides/original-test",
    title: "Town Center practice",
    game: "aoe2",
    sourceUrl: essentialGuide.sourceUrl,
    steps: [
      {
        id: "step-1",
        villagers: { from: 25, to: 25 },
        age: "dark",
        actions: [{ id: "step-1-action-1", description: "Queue up" }],
      },
      {
        id: "step-2",
        villagers: { from: 25, to: 25 },
        age: "feudal",
        actions: [
          {
            id: "step-2-action-1",
            description: "Move two villagers. Construct a camp: Use open ground.",
            followUps: [{ description: "Use <hotkey>." }, { description: "Start collecting." }],
          },
          { id: "step-2-action-2", description: "Start a second task" },
        ],
      },
      {
        id: "step-3",
        villagers: { from: 30 },
        age: "feudal",
        actions: [{ id: "step-3-action-1", description: "Continue production" }],
      },
    ],
  });
});

test("extracts text from imported markup without adding it to the document", async ({ page }) => {
  const html = guide("Imported text", step("3", action(
    'Queue up <strong data-import-probe>now</strong><script>document.body.dataset.importExecuted = "yes"</script>',
    '<p class="build-action-card__description">Continue<style>body { display: none; }</style>.</p>',
  )));

  const build = await parseGuide(page, { html, sourceUrl: communityGuide.sourceUrl });
  expect(build.steps[0].actions[0].description).toBe("Queue up now: Continue.");
  await expect(page.locator("[data-import-probe], [data-import-executed]")).toHaveCount(0);
});

const malformedGuides = [
  ["missing guide container", "<h1>Missing guide</h1>", "does not contain an AoE Companion guide"],
  ["ambiguous guide containers", guide("Ambiguous") + guide("Duplicate"), "does not contain an AoE Companion guide"],
  ["missing title", guide(" ", step("3", action("Try something"))), "does not contain an AoE Companion guide"],
  ["no steps", guide("Empty guide", marker("Dark Age")), "does not contain any build steps"],
  ["unrecognized count", guide("Broken count", step("some", action("Try something"))), "unrecognized villager count"],
  ["descending range", guide("Backwards range", step("10–2", action("Try something"))), "invalid villager range"],
  ["unsafe count", guide("Unsafe count", step("9007199254740992", action("Try something"))), "invalid villager range"],
  ["no actions", guide("Missing actions", step("3")), "contains a step without actions"],
  ["blank action", guide("Missing action text", step("3", action(" "))), "contains an action without text"],
];

for (const [scenario, html, error] of malformedGuides) {
  test(`rejects a guide with ${scenario}`, async ({ page }) => {
    await expect(parseGuide(page, { html, sourceUrl: essentialGuide.sourceUrl })).rejects.toThrow(error);
  });
}
