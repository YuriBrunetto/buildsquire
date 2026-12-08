import { invoke } from "@tauri-apps/api/core";
import type { BuildOrder } from "./build.types";

export interface SavedBuild {
  key: string;
  title: string;
  stepCount: number;
}

export function listSavedBuilds() {
  return invoke<SavedBuild[]>("list_saved_builds");
}

export function readSavedBuild(key: string) {
  return invoke<BuildOrder>("read_saved_build", { key });
}

export function saveBuild(build: BuildOrder) {
  return invoke<SavedBuild[]>("save_build", { build });
}
