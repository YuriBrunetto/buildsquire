import type { Age, BuildAction, BuildOrder, BuildStep, VillagerRange } from "../domain/build.types";

function readText(element: Element | null): string {
  return element?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

function readLines(element: Element, selector: string): string[] {
  return Array.from(element.querySelectorAll(selector), readText).filter(Boolean);
}

function parseVillagers(label: string): VillagerRange {
  const match = /^(\d+)\s*(?:(?:[-–—]\s*(\d+))|(\+))?$/.exec(label);
  if (!match) throw new Error("The guide contains an unrecognized villager count.");

  const from = Number(match[1]);
  const to = match[2] ? Number(match[2]) : from;
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || to < from) {
    throw new Error("The guide contains an invalid villager range.");
  }

  return match[3] ? { from } : { from, to };
}

function parseAge(label: string): Age | undefined {
  switch (label.toLowerCase()) {
    case "dark age": return "dark";
    case "feudal age": return "feudal";
    case "castle age": return "castle";
    case "imperial age": return "imperial";
  }
}

function parseAction(card: Element, id: string): BuildAction {
  const name = readText(card.querySelector(".build-action-card__name"));
  const detail = readText(card.querySelector(".build-action-card__description"));
  if (!name && !detail) throw new Error("The guide contains an action without text.");

  const summary = name && detail && name !== detail ? `${name}: ${detail}` : name || detail;
  const prerequisites = readLines(card, ".build-action-card__from li p");
  const followUps = readLines(card, ".build-action-card__later li p").map((description) => ({ description }));
  return {
    id,
    description: [...prerequisites, summary].join(" "),
    ...(followUps.length > 0 && { followUps }),
  };
}

export function parseAoeCompanionGuide(html: string, sourceUrl: string): BuildOrder {
  // Template content stays inert. Only the extracted text leaves the fragment.
  const template = document.createElement("template");
  template.innerHTML = html;
  const page = template.content;
  page.querySelectorAll("script, style").forEach((element) => element.remove());

  const title = readText(page.querySelector("h1"));
  const guides = page.querySelectorAll(".build-order");
  if (!title || guides.length !== 1) throw new Error("The page does not contain an AoE Companion guide.");

  let age: Age | undefined;
  const steps: BuildStep[] = [];
  const groups = guides[0].querySelectorAll(".build-order__step, .build-marker__heading");
  for (const group of Array.from(groups)) {
    if (group.matches(".build-marker__heading")) {
      age = parseAge(readText(group)) ?? age;
      continue;
    }
    if (group.closest(".build-order-columns__note")) continue;

    const id = `step-${steps.length + 1}`;
    const villagers = parseVillagers(readText(group.querySelector(".build-order__pop-counter")));
    const cards = group.querySelectorAll(".build-order__actions-container .build-action-card");
    if (!cards.length) throw new Error("The guide contains a step without actions.");

    steps.push({
      id,
      villagers,
      ...(age && { age }),
      actions: Array.from(cards, (card, index) => parseAction(card, `${id}-action-${index + 1}`)),
    });
  }
  if (!steps.length) throw new Error("The guide does not contain any build steps.");

  const author = readText(page.querySelector(".community-build-meta__author strong"));
  return {
    id: new URL(sourceUrl).pathname.replace(/^\/|\/$/g, ""),
    title,
    game: "aoe2",
    sourceUrl,
    ...(author && { author }),
    steps,
  };
}
