// Design audit: screenshots + layout/a11y heuristics for every page, theme and viewport.
// Run:  npm run audit:design            (API calls stubbed -> empty/error states)
//       LIVE_API=1 npm run audit:design (uses the real Worker on :8787)
const fs = require("fs");
const path = require("path");
const { test, expect } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const PAGES = [
  { name: "login", url: "/components/pages/hub/login.html", public: true },
  { name: "dashboard", url: "/components/pages/dashboard.html" },
  { name: "projects", url: "/components/pages/projects.html" },
  { name: "project-plan", url: "/components/pages/project-plan.html" },
  { name: "clients", url: "/components/pages/clients.html" },
  { name: "client-profile", url: "/components/pages/client-profile.html" },
  { name: "calendar", url: "/components/pages/calendar.html" },
  { name: "announcements", url: "/components/pages/announcements.html" },
  { name: "ticket", url: "/components/pages/ticket.html" },
  { name: "user-management", url: "/components/pages/user-management.html" },
  { name: "user-profile", url: "/components/pages/user-profile.html" },
  { name: "settings", url: "/components/pages/settings.html" },
  // Planned pages share one template; audit one admin and one client example.
  { name: "reports", url: "/components/pages/reports.html" },
  { name: "approvals", url: "/components/pages/approvals.html", role: "client" },
  { name: "dashboard-client", url: "/components/pages/dashboard.html", role: "client" },
];
const THEMES = ["light", "dark"];
// Known issues kept visible in the JSON reports but not failing the run.
// Settings is frozen on purpose (see theme.css); its muted grey (#737D74) is 4.27:1.
const KNOWN = { settings: ["color-contrast"] };
const OUT = path.join(__dirname, "../../design-audit");

for (const pg of PAGES) {
  for (const theme of THEMES) {
    test(`${pg.name} [${theme}]`, async ({ page }, info) => {
      const consoleErrors = [];
      page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
      page.on("pageerror", (e) => consoleErrors.push(String(e)));

      if (!process.env.LIVE_API) {
        await page.route(/127\.0\.0\.1:8787|localhost:8787/, (r) => r.abort());
      }

      // Seed theme + a logged-in admin session (auth is a client-side stub).
      await page.addInitScript(({ theme, isPublic, role }) => {
        localStorage.setItem("curious.theme", theme);
        if (!isPublic && !sessionStorage.getItem("curious.user")) {
          sessionStorage.setItem("curious.user", JSON.stringify({ email: "audit@local", name: "Audit Bot", role }));
        }
      }, { theme, isPublic: !!pg.public, role: pg.role || "admin" });
      await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });

      await page.goto(pg.url, { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts.ready);

      const shotDir = path.join(OUT, "screenshots", info.project.name);
      fs.mkdirSync(shotDir, { recursive: true });
      await page.screenshot({ path: path.join(shotDir, `${pg.name}-${theme}.png`), fullPage: true });

      // Layout + typography heuristics measured in the real render.
      const metrics = await page.evaluate(() => {
        const visible = (el) => {
          const r = el.getBoundingClientRect(), s = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
        };
        const textEls = [...document.querySelectorAll("body *")].filter(
          (el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
        );
        const sizes = {};
        const tiny = [];
        const families = {};
        for (const el of textEls) {
          const s = getComputedStyle(el), px = parseFloat(s.fontSize);
          sizes[px] = (sizes[px] || 0) + 1;
          const fam = s.fontFamily.split(",")[0].replace(/["']/g, "").trim();
          families[fam] = (families[fam] || 0) + 1;
          if (px < 12) tiny.push(`${el.tagName.toLowerCase()}.${[...el.classList].join(".")} ${px}px "${el.textContent.trim().slice(0, 30)}"`);
        }
        const smallTargets = [...document.querySelectorAll("a,button,input,select,textarea,[role=button],[tabindex]")]
          .filter(visible)
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 24 || r.height < 24)
          .map(({ el, r }) => `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${[...el.classList].join(".")} ${Math.round(r.width)}x${Math.round(r.height)}`);
        const vw = document.documentElement.clientWidth;
        const overflowers = [...document.querySelectorAll("body *")]
          .filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1)
          .slice(0, 10)
          .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`);
        const loadedFonts = [...document.fonts].filter((f) => f.status === "loaded").map((f) => `${f.family} ${f.weight}`);
        return {
          horizontalOverflow: document.documentElement.scrollWidth > vw,
          scrollWidth: document.documentElement.scrollWidth, viewportWidth: vw,
          overflowers, fontSizes: sizes, fontFamilies: families,
          loadedFonts: [...new Set(loadedFonts)],
          tinyTextCount: tiny.length, tinyTextSamples: tiny.slice(0, 15),
          smallTargetCount: smallTargets.length, smallTargetSamples: smallTargets.slice(0, 15),
          h1Count: document.querySelectorAll("h1").length,
          title: document.title,
        };
      });

      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      const violations = axe.violations.map((v) => ({
        id: v.id, impact: v.impact, help: v.help, count: v.nodes.length,
        samples: v.nodes.slice(0, 5).map((n) => n.target.join(" ") + (n.any[0]?.message ? ` — ${n.any[0].message}` : "")),
      }));

      const record = { page: pg.name, theme, viewport: info.project.name, ...metrics, consoleErrors, axe: violations };
      const reportDir = path.join(OUT, "reports");
      fs.mkdirSync(reportDir, { recursive: true });
      fs.writeFileSync(path.join(reportDir, `${info.project.name}-${pg.name}-${theme}.json`), JSON.stringify(record, null, 2));

      // Soft assertions: the audit always completes, failures show what to fix.
      expect.soft(metrics.horizontalOverflow, `horizontal scroll: ${metrics.overflowers.join(", ")}`).toBe(false);
      expect.soft(violations.filter((v) => ["serious", "critical"].includes(v.impact) && !(KNOWN[pg.name] || []).includes(v.id)).map((v) => v.id), "serious/critical axe violations").toEqual([]);
    });
  }
}
