window.CURIOSE_ZOHO_API_BASE =
  document.querySelector(".calendar-app")?.dataset.apiBase ||
  "http://127.0.0.1:8787";
const zohoReconnectStorageKey = "curiose.zoho.reconnect-at";
const zohoSessionStorageKey = "curiose.zoho.session";

window.CURIOSE_ZOHO_SESSION = {
  read() {
    const saved = sessionStorage.getItem(zohoSessionStorageKey);
    if (!saved) return null;

    try {
      return JSON.parse(saved);
    } catch {
      sessionStorage.removeItem(zohoSessionStorageKey);
      return null;
    }
  },
  update(updates) {
    const next = {
      ...(this.read() || {}),
      ...updates,
    };
    sessionStorage.setItem(zohoSessionStorageKey, JSON.stringify(next));
    return next;
  },
  clear() {
    sessionStorage.removeItem(zohoSessionStorageKey);
  },
};

window.CURIOSE_RECONNECT_ZOHO = (force = false) => {
  const lastAttempt = Number(sessionStorage.getItem(zohoReconnectStorageKey));
  if (!force && lastAttempt && Date.now() - lastAttempt < 120_000) {
    return false;
  }

  sessionStorage.setItem(zohoReconnectStorageKey, String(Date.now()));
  const returnTo = new URL(window.location.href);
  returnTo.searchParams.delete("zoho");
  const query = new URLSearchParams({ returnTo: returnTo.toString() });
  window.location.href = new URL(
    `/auth/zoho?${query}`,
    window.CURIOSE_ZOHO_API_BASE,
  ).toString();
  return true;
};
window.CURIOSE_ZOHO_CONNECTED = () =>
  sessionStorage.removeItem(zohoReconnectStorageKey);

const zohoReturnUrl = new URL(window.location.href);
if (zohoReturnUrl.searchParams.get("zoho") === "connected") {
  window.CURIOSE_ZOHO_SESSION.clear();
  zohoReturnUrl.searchParams.delete("zoho");
  window.history.replaceState(null, "", zohoReturnUrl);
}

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
    const showZohoConnection = !document.querySelector(".calendar-app");

    this.innerHTML = `
      <header class="app-topbar" aria-label="Workspace top bar">
        <div class="app-topbar__identity">
          <span class="app-topbar__brand">${brand} HUB</span>
          <span class="app-topbar__tagline">Your creative workspace</span>
          ${showZohoConnection ? `
            <div class="zoho-connection">
              <span class="zoho-connection__status" data-zoho-connection-status role="status" aria-live="polite">Checking Zoho connection...</span>
              <button type="button" class="zoho-connection__button" data-zoho-connection-button hidden>Connect Zoho</button>
            </div>
          ` : ""}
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

    if (showZohoConnection) {
      const status = this.querySelector("[data-zoho-connection-status]");
      const connectButton = this.querySelector("[data-zoho-connection-button]");

      const setStatus = (state, message, connected = false) => {
        status.dataset.state = state;
        status.textContent = message;
        connectButton.hidden = connected;
      };

      connectButton.addEventListener("click", () => {
        window.CURIOSE_RECONNECT_ZOHO(true);
      });

      const cachedSession = window.CURIOSE_ZOHO_SESSION.read();
      if (cachedSession?.connected === true) {
        window.CURIOSE_ZOHO_CONNECTED();
        setStatus("connected", "Zoho connected", true);
        return;
      }
      if (cachedSession?.connected === false) {
        setStatus("disconnected", "Zoho needs attention. Click to reconnect.");
        return;
      }

      fetch(new URL("/auth/status", window.CURIOSE_ZOHO_API_BASE), {
        credentials: "include",
      })
        .then(async (response) => {
          const result = await response.json();
          if (!response.ok || !result.success) {
            const error = new Error(
              result.message || "Zoho connection check failed.",
            );
            error.status = response.status;
            throw error;
          }
          if (!result.connected) {
            window.CURIOSE_ZOHO_SESSION.update({
              connected: false,
              calendars: [],
              selectedCalendarUid: null,
              events: {},
            });
            if (window.CURIOSE_RECONNECT_ZOHO()) return;
            setStatus("disconnected", "Zoho needs attention. Click to reconnect.");
            return;
          }
          window.CURIOSE_ZOHO_SESSION.update({ connected: true });
          window.CURIOSE_ZOHO_CONNECTED();
          setStatus(
            "connected",
            "Zoho connected",
            true,
          );
        })
        .catch((error) => {
          if (error.status === 502) {
            window.CURIOSE_ZOHO_SESSION.update({
              connected: false,
              calendars: [],
              selectedCalendarUid: null,
              events: {},
            });
            if (window.CURIOSE_RECONNECT_ZOHO()) return;
            setStatus("disconnected", "Zoho needs attention. Click to reconnect.");
            return;
          }
          setStatus("error", error.message);
        });
    }
  }
}

customElements.define("app-topbar", AppTopbar);
