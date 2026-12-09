import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import type { GuideSession } from "../../src/domain/guide-session";

type GuideEvent = "guide-replaced" | "guide-progress";

declare global {
  interface Window {
    buildSquireTestInvoke: (id: string, command: string, payload: unknown) => Promise<unknown>;
    buildSquireTestSettled: (id: string) => Promise<void>;
    buildSquireTestEmit: (event: GuideEvent, snapshot: GuideSession) => Promise<void>;
  }
}

const label = location.pathname === "/overlay" ? "overlay" : "main";
mockWindows(label);

mockIPC(async (command, payload) => {
  const id = crypto.randomUUID();
  try {
    return await window.buildSquireTestInvoke(id, command, payload);
  } finally {
    // Let the app consume the IPC result and commit any resulting UI update first.
    requestAnimationFrame(() => requestAnimationFrame(() => void window.buildSquireTestSettled(id)));
  }
}, { shouldMockEvents: true });

window.buildSquireTestEmit = emit;
void import("../../src/main");
