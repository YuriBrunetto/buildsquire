export type Age = "dark" | "feudal" | "castle" | "imperial";

export interface VillagerRange {
  from: number;
  to: number;
}

export interface FollowUpAction {
  description: string;
  icon?: string;
}

export interface BuildAction {
  id: string;
  description: string;
  icon?: string;
  hotkeys?: string[];
  followUp?: FollowUpAction;
}

export interface BuildStep {
  id: string;
  villagers: VillagerRange;
  age?: Age;
  actions: BuildAction[];
}

export interface BuildOrder {
  id: string;
  title: string;
  game: string;
  civilization?: string;
  description?: string;
  author?: string;
  sourceUrl?: string;
  steps: BuildStep[];
}
