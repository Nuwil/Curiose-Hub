class AppTopbar extends HTMLElement {
  connectedCallback() {
    const user = Auth.user();
    if (!user) return;

    const brand = escapeHtml(this.getAttribute("brand") ?? "My App");
    const name =
      typeof user.name === "string" && user.name.trim()
        ? user.name.trim()
        : "User";
    const email = escapeHtml(user.email ?? "");
    const role = escapeHtml(
      typeof user.role === "string"
        ? user.role.charAt(0).toUpperCase() + user.role.slice(1)
        : "Member",
    );
    const initials = escapeHtml(
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part.charAt(0))
        .join("")
        .toUpperCase() || "U",
    );
    const today = new Date();
    const dateLabel = escapeHtml(
      new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).format(today),
    );
    const dateTime = today.toISOString().slice(0, 10);

    this.innerHTML = `
      <header class="app-topbar" aria-label="Workspace top bar">
        <div class="app-topbar__identity">
          <span class="app-topbar__brand">${brand} HUB</span>
          <span class="app-topbar__tagline">Your creative workspace</span>
        </div>
        <div class="app-topbar__actions">
          <time class="app-topbar__date" datetime="${dateTime}">${dateLabel}</time>
          <div class="app-topbar__profile">
            <span class="app-topbar__avatar" aria-hidden="true">${initials}</span>
            <span class="app-topbar__user-details">
              <strong>${escapeHtml(name)}</strong>
              <span>${email}</span>
            </span>
            <span class="app-topbar__role">${role}</span>
            <button type="button" class="sidebar__logout" data-logout>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg>
              <span>Log out</span>
            </button>
          </div>
        </div>
      </header>
    `;

    this.querySelector("[data-logout]").addEventListener("click", () =>
      Auth.logout(),
    );
  }
}

customElements.define("app-topbar", AppTopbar);
