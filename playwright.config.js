// @ts-check
const { defineConfig, devices } = require("@playwright/test");

const PORT = 4173;

module.exports = defineConfig({
  testDir: "tests",
  outputDir: "design-audit/test-results",
  fullyParallel: true,
  reporter: [["list"], ["html", { outputFolder: "design-audit/html", open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "retain-on-failure",
  },
  // The site is plain static HTML that uses root-absolute paths (/components/...),
  // so serve the repo root with a tiny dependency-free Node server.
  webServer: {
    command: `node tests/static-server.js ${PORT}`,
    url: `http://127.0.0.1:${PORT}/components/pages/hub/login.html`,
    reuseExistingServer: true,
  },
  projects: [
    { name: "mobile",  use: { ...devices["Desktop Chrome"], viewport: { width: 390,  height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
    { name: "tablet",  use: { ...devices["Desktop Chrome"], viewport: { width: 834,  height: 1112 } } },
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
