const NAV_GROUPS = [
  {
    label: "Projects",
    links: [
      {
        href: "dashboard.html",
        label: "Dashboard",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>',
        roles: [ROLES.ADMIN, ROLES.CLIENT],
      },
      {
        href: "projects.html",
        label: "Projects",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 20.5h17M5 20.5V6.5l7-3v17M12 9.5h7v11"/><path d="M8 8.5h.01M8 12h.01M8 15.5h.01M15.5 12.5h.01M15.5 16h.01"/></svg>',
        roles: [ROLES.ADMIN],
      },
      {
        href: "calendar.html",
        label: "Calendar",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17M8 13h.01M12 13h.01M16 13h.01M8 16.5h.01M12 16.5h.01"/></svg>',
        roles: [ROLES.ADMIN, ROLES.CLIENT],
      },
    ],
  },
  {
    label: "Administration",
    links: [
      {
        href: "announcements.html",
        label: "Announcements",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 10v4h3l11 5V5L6 10z"/><path d="m6 14 2 6h4l-2.2-5.3M17 9a4 4 0 0 1 0 6"/></svg>',
        roles: [ROLES.ADMIN],
      },
      {
        href: "user-management.html",
        label: "User Management",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8"/></svg>',
        roles: [ROLES.ADMIN],
      },
      {
        href: "clients.html",
        label: "Clients",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 20.5h17M5 20.5V6.5l7-3v17M12 9.5h7v11"/><path d="M8 8.5h.01M8 12h.01M8 15.5h.01M15.5 12.5h.01M15.5 16h.01"/></svg>',
        roles: [ROLES.ADMIN],
      },
      {
        href: "ticket.html",
        label: "Tickets",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7.5h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z"/><path d="M14 7.5v2m0 2v2m0 2v2"/></svg>',
        roles: [ROLES.ADMIN],
      },
    ],
  },
  {
    label: "Account",
    links: [
      {
        href: "settings.html",
        label: "Settings",
        icon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>',
        roles: [ROLES.ADMIN, ROLES.CLIENT],
      },
    ],
  },
];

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
    const userInitial = escapeHtml(
      (user.name ?? "U").trim().charAt(0).toUpperCase() || "U",
    );

    this.innerHTML = `
            <nav class="sidebar" id="app-sidebar" aria-label="Main navigation">
                <a class="sidebar__brand" href="dashboard.html" translate="no">
                    <img src="../../assets/curiose-mark.png" alt="" width="32" height="32">
                    <span>${brand}<span class="sidebar__brand-dot" aria-hidden="true">.</span></span>
                </a>
                <div class="sidebar__groups">
                    ${NAV_GROUPS.map(({ label, links }) => {
                      const visibleLinks = links.filter((link) =>
                        Auth.can(link.roles),
                      );
                      if (!visibleLinks.length) return "";

                      return `
                            <section class="sidebar__group" aria-label="${label}">
                                <h2 class="sidebar__section-label">${label}</h2>
                                <ul class="sidebar__menu">
                                    ${visibleLinks
                                      .map(
                                        ({ href, label: linkLabel, icon }) => {
                                          const isCurrentPage =
                                            href === currentPath;

                                          return `
                                            <li>
                                                <a href="${href}"
                                                   class="sidebar__link ${isCurrentPage ? "is-active" : ""}"
                                                   ${isCurrentPage ? 'aria-current="page"' : ""}>
                                                    ${icon}
                                                    <span>${linkLabel}</span>
                                                </a>
                                            </li>
                                        `;
                                        },
                                      )
                                      .join("")}
                                </ul>
                            </section>
                        `;
                    }).join("")}
                </div>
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

window.AppNav = AppNav;
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && AppNav.isOpen()) AppNav.close();
});
AppNav.mobileQuery.addEventListener("change", (event) => {
  if (!event.matches) AppNav.close({ restoreFocus: false });
  AppNav.syncInert();
});

customElements.define("app-sidebar", AppSidebar);
