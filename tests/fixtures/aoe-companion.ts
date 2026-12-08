export function action(name: string, extra = ""): string {
  return `<div class="build-action-card"><h5 class="build-action-card__name">${name}</h5>${extra}</div>`;
}

export function step(count: string, ...actions: string[]): string {
  return `<div class="build-order-columns"><div class="build-order__step">
    <div class="build-order__pop-counter">${count}</div>
    <div class="build-order__actions-container">${actions.join("")}</div>
  </div></div>`;
}

export function marker(age: string): string {
  return `<div class="build-marker"><h4 class="build-marker__heading">${age}</h4></div>`;
}

export function guide(title: string, ...rows: string[]): string {
  return `<main><h1>${title}</h1><div class="build-order">${rows.join("")}</div></main>`;
}

export const communityGuide = {
  title: "Practice & timing",
  sourceUrl: "https://aoecompanion.com/b/original-test",
  html: guide(
    "Practice &amp; timing",
    '<div class="build-order-columns__note"><div class="build-order__step">A note for the reader</div></div>',
    step("3", action("Send scouts")),
    step("4-6", action("Collect wood")),
  ) + '<p class="community-build-meta__author">Build Guide by <strong>Test Author</strong></p>',
};

export const essentialGuide = {
  title: "Town Center practice",
  sourceUrl: "https://aoecompanion.com/build-guides/original-test",
  html: guide(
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
  ),
};
