import { invoke } from "@tauri-apps/api/core";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import type { BuildOrder } from "./build.types";

export type StepDirection = "back" | "next";

export interface GuideSession {
  build: BuildOrder;
  stepIndex: number;
  generation: number;
  revision: number;
}

export function getGuideSession() {
  return invoke<GuideSession | null>("get_guide_session");
}

export function replaceGuide(build: BuildOrder) {
  return invoke<GuideSession>("replace_guide", { build });
}

export function openOverlay() {
  return invoke<void>("open_overlay");
}

export function moveGuideStep(generation: number, direction: StepDirection) {
  return invoke<GuideSession | null>("move_guide_step", { generation, direction });
}

export function listenForGuideReplacement(onReplace: (session: GuideSession) => void) {
  return getCurrentWebviewWindow().listen<GuideSession>("guide-replaced", (event) => onReplace(event.payload));
}

export function listenForGuideProgress(onProgress: (session: GuideSession) => void) {
  return getCurrentWebviewWindow().listen<GuideSession>("guide-progress", (event) => onProgress(event.payload));
}
