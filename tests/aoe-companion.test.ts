import { parseAoeCompanionGuide } from "../src/importers/aoe-companion";

function action(name: string, extra = ""): string {
  return `<div class="build-action-card"><h5 class="build-action-card__name">${name}</h5>${extra}</div>`;
}

function step(count: string, ...actions: string[]): string {
  return `<div class="build-order-columns"><div class="build-order__step">
    <div class="build-order__pop-counter">${count}</div>
    <div class="build-order__actions-container">${actions.join("")}</div>
  </div></div>`;
}

function marker(age: string): string {
  return `<div class="build-marker"><h4 class="build-marker__heading">${age}</h4></div>`;
}

function guide(title: string, ...rows: string[]): string {
  return `<main><h1>${title}</h1><div class="build-order">${rows.join("")}</div></main>`;
}

function equal(actual: unknown, expected: unknown): void {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(`Expected ${JSON.stringify(expected)}, received ${JSON.stringify(actual)}`);
  }
}

const communityUrl = "https://aoecompanion.com/b/original-test";
const essentialUrl = "https://aoecompanion.com/build-guides/original-test";
const result = document.querySelector("#result")!;

try {
  const community = parseAoeCompanionGuide(
    guide(
      "Practice &amp; timing",
      '<div class="build-order-columns__note"><div class="build-order__step">A note for the reader</div></div>',
      step("3", action("Send scouts")),
      step("4-6", action("Collect wood")),
    ) + '<p class="community-build-meta__author">Build Guide by <strong>Test Author</strong></p>',
    communityUrl,
  );
  equal(community.id, "b/original-test");
  equal(community.title, "Practice & timing");
  equal(community.author, "Test Author");
  equal(community.sourceUrl, communityUrl);
  equal(community.steps.map((entry) => entry.villagers), [{ from: 3, to: 3 }, { from: 4, to: 6 }]);
  equal("age" in community.steps[0], false);
  equal("followUps" in community.steps[0].actions[0], false);

  const essential = parseAoeCompanionGuide(
    guide(
      "Town Center practice",
      marker("Dark Age"),
      step("25", action("Queue up")),
      marker("Feudal Age"),
      step(
        "25",
        action("Construct a   camp", `
          <ul class="build-action-card__from"><li><p>Move two villagers.</p></li></ul>
          <p class="build-action-card__description">Use <strong>open ground</strong>.</p>
          <ul class="build-action-card__later">
            <li><i>arrow_forward</i><p>Use &lt;hotkey&gt;.</p></li>
            <li><p>Start collecting.</p></li>
          </ul>`),
        action("Start a second task"),
      ),
      marker("Extra notes"),
      step("30+", action("Continue production")),
    ) + '<script>document.body.dataset.importExecuted = "yes"</script>',
    essentialUrl,
  );
  equal(essential.id, "build-guides/original-test");
  equal("author" in essential, false);
  equal(essential.steps.map(({ id, villagers, age }) => ({ id, villagers, age })), [
    { id: "step-1", villagers: { from: 25, to: 25 }, age: "dark" },
    { id: "step-2", villagers: { from: 25, to: 25 }, age: "feudal" },
    { id: "step-3", villagers: { from: 30 }, age: "feudal" },
  ]);
  equal(essential.steps[1].actions, [
    {
      id: "step-2-action-1",
      description: "Move two villagers. Construct a camp: Use open ground.",
      followUps: [{ description: "Use <hotkey>." }, { description: "Start collecting." }],
    },
    { id: "step-2-action-2", description: "Start a second task" },
  ]);
  equal(document.body.dataset.importExecuted, undefined);

  for (const html of [
    "<h1>Missing guide</h1>",
    guide("Empty guide", marker("Dark Age")),
    guide("Broken count", step("some", action("Try something"))),
    guide("Backwards range", step("10–2", action("Try something"))),
    guide("Missing actions", step("3")),
    guide("Missing action text", step("3", action(" "))),
  ]) {
    let rejected = false;
    try {
      parseAoeCompanionGuide(html, essentialUrl);
    } catch {
      rejected = true;
    }
    equal(rejected, true);
  }

  result.textContent = "PASS: AoE Companion parser fixtures";
} catch (error) {
  result.textContent = `FAIL: ${error instanceof Error ? error.message : error}`;
}
