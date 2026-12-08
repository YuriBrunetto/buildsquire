import type { BuildOrder } from "../domain/build.types";

export const mockBuild: BuildOrder = {
  id: "scout-rush",
  title: "Scout Rush",
  game: "aoe2",
  author: "AoE Companion",
  sourceUrl: "https://aoecompanion.com/build-guides/scout-rush",
  description:
    "Open with Feudal Age scouts to put early pressure on the enemy economy. " +
    "At the Feudal transition, aim for 4 on sheep, 4 on berries, 2 on farms, and 10 on wood.",

  steps: [
    {
      id: "dark-3",
      villagers: { from: 3, to: 3 },
      age: "dark",
      actions: [
        {
          id: "queue-villagers",
          description: "Queue as many villagers at the Town Center as you can afford.",
          icon: "villager",
          hotkeys: ["H", "Q", "Q", "Q", "Q"],
        },
        {
          id: "build-starting-houses",
          description: "Start two houses. Assign two villagers to one and the third villager to the other.",
          icon: "house",
          hotkeys: ["Q", "Q"],
          followUps: [
            {
              description: "Move the builders to sheep once their houses are done.",
            },
          ],
        },
      ],
    },
    {
      id: "dark-4-6",
      villagers: { from: 4, to: 6 },
      age: "dark",
      actions: [
        {
          id: "gather-sheep",
          description: "Put the next three villagers on sheep.",
          icon: "sheep",
        },
      ],
    },
    {
      id: "dark-7",
      villagers: { from: 7, to: 7 },
      age: "dark",
      actions: [
        {
          id: "build-first-lumber-camp",
          description: "Use villager 7 to build the first Lumber Camp.",
          icon: "lumber-camp",
          hotkeys: ["Q", "R"],
          followUps: [
            {
              description: "Have the builder start chopping wood.",
            },
          ],
        },
      ],
    },
    {
      id: "dark-8-9",
      villagers: { from: 8, to: 9 },
      age: "dark",
      actions: [
        {
          id: "gather-wood-8-9",
          description: "Add the next two villagers to wood.",
          icon: "wood",
        },
      ],
    },
    {
      id: "dark-10",
      villagers: { from: 10, to: 10 },
      age: "dark",
      actions: [
        {
          id: "lure-first-boar",
          description: "Have villager 10 lure the closest boar back to the Town Center.",
          icon: "boar",
        },
      ],
    },
    {
      id: "dark-11",
      villagers: { from: 11, to: 11 },
      age: "dark",
      actions: [
        {
          id: "gather-sheep-or-boar-11",
          description: "Put villager 11 on sheep or boar.",
          icon: "sheep",
        },
      ],
    },
    {
      id: "dark-12",
      villagers: { from: 12, to: 12 },
      age: "dark",
      actions: [
        {
          id: "build-berry-houses",
          description: "Use villager 12 to put up two houses near the berry bushes.",
          icon: "house",
          hotkeys: ["Q", "Q"],
          followUps: [
            {
              description: "Have the builder start gathering berries.",
            },
          ],
        },
      ],
    },
    {
      id: "dark-13",
      villagers: { from: 13, to: 13 },
      age: "dark",
      actions: [
        {
          id: "build-berry-mill",
          description: "Use villager 13 to place a Mill beside the berry bushes.",
          icon: "mill",
          hotkeys: ["Q", "W"],
          followUps: [
            {
              description: "Have the builder join the berry gatherer.",
            },
          ],
        },
      ],
    },
    {
      id: "dark-14",
      villagers: { from: 14, to: 14 },
      age: "dark",
      actions: [
        {
          id: "gather-berries-14",
          description: "Put villager 14 on berries.",
          icon: "berries",
        },
        {
          id: "lure-second-boar",
          description: "Pull one villager off the first boar to lure the second.",
          icon: "boar",
        },
      ],
    },
    {
      id: "dark-15",
      villagers: { from: 15, to: 15 },
      age: "dark",
      actions: [
        {
          id: "gather-berries-15",
          description: "Add villager 15 to berries.",
          icon: "berries",
        },
      ],
    },
    {
      id: "dark-16-17",
      villagers: { from: 16, to: 17 },
      age: "dark",
      actions: [
        {
          id: "gather-sheep-or-boar-16-17",
          description: "Put villagers 16 and 17 on sheep or boar.",
          icon: "sheep",
        },
      ],
    },
    {
      id: "dark-18",
      villagers: { from: 18, to: 18 },
      age: "dark",
      actions: [
        {
          id: "build-second-lumber-camp",
          description: "Have villager 18 put up a second Lumber Camp.",
          icon: "lumber-camp",
          hotkeys: ["Q", "R"],
          followUps: [
            {
              description: "Have the builder start chopping wood.",
            },
          ],
        },
      ],
    },
    {
      id: "dark-19",
      villagers: { from: 19, to: 19 },
      age: "dark",
      actions: [
        {
          id: "gather-wood-19",
          description: "Add villager 19 to wood.",
          icon: "wood",
        },
      ],
    },
    {
      id: "dark-20",
      villagers: { from: 20, to: 20 },
      age: "dark",
      actions: [
        {
          id: "gather-wood-20",
          description: "Add villager 20 to wood.",
          icon: "wood",
        },
        {
          id: "research-loom",
          description: "Queue Loom at the Town Center.",
          icon: "loom",
          hotkeys: ["H", "A"],
        },
        {
          id: "advance-to-feudal",
          description: "Click up to Feudal Age at the Town Center.",
          icon: "feudal-age",
          hotkeys: ["H", "Z"],
        },
        {
          id: "build-barracks",
          description: "Put up a Barracks on the way to Feudal Age.",
          icon: "barracks",
          hotkeys: ["W", "Q"],
        },
        {
          id: "move-four-to-wood",
          description: "Shift four sheep gatherers to wood.",
          icon: "wood",
        },
      ],
    },
    {
      id: "feudal-20",
      villagers: { from: 20, to: 20 },
      age: "feudal",
      actions: [
        {
          id: "build-stable",
          description: "Put up a Stable as soon as you reach Feudal Age.",
          icon: "stable",
          hotkeys: ["W", "E"],
          followUps: [
            {
              description: "Train two or three scouts, then raid the opponent's base.",
            },
          ],
        },
        {
          id: "move-shepherds-to-farms",
          description: "As sheep run out, move their gatherers to farms around the Town Center or Mill.",
          icon: "farm",
          hotkeys: ["Q", "A"],
        },
        {
          id: "research-double-bit-axe",
          description: "Get Double-Bit Axe at a Lumber Camp.",
          icon: "double-bit-axe",
          hotkeys: ["CTRL + Z", "Q"],
        },
        {
          id: "research-horse-collar",
          description: "Get Horse Collar at the Mill.",
          icon: "horse-collar",
          hotkeys: ["CTRL + I", "Q"],
        },
      ],
    },
    {
      id: "feudal-21-28",
      villagers: { from: 21, to: 28 },
      age: "feudal",
      actions: [
        {
          id: "add-farms-21-28",
          description: "Have villagers 21 through 28 build farms by the Town Center or a Mill.",
          icon: "farm",
          hotkeys: ["Q", "A"],
        },
      ],
    },
  ],
};
