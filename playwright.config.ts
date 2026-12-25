import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  use: { baseURL: "http://127.0.0.1:3200", trace: "off" },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: {
    command: "pnpm start -p 3200 -H 127.0.0.1",
    url: "http://127.0.0.1:3200/api/health",
    reuseExistingServer: true,
    env: { DATA_DIR: ".e2e-data" },
  },
});
