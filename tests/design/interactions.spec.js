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
    const mascot = page.locator(".sidebar__mascots");
    await expect(mascot).toBeVisible();
    const mascotBottom = await mascot.evaluate((image) => image.getBoundingClientRect().bottom);
    const drawerBottom = await drawer.evaluate((nav) => nav.getBoundingClientRect().bottom);
    expect(Math.abs(drawerBottom - mascotBottom)).toBeLessThanOrEqual(1);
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

// Workflow: every sidebar link opens a real page for that role, the dashboard's
// Quick Actions menu works by keyboard, and #new deep links open create dialogs.
const CLIENT = { email: "cleo@curiose.test", name: "Northwind Studio", role: "client" };

async function signInAs(page, user, seed = null) {
  await page.route(/127\.0\.0\.1:8787|localhost:8787/, (route) => route.abort());
  await page.addInitScript(({ user, seed }) => {
    sessionStorage.setItem("curious.user", JSON.stringify(user));
    localStorage.setItem("curious.theme", "light");
    if (seed) for (const [key, value] of Object.entries(seed)) localStorage.setItem(key, JSON.stringify(value));
  }, { user, seed });
  await page.emulateMedia({ reducedMotion: "reduce" });
}

test.describe("workflow: navigation", () => {
  for (const user of [ADMIN, CLIENT]) {
    test(`every ${user.role} sidebar link opens its page`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "link targets are the same at every size");
      const errors = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await signInAs(page, user);
      await page.goto("/components/pages/dashboard.html");
      const hrefs = await page.locator(".sidebar__link").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
      expect(hrefs.length).toBeGreaterThanOrEqual(10);
      for (const href of hrefs) {
        const response = await page.goto(`/components/pages/${href}`);
        expect(response.status(), href).toBe(200);
        // Not bounced by the role guard, and the link is marked as the current page.
        await expect(page, href).toHaveURL(new RegExp(`${href.replace(".", "\\.")}$`));
        await expect(page.locator(".sidebar__link.is-active"), href).toHaveAttribute("href", href);
        await expect(page.locator("main h1"), href).toBeVisible();
      }
      expect(errors).toEqual([]);
    });
  }

  test("a client can't open admin-only pages", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "role guard is viewport independent");
    await signInAs(page, CLIENT);
    await page.goto("/components/pages/reports.html");
    await expect(page).toHaveURL(/dashboard\.html$/);
    await expect(page.locator('.sidebar__link[href="reports.html"]')).toHaveCount(0);
  });

  test("admin pages share the dashboard content gutter", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "layout gutters are viewport independent");
    await signInAs(page, ADMIN);
    await page.goto("/components/pages/dashboard.html");
    const dashboardGutter = await page.locator("main").evaluate((main) => {
      const style = getComputedStyle(main);
      return { left: style.paddingLeft, right: style.paddingRight, top: style.paddingTop };
    });

    for (const pageName of [
      "clients.html",
      "client-profile.html",
      "ticket.html",
      "announcements.html",
      "user-management.html",
      "user-profile.html",
      "settings.html",
    ]) {
      await page.goto(`/components/pages/${pageName}`);
      const gutter = await page.locator("main").evaluate((main) => {
        const style = getComputedStyle(main);
        return { left: style.paddingLeft, right: style.paddingRight, top: style.paddingTop };
      });
      expect(gutter, pageName).toEqual(dashboardGutter);
    }
  });
});

test.describe("workflow: dashboard quick actions", () => {
  test("menu opens by keyboard, moves focus, closes on Escape", async ({ page }) => {
    await signInAs(page, ADMIN);
    await page.goto("/components/pages/dashboard.html");
    const button = page.locator("#quick-actions-button");
    const items = page.locator("#quick-actions-menu [role=menuitem]");
    await expect(page.locator("#quick-actions-menu")).toBeHidden();
    await button.focus();
    await page.keyboard.press("ArrowDown");
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(items.last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.locator("#quick-actions-menu")).toBeHidden();
    await expect(button).toBeFocused();
    await button.click();
    await page.mouse.click(5, 300); // outside
    await expect(button).toHaveAttribute("aria-expanded", "false");
  });

  test("Book a meeting opens the calendar's new event dialog", async ({ page }) => {
    await signInAs(page, ADMIN);
    await page.goto("/components/pages/dashboard.html");
    await page.locator("#quick-actions-button").click();
    await page.getByRole("menuitem", { name: "Book a meeting" }).click();
    await expect(page).toHaveURL(/calendar\.html$/);
    await expect(page.getByLabel("Event name")).toBeVisible();
  });
});

test.describe("workflow: client dashboard", () => {
  test("shows only the client's projects and their pending approvals", async ({ page }) => {
    await signInAs(page, CLIENT, {
      "curiose.projects": [
        { id: "c1", name: "Storefront", client: "Northwind Studio", startDate: iso(-5), endDate: iso(20), status: "in-progress", team: [{ name: "Noel", role: "Web Developer" }] },
        { id: "c2", name: "Someone Else's App", client: "Bloom & Co", startDate: iso(-5), endDate: iso(20), status: "in-progress" },
      ],
      "curiose.approvals": [
        { id: "a1", title: "Homepage hero", project: "Storefront", version: "2", status: "pending-review", submittedAt: `${iso(-1)}T10:24:00` },
        { id: "a2", title: "Other client's item", project: "Someone Else's App", status: "pending-review" },
        { id: "a3", title: "Already approved", project: "Storefront", status: "approved" },
      ],
    });
    await page.goto("/components/pages/dashboard.html");
    await expect(page.locator(".dash-project")).toHaveCount(1);
    await expect(page.locator(".dash-project")).toContainText("Storefront");
    await expect(page.locator(".dash-approval")).toHaveCount(1);
    await expect(page.locator(".dash-approval")).toContainText("Homepage hero");
    await expect(page.locator("[data-dash-approvals-count]")).toHaveText("1");
    await expect(page.locator(".dash-member")).toContainText("Noel");
    await expect(page.locator(".hub-timeline__item", { hasText: "New submission: Homepage hero" })).toBeVisible();
    await expect(page.locator(".hub-stat .dash-stat__value")).toHaveText(["1", "1", "0", "1"]);
    await expect(page.locator("[data-dash-summary]")).toContainText("1 item needs your review");
    await expect(page.getByRole("menuitem", { name: "New project" })).toHaveCount(0);
    // Client portal chrome: approval badge in the sidebar, notifications bell in the topbar.
    await expect(page.locator('.sidebar__link[href="approvals.html"] [data-nav-badge]')).toContainText("1");
    await expect(page.locator(".sidebar__help a")).toHaveAttribute("href", "support.html");
    await expect(page.locator(".sidebar__link", { hasText: "Settings" })).toBeVisible();
    const bell = page.getByRole("link", { name: "Notifications" });
    await expect(bell).toHaveAttribute("href", "notifications.html");
  });

  test("admins get no client bell or approval badge", async ({ page }) => {
    await signInAs(page, ADMIN);
    await page.goto("/components/pages/dashboard.html");
    await expect(page.getByRole("link", { name: "Notifications" })).toHaveCount(0);
    await expect(page.locator("[data-nav-badge]")).toHaveCount(0);
    await expect(page.locator(".sidebar__help")).toHaveCount(0);
  });
});
