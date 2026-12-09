import { expect, test as base, type Page } from "@playwright/test";
import type { GuideSession } from "../../src/domain/guide-session";

type Command = (payload: Record<string, unknown>) => unknown;
type Call = { id: string; command: string; payload: Record<string, unknown>; settled: boolean };

export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => { resolve = complete; });
  return { promise, resolve };
}

async function mockTauri(page: Page, commands: Record<string, Command>) {
  const calls: Call[] = [];
  const unexpected: string[] = [];

  await page.exposeFunction("buildSquireTestInvoke", (id: string, command: string, payload: Record<string, unknown> = {}) => {
    calls.push({ id, command, payload, settled: false });
    if (!Object.prototype.hasOwnProperty.call(commands, command)) {
      unexpected.push(command);
      throw new Error(`Unexpected Tauri command ${command}`);
    }
    return commands[command](payload);
  });
  await page.exposeFunction("buildSquireTestSettled", (id: string) => {
    const call = calls.find((entry) => entry.id === id);
    if (call) call.settled = true;
  });

  // Load the mock first, then import the same entry point as the desktop webview.
  await page.route((url) => url.pathname === "/" || url.pathname === "/overlay", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace('src="/src/main.tsx"', 'src="/tests/fixtures/tauri-browser.ts"'),
    });
  });

  return {
    calls,
    unexpected,
    callsFor: (command: string) => calls.filter((call) => call.command === command),
    emit: (event: "guide-replaced" | "guide-progress", snapshot: GuideSession) =>
      page.evaluate(([name, payload]) => window.buildSquireTestEmit(name, payload), [event, snapshot] as const),
  };
}

export const test = base.extend<{ tauri: typeof mockTauri }>({
  tauri: async ({}, use) => {
    const mocks: Awaited<ReturnType<typeof mockTauri>>[] = [];
    await use(async (page, commands) => {
      const mock = await mockTauri(page, commands);
      mocks.push(mock);
      return mock;
    });
    for (const mock of mocks) expect(mock.unexpected).toEqual([]);
  },
});
