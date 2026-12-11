// Behaviour checks for the shell, calendar and dashboard.
// Fixture data below exists only inside these tests. The app never ships sample data.
const path = require("path");
const { test, expect } = require("@playwright/test");

const OUT = path.join(__dirname, "../../design-audit/screenshots/populated");
const ADMIN = { email: "ada@curiose.test", name: "Ada Lovelace", role: "admin" };

const iso = (offsetDays) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

async function signIn(page, { theme = "light", seed = null } = {}) {
  await page.route(/127\.0\.0\.1:8787|localhost:8787/, (route) => route.abort());
  await page.addInitScript(({ user, theme, seed }) => {
    sessionStorage.setItem("curious.user", JSON.stringify(user));
    localStorage.setItem("curious.theme", theme);
    if (seed) for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, JSON.stringify(value));
  }, { user: ADMIN, theme, seed });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
}

test.describe("navigation drawer", () => {
  test("opens, closes on Escape and returns focus", async ({ page }, info) => {
    test.skip(info.project.name === "desktop", "drawer only exists below 1024px");
    await signIn(page);
    await page.goto("/components/pages/projects.html");
    const toggle = page.locator("[data-nav-toggle]");
    const drawer = page.locator("#app-sidebar");
    await expect(drawer).toHaveJSProperty("inert", true);   // closed: not tabbable, not announced
    await expect(drawer).not.toBeInViewport();
    await toggle.click();
    await expect(page.locator("html")).toHaveClass(/nav-open/);
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(drawer).toHaveJSProperty("inert", false);
    await expect(drawer).toBeInViewport();
    await expect(page.locator(".sidebar__link.is-active")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("html")).not.toHaveClass(/nav-open/);
    await expect(toggle).toBeFocused();
    await expect(drawer).toHaveJSProperty("inert", true);
  });
});

test.describe("calendar", () => {
  test("keyboard moves the selected day and changes month", async ({ page }) => {
    await signIn(page);
    await page.goto("/components/pages/calendar.html");
    const selected = page.locator('.calendar-day__number[aria-pressed="true"]');
    const before = await selected.locator("xpath=..").getAttribute("data-date");
    await selected.focus();
    await page.keyboard.press("ArrowRight");
    const after = await page.locator('.calendar-day__number[aria-pressed="true"]').locator("xpath=..").getAttribute("data-date");
    expect(after).not.toBe(before);
    await expect(page.locator('.calendar-day__number[aria-pressed="true"]')).toBeFocused();
    const month = await page.locator("[data-month-label]").textContent();
    await page.keyboard.press("PageDown");
    await expect(page.locator("[data-month-label]")).not.toHaveText(month);
  });

  test("creating an event shows it in the grid and the agenda", async ({ page }) => {
    await signIn(page);
    await page.goto("/components/pages/calendar.html");
    await page.locator(".page-header [data-create]").click();
    await page.getByLabel("Event name").fill("Kickoff with Ada");
    await page.locator('[data-event-form] [type="submit"]').click();
    await expect(page.locator(".calendar-event", { hasText: "Kickoff with Ada" }).first()).toBeAttached();
    await expect(page.locator(".agenda__event-title", { hasText: "Kickoff with Ada" })).toBeVisible();
  });
});

test.describe("dashboard with real-shaped data", () => {
  const seed = {
    "curiose.projects": [
      { id: "p1", name: "Brand Refresh", client: "Northwind Studio", startDate: iso(-20), endDate: iso(12), status: "in-progress" },
      { id: "p2", name: "Website Launch", client: "Bloom & Co", startDate: iso(-40), endDate: iso(-2), status: "on-hold" },
      { id: "p3", name: "Annual Report", client: "Northwind Studio", startDate: iso(-90), endDate: iso(-30), status: "completed" },
    ],
    "curiose.projectPlan.p1": { sections: [{ id: "s1", tasks: [
      { id: "t1", name: "Moodboard", status: "Done", endDate: iso(-5) },
      { id: "t2", name: "Logo concepts", status: "In-Progress", endDate: iso(3), assignee: "Mia" },
      { id: "t3", name: "Brand guidelines", status: "Upcoming", endDate: iso(10) },
    ] }] },
    "curiose.projectPlan.p2": { sections: [{ id: "s1", tasks: [
      { id: "t4", name: "QA pass", status: "In-Progress", endDate: iso(-1) },
    ] }] },
    "curiose.calendar.local-events": [
      { date: iso(0), time: "14:30", title: "Design review" },
      { date: iso(1), time: "09:00", title: "Client check-in" },
    ],
    "curious.managed-users": [
      { id: "u1", name: "Northwind Studio", email: "hi@northwind.test", role: "client", status: "active" },
      { id: "u2", name: "Bloom & Co", email: "hello@bloom.test", role: "client", status: "inactive" },
    ],
  };

  for (const theme of ["light", "dark"]) {
    test(`renders projects, deadlines and schedule [${theme}]`, async ({ page }, info) => {
      await signIn(page, { theme, seed });
      await page.goto("/components/pages/dashboard.html");
      await expect(page.locator(".dash-project")).toHaveCount(2);
      await expect(page.locator(".dash-project", { hasText: "Brand Refresh" })).toContainText("33%");
      await expect(page.locator(".dash-deadline.is-overdue")).toHaveCount(1);
      await expect(page.locator(".dash-event", { hasText: "Design review" })).toBeVisible();
      await expect(page.locator(".dash-stat__value").nth(3)).toHaveText("1"); // one active client
      await page.screenshot({ path: path.join(OUT, `${info.project.name}-dashboard-${theme}.png`), fullPage: true });

      await page.goto("/components/pages/calendar.html");
      await page.screenshot({ path: path.join(OUT, `${info.project.name}-calendar-${theme}.png`), fullPage: true });
    });
  }
});
