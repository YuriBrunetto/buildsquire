import { emit } from "@tauri-apps/api/event";
import { mockIPC, mockWindows } from "@tauri-apps/api/mocks";
import type { GuideSession } from "../../src/domain/guide-session";

type GuideEvent = "guide-replaced" | "guide-progress";

declare global {
  interface Window {
    floatyTestInvoke: (id: string, command: string, payload: unknown) => Promise<unknown>;
    floatyTestSettled: (id: string) => Promise<void>;
    floatyTestEmit: (event: GuideEvent, snapshot: GuideSession) => Promise<void>;
  }
}

const label = location.pathname === "/overlay" ? "overlay" : "main";
mockWindows(label);

mockIPC(async (command, payload) => {
  const id = crypto.randomUUID();
  try {
    return await window.floatyTestInvoke(id, command, payload);
  } finally {
    // Let the app consume the IPC result and commit any resulting UI update first.
    requestAnimationFrame(() => requestAnimationFrame(() => void window.floatyTestSettled(id)));
  }
}, { shouldMockEvents: true });

window.floatyTestEmit = emit;
void import("../../src/main");
