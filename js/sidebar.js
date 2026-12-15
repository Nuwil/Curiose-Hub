// Lucide-style outline icons (24px grid, 1.8 stroke via CSS).
const NAV_ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>',
  projects: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M8.5 8.5v6M12 8.5v3M15.5 8.5v8"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01"/></svg>',
  tasks: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m3.5 6 1.5 1.5L8 4.5M3.5 13l1.5 1.5L8 11.5M12 6h8.5M12 13h8.5M12 19.5h8.5M5.5 19.5h.01"/></svg>',
  reports: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20.5h16M7 16.5v-5M12 16.5V7M17 16.5v-8"/></svg>',
  clients: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 20.5h17M5 20.5V6.5l7-3v17M12 9.5h7v11"/><path d="M8 8.5h.01M8 12h.01M8 15.5h.01M15.5 12.5h.01M15.5 16h.01"/></svg>',
  contacts: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="3" width="14.5" height="18" rx="2"/><circle cx="12.25" cy="10" r="2.5"/><path d="M8.5 16.5a3.75 3.75 0 0 1 7.5 0M3 7.5h2M3 12h2M3 16.5h2"/></svg>',
  tickets: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7.5h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z"/><path d="M14 7.5v2m0 2v2m0 2v2"/></svg>',
  announcements: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10v4h3l11 5V5L6 10z"/><path d="m6 14 2 6h4l-2.2-5.3M17 9a4 4 0 0 1 0 6"/></svg>',
  users: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8"/></svg>',
  leave: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M10 13.5l4 4M14 13.5l-4 4"/></svg>',
  approvals: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 13l2 2 4-4"/></svg>',
  files: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>',
  documents: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M14 3.5v5h5M9 13h6M9 16.5h4"/></svg>',
  chat: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/></svg>',
  billing: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
};

// Navigation follows the Development Plan v1.1 (§5.1 admin) and the client-hub
// reference (§4.1 client). Pages also enforce access with data-roles.
const ADMIN_NAV = [
  {
    label: "Workspace",
    links: [
      { href: "dashboard.html", label: "Dashboard", icon: NAV_ICONS.dashboard },
      { href: "projects.html", label: "Projects", icon: NAV_ICONS.projects },
      { href: "calendar.html", label: "Calendar", icon: NAV_ICONS.calendar },
      { href: "tasks.html", label: "Internal Tasks", icon: NAV_ICONS.tasks },
      { href: "reports.html", label: "Reports", icon: NAV_ICONS.reports },
    ],
  },
  {
    label: "Clients",
    links: [
      { href: "clients.html", label: "Clients", icon: NAV_ICONS.clients },
      { href: "contacts.html", label: "Contacts", icon: NAV_ICONS.contacts },
      { href: "ticket.html", label: "Support Tickets", icon: NAV_ICONS.tickets },
    ],
  },
  {
    label: "Administration",
    links: [
      { href: "announcements.html", label: "Announcements", icon: NAV_ICONS.announcements },
      { href: "user-management.html", label: "User Management", icon: NAV_ICONS.users },
      { href: "leave-requests.html", label: "Leave Requests", icon: NAV_ICONS.leave },
    ],
  },
  {
    label: "Account",
    links: [{ href: "settings.html", label: "Settings", icon: NAV_ICONS.settings }],
  },
];

// Client portal: one flat list (notifications live in the topbar bell).
const CLIENT_NAV = [
  {
    label: null,
    links: [
      { href: "dashboard.html", label: "Dashboard", icon: NAV_ICONS.dashboard },
      { href: "my-projects.html", label: "My Projects", icon: NAV_ICONS.projects, also: ["my-project.html"] },
      { href: "approvals.html", label: "Approval Station", icon: NAV_ICONS.approvals, badge: "approvals" },
      { href: "support.html", label: "Messages", icon: NAV_ICONS.chat, badge: "messages" },
      { href: "files.html", label: "Files", icon: NAV_ICONS.files },
      { href: "billing.html", label: "Invoices", icon: NAV_ICONS.billing },
      { href: "team.html", label: "My Team", icon: NAV_ICONS.users },
      { href: "documents.html", label: "Agreements", icon: NAV_ICONS.documents },
      { href: "calendar.html", label: "Calendar", icon: NAV_ICONS.calendar },
    ],
  },
  {
    label: null,
    links: [{ href: "settings.html", label: "Settings", icon: NAV_ICONS.settings }],
  },
];

// Approval Station contract (see dashboard.js): items pending the client's decision,
// limited to projects that belong to this client.
function pendingApprovalCount(user) {
  const read = (key) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };
  const norm = (value) => String(value ?? "").trim().toLowerCase();
  const mockProjects = Array.isArray(window.CURIOSE_MOCK_PROJECTS) ? window.CURIOSE_MOCK_PROJECTS : [];
  const mockApprovals = Array.isArray(window.CURIOSE_MOCK_APPROVALS) ? window.CURIOSE_MOCK_APPROVALS : [];
  const mine = new Set(
    [...read("curiose.projects"), ...mockProjects]
      .filter((project) => [norm(user.name), norm(user.email)].includes(norm(project?.client)))
      .map((project) => norm(project.name)),
  );
  return [...read("curiose.approvals"), ...mockApprovals].filter(
    (item) => ["pending-review", "resubmitted"].includes(item?.status) && mine.has(norm(item.project)),
  ).length;
}

const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );

class AppSidebar extends HTMLElement {
  connectedCallback() {
    const user = Auth.user();
    if (!user) return;

    const currentPath = location.pathname.split("/").pop() || "dashboard.html";
    const brand = escapeHtml(this.getAttribute("brand") ?? "My App");
    const userName = escapeHtml(user.name ?? "User");
    const userEmail = escapeHtml(user.email ?? "");
    const isClient = user.role === ROLES.CLIENT;
    const groups = isClient ? CLIENT_NAV : ADMIN_NAV;
    const approvals = isClient ? pendingApprovalCount(user) : 0;

    this.innerHTML = `
            <nav class="sidebar" id="app-sidebar" aria-label="Main navigation">
                <a class="sidebar__brand" href="dashboard.html" translate="no">
                    <img src="../../assets/curiose-mark.png" alt="" width="32" height="32">
                    <span>${brand}<span class="sidebar__brand-dot" aria-hidden="true">.</span></span>
                </a>
                <div class="sidebar__groups ${isClient ? "sidebar__groups--flat" : ""}">
                    ${groups.map(({ label, links }) => `
                            <section class="sidebar__group" ${label ? `aria-label="${label}"` : ""}>
                                ${label ? `<h2 class="sidebar__section-label">${label}</h2>` : ""}
                                <ul class="sidebar__menu">
                                    ${links
                                      .map(({ href, label: linkLabel, icon, badge, also }) => {
                                          const isCurrentPage = href === currentPath || Boolean(also?.includes(currentPath));
                                          const count = badge === "approvals" ? approvals : 0;
                                          return `
                                            <li>
                                                <a href="${href}"
                                                   class="sidebar__link ${isCurrentPage ? "is-active" : ""}"
                                                   ${isCurrentPage ? 'aria-current="page"' : ""}>
                                                    ${icon}
                                                    <span>${linkLabel}</span>
                                                    ${badge ? `<span class="sidebar__badge" data-nav-badge="${badge}" ${count ? "" : "hidden"}>${count}<span class="sr-only"> ${badge === "messages" ? "unread" : "pending"}</span></span>` : ""}
                                                </a>
                                            </li>
                                        `;
                                        })
                                      .join("")}
                                </ul>
                            </section>
                        `).join("")}
                </div>
                ${isClient ? `
                <aside class="sidebar__help" aria-label="Help">
                    <span class="sidebar__help-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.2M12 17h.01"/></svg></span>
                    <p><strong>Need help?</strong> Chat with our team anytime.</p>
                    <a class="btn btn--primary btn--sm" href="support.html">Start a chat</a>
                </aside>` : ""}
                <img class="sidebar__mascots" src="../../assets/mascots-trio.png" alt="" width="1536" height="1024">
            </nav>
        `;

    // Skip link: keyboard users jump past the navigation to the page content.
    const main = document.querySelector(".layout > main");
    if (main && !document.querySelector(".skip-link")) {
      if (!main.id) main.id = "main";
      const skip = document.createElement("a");
      skip.className = "skip-link";
      skip.href = `#${main.id}`;
      skip.textContent = "Skip to content";
      document.body.prepend(skip);
    }

    const scrim = document.createElement("div");
    scrim.className = "app-scrim";
    scrim.addEventListener("click", () => AppNav.close());
    document.body.append(scrim);
    AppNav.syncInert();
  }
}

// Off-canvas navigation below 1024px. The topbar's menu button calls AppNav.toggle().
const AppNav = {
  mobileQuery: matchMedia("(max-width: 1023px)"),
  toggleButton: () => document.querySelector("[data-nav-toggle]"),
  isOpen: () => document.documentElement.classList.contains("nav-open"),

  // Off-canvas and closed = inert, so hidden links can't be tabbed to or read out.
  syncInert() {
    const nav = document.getElementById("app-sidebar");
    if (nav) nav.inert = this.mobileQuery.matches && !this.isOpen();
  },

  open() {
    document.documentElement.classList.add("nav-open");
    this.syncInert();
    this.toggleButton()?.setAttribute("aria-expanded", "true");
    this.toggleButton()?.setAttribute("aria-label", "Close navigation");
    // Land on the current page link; fall back to the first link.
    (document.querySelector(".sidebar__link.is-active") ||
      document.querySelector(".sidebar__link"))?.focus();
  },

  close({ restoreFocus = true } = {}) {
    if (!this.isOpen()) return;
    document.documentElement.classList.remove("nav-open");
    this.syncInert();
    this.toggleButton()?.setAttribute("aria-expanded", "false");
    this.toggleButton()?.setAttribute("aria-label", "Open navigation");
    if (restoreFocus) this.toggleButton()?.focus();
  },

  toggle() {
    this.isOpen() ? this.close() : this.open();
  },
};

// Nav badges that depend on page data loaded after the sidebar (e.g. Messages).
// Pages fire `curiose:badges` on document after reading or receiving something.
AppNav.refreshBadges = () => {
  const user = Auth.user();
  if (!user || user.role !== ROLES.CLIENT) return;
  const counts = {
    approvals: pendingApprovalCount(user),
    messages: window.ClientMessages ? window.ClientMessages.unreadThreads(user) : 0,
  };
  document.querySelectorAll("[data-nav-badge]").forEach((el) => {
    const count = counts[el.dataset.navBadge] ?? 0;
    el.hidden = !count;
    el.firstChild.nodeValue = String(count);
  });
};
// The badges need the same data on every page, but most pages don't load it themselves.
// Once the page's own scripts have run, load whatever is still missing, then count.
// While the design is in preview this includes the shared mock data; set
// NAV_BADGE_PREVIEW_DATA to false (or delete those two entries) when the mock data is removed.
const NAV_BADGE_PREVIEW_DATA = true;
const NAV_SCRIPT_BASE = new URL(".", document.currentScript?.src ?? location.href);
const NAV_BADGE_SOURCES = [
  ...(NAV_BADGE_PREVIEW_DATA
    ? [
        { ready: () => Array.isArray(window.CURIOSE_MOCK_PROJECTS), src: "mock/client-projects.mock.js" },
        { ready: () => Array.isArray(window.CURIOSE_MOCK_THREADS), src: "mock/client-messages.mock.js" },
      ]
    : []),
  { ready: () => Boolean(window.ClientProjects), src: "client-projects-store.js" },
  { ready: () => Boolean(window.ClientMessages), src: "client-messages-store.js" },
];

const loadNavScript = (src) =>
  new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = new URL(src, NAV_SCRIPT_BASE).href;
    script.onload = script.onerror = resolve; // a missing source just means a lower count
    document.head.append(script);
  });

document.addEventListener("DOMContentLoaded", async () => {
  const user = Auth.user();
  if (user && user.role === ROLES.CLIENT) {
    for (const source of NAV_BADGE_SOURCES) {
      if (!source.ready()) await loadNavScript(source.src); // in order: stores read the mock data
    }
  }
  AppNav.refreshBadges();
});
document.addEventListener("curiose:badges", () => AppNav.refreshBadges());

window.AppNav = AppNav;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && AppNav.isOpen()) AppNav.close();
});
AppNav.mobileQuery.addEventListener("change", (event) => {
  if (!event.matches) AppNav.close({ restoreFocus: false });
  AppNav.syncInert();
});

customElements.define("app-sidebar", AppSidebar);

// Quick Actions deep links: page.html#new opens that page's create dialog.
// Pages opt in by marking their primary create button with data-deeplink-new.
window.addEventListener("load", () => {
  if (location.hash !== "#new") return;
  const trigger = document.querySelector("[data-deeplink-new]");
  if (!trigger) return;
  history.replaceState(null, "", location.pathname + location.search);
  trigger.click();
});
