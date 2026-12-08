import { defineConfig } from "@playwright/test";

const host = "127.0.0.1";
const port = 1421;
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: "./tests",
  projects: [{ name: "webkit", use: { browserName: "webkit" } }],
  use: { baseURL, trace: "retain-on-failure" },
  webServer: {
    command: `pnpm dev --host ${host} --port ${port}`,
    url: baseURL,
  },
});
