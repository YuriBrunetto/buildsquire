import type { BuildOrder } from "../domain/build.types";

export const mockBuild: BuildOrder = {
  id: "build-001",
  title: "Example Build Order",
  game: "aoe2",

  steps: [
    {
      id: "step-001",
      villagers: { from: 3, to: 3 },
      age: "dark",
      actions: [
        {
          id: "action-001",
          description: "Queue up Villagers",
          icon: "villager",
          hotkeys: ["H", "Q", "Q", "Q", "Q"],
        },
        {
          id: "action-002",
          description: "2 Houses",
          icon: "house",
          hotkeys: ["Q", "Q"],
          followUp: {
            description: "When finished, send them to Sheep",
          },
        },
      ],
    },
    {
      id: "step-002",
      villagers: { from: 4, to: 6 },
      age: "dark",
      actions: [
        {
          id: "action-003",
          description: "Sheep",
          icon: "sheep",
        },
      ],
    },
    {
      id: "step-003",
      villagers: { from: 7, to: 7 },
      age: "dark",
      actions: [
        {
          id: "action-004",
          description: "Lumber Camp",
          icon: "lumber-camp",
          hotkeys: ["Q", "R"],
          followUp: {
            description: "When finished, send them to Wood",
          },
        },
      ],
    },
  ],
};
