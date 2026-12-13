/**
 * @typedef {"loading"|"ready"|"empty"|"error"} DataState
 *
 * @typedef {Object} ClientProfile
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} status
 * @property {string=} initials
 * @property {string=} profileLabel
 * @property {string=} subtitle
 * @property {string=} editLabel
 * @property {string=} editEndpoint
 * @property {string=} avatarUrl
 * @property {Object<string, string>=} fields
 *
 * @typedef {Object} DashboardSection
 * @property {string=} title
 * @property {string=} subtitle
 * @property {string=} viewLabel
 * @property {string=} viewHref
 * @property {string=} emptyMessage
 *
 * @typedef {Object} ClientDashboardResponse
 * @property {ClientProfile} client
 * @property {Array<{label: string, value: string|number, icon?: string}>} kpis
 * @property {DashboardSection & {columns: string[], items: Array<{name: string, progress: number, status: string, deadline: string, href?: string}>}} projects
 * @property {DashboardSection & {items: Array<{time: string, message: string, icon?: string}>}} activity
 * @property {DashboardSection & {messages: Array<{id: string, direction: "incoming"|"outgoing", body: string, time: string, avatar?: string}>, inputLabel: string, inputPlaceholder?: string, sendLabel: string, endpoint: string}} chat
 * @property {DashboardSection & {count: number|string, items: Array<{title: string, meta: string, href?: string, reviewLabel: string}>}} approvals
 * @property {DashboardSection & {items: Array<{number: string, amount: string, status: string, href?: string}>}} invoices
 * @property {DashboardSection & {items: Array<{name: string, meta: string, downloadUrl: string, icon?: string}>}} files
 * @property {DashboardSection & {accessLabel: string, items: string[], editLabel?: string}} notes
 * @property {DashboardSection & {items: Array<{name: string, role: string, initials: string, avatarUrl?: string}>}} team
 * @property {DashboardSection & {editLabel?: string, groups: Array<{label: string, value: string}[]>}} information
 * @property {{label: string, actions: Array<{id: string, label: string, endpoint: string}>}=} quickActions
 */

const ClientProfileService = {
  baseUrl: window.CLIENT_PROFILE_API_BASE_URL || null,

  async request(path, options = {}) {
    if (!this.baseUrl) {
      throw new Error("Note: Client profile API is not configured sorry idk how to wire them backends.");
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
      ...options,
    });

    if (!response.ok) {
      let message = "";
      try {
        const body = await response.json();
        message = body?.message || body?.error || "";
      } catch {}
      throw new Error(message || `Request failed (${response.status})`);
    }

    if (response.status === 204) return null;
    return response.json();
  },

  /** @returns {Promise<ClientDashboardResponse>} */
  getDashboard(clientId) {
    return this.request(`/clients/${encodeURIComponent(clientId)}/dashboard`);
  },

  /** @returns {Promise<Object>} */
  sendMessage(endpoint, message) {
    return this.request(endpoint, {
      method: "POST",
      body: JSON.stringify({ message }),
    });
  },

  executeQuickAction(endpoint) {
    return this.request(endpoint, { method: "POST" });
  },
};

const page = document.querySelector(".client-profile__page");
const notice = document.getElementById("client-profile-notice");
const clientId = new URLSearchParams(window.location.search).get("id");
let dashboardData = null;

function readSelectedClient() {
  try {
    const selected = JSON.parse(sessionStorage.getItem("curious.selected-client"));
    if (selected?.id === clientId) return selected;
  } catch {}

  try {
    const users = JSON.parse(localStorage.getItem("curious.managed-users"));
    return Array.isArray(users)
      ? users.find((user) => user?.id === clientId && user.role === "client") || null
      : null;
  } catch {
    return null;
  }
}

const selectedClient = readSelectedClient();

function setNotice(message, state = "loading") {
  if (!notice) return;
  notice.textContent = message;
  notice.className = `client-profile__notice is-${state}`;
  page?.setAttribute("data-state", state);
}

function fallbackText(value) {
  if (typeof value !== "string" || !value.trim()) return "—";
  return value.trim();
}

function renderSelectedClient(client) {
  const name = fallbackText(client.name);
  const email = fallbackText(client.email);
  const phone = fallbackText(client.phone);
  const status = typeof client.status === "string" && client.status.trim()
    ? client.status.trim().charAt(0).toUpperCase() + client.status.trim().slice(1)
    : "Pending API data";
  const initials = name === "—"
    ? "—"
    : name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();

  setText("client-profile-eyebrow", "CLIENT PROFILE");
  setText("client-profile-title", name);
  setText("client-profile-subtitle", "Client information and workspace management.");
  setText("clientName", name);
  setText("clientEmail", email);
  setText("clientPhone", phone);
  setText("clientStatus", status);
  setText("summary-avatar", initials);
  setText("client-picture", initials);

  const picture = document.getElementById("client-picture");
  picture?.setAttribute("aria-label", name === "—" ? "Client avatar" : `Profile picture for ${name}`);
}

function showUnavailableDashboard(message) {
  setNotice(message, "error");
  renderQuickActions(null);

  if (selectedClient) {
    renderSelectedClient(selectedClient);
  } else {
    setText("client-profile-eyebrow", "CLIENT PROFILE");
    setText("client-profile-title", "—");
    setText("client-profile-subtitle", "Pending API data");
    setText("clientName", "—");
    setText("clientEmail", "—");
    setText("clientPhone", "—");
    setText("clientStatus", "Pending API data");
  }

  const emptySections = {
    "projects-header": { title: "Client Projects", subtitle: "All projects under this client." },
    "activity-header": { title: "Recent Activity", subtitle: "Latest updates for this client." },
    "chat-header": { title: "Client Chat", subtitle: "Client conversation." },
    "approvals-header": { title: "Pending Approvals", subtitle: "Items waiting for review." },
    "invoices-header": { title: "Invoices & Payments", subtitle: "Billing history and payment status." },
    "files-header": { title: "Shared Files", subtitle: "Project files and documents." },
    "notes-header": { title: "Internal Notes", subtitle: "Private team notes." },
    "team-header": { title: "Project Team", subtitle: "Members assigned to this client." },
    "information-header": { title: "Client Information", subtitle: "Contact and account details." },
  };

  Object.entries(emptySections).forEach(([id, section]) => renderPanelHeader(id, section));

  if (selectedClient) {
    renderSelectedInformation(selectedClient);
  } else {
    const container = document.getElementById("client-information");
    emptyState(container, "Pending API data");
  }

  renderKpis([]);

  const dataContainers = [
    "client-projects",
    "client-activity",
    "client-chat",
    "client-approvals",
    "client-invoices",
    "client-files",
    "client-notes",
    "client-team",
  ];

  dataContainers.forEach((id) => {
    const container = document.getElementById(id);
    if (container) emptyState(container, "No data available.");
  });
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value == null ? "" : String(value);
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text != null) element.textContent = String(text);
  return element;
}

function emptyState(container, message) {
  // Lists need an <li>; other containers take a <div>.
  const tag = /^(UL|OL)$/.test(container.tagName) ? "li" : "div";
  container.replaceChildren(createElement(tag, "empty-state", message || ""));
}

function renderSelectedInformation(client) {
  const container = document.getElementById("client-information");
  if (!container) return;
  container.replaceChildren();

  const fields = [
    ["Name", fallbackText(client?.name)],
    ["Email", fallbackText(client?.email)],
    ["Phone", fallbackText(client?.phone)],
    ["Status", typeof client?.status === "string" && client.status.trim()
      ? client.status.trim().charAt(0).toUpperCase() + client.status.trim().slice(1)
      : "Pending API data"],
  ];

  fields.forEach(([label, value]) => {
    const row = createElement("div", "client-information-row");
    row.append(createElement("strong", "", label), createElement("p", "", value));
    container.append(row);
  });
}

function renderPanelHeader(containerId, section) {
  const container = document.getElementById(containerId);
  if (!container || !section) return;

  const title = createElement("div", "panel-title");
  const copy = createElement("div");
  if (section.title) copy.append(createElement("h2", "", section.title));
  if (section.subtitle) copy.append(createElement("p", "", section.subtitle));
  title.append(copy);

  container.replaceChildren(title);
  if (section.viewLabel && section.viewHref) {
    const link = createElement("a", "", section.viewLabel);
    link.href = section.viewHref;
    container.append(link);
  }
}

function renderProfile(client) {
  if (!client) return;
  const name = fallbackText(client.name);
  const email = fallbackText(client.email);
  const phone = fallbackText(client.phone);
  const status = typeof client.status === "string" && client.status.trim()
    ? client.status.trim().charAt(0).toUpperCase() + client.status.trim().slice(1)
    : "Pending API data";
  setText("client-profile-title", name);
  setText("client-profile-subtitle", fallbackText(client.subtitle) === "—" ? "Pending API data" : client.subtitle);
  setText("client-profile-eyebrow", fallbackText(client.profileLabel) === "—" ? "CLIENT PROFILE" : client.profileLabel);
  setText("clientName", name);
  setText("clientEmail", email);
  setText("clientPhone", phone);
  setText("clientStatus", status);

  const initials = fallbackText(client.initials) === "—"
    ? (name === "—" ? "—" : name.split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase())
    : client.initials;
  const picture = document.getElementById("client-picture");
  picture.textContent = initials;
  if (client.avatarUrl) {
    picture.style.backgroundImage = `url("${client.avatarUrl}")`;
    picture.style.backgroundSize = "cover";
  }
  picture.setAttribute("aria-label", client.name ? `Profile picture for ${client.name}` : "Client avatar");
  setText("summary-avatar", initials);

  const editButton = document.getElementById("edit-profile-button");
  if (client.editLabel) {
    editButton.textContent = client.editLabel;
    editButton.hidden = false;
    editButton.dataset.endpoint = client.editEndpoint || "";
  }
}

const EMPTY_KPI_LABELS = [
  "Total Projects",
  "Active Projects",
  "Completed Projects",
  "Pending Approvals",
  "Outstanding Balance",
];

function renderEmptyKpis(container) {
  container.replaceChildren();

  EMPTY_KPI_LABELS.forEach((label) => {
    const card = createElement("article", "client-kpi__card");
    card.append(createElement("div"));
    const copy = card.querySelector("div");
    copy.append(createElement("strong", "", "0"));
    copy.append(createElement("p", "", label));
    container.append(card);
  });
}

function renderKpis(kpis) {
  const container = document.getElementById("client-kpis");
  if (!Array.isArray(kpis) || kpis.length === 0) {
    renderEmptyKpis(container);
    return;
  }
  container.replaceChildren();
  kpis.forEach((kpi) => {
    const card = createElement("article", "client-kpi__card");
    if (kpi.icon) card.append(createElement("span", "kpi-icon", kpi.icon));
    const copy = createElement("div");
    copy.append(createElement("strong", "", kpi.value));
    copy.append(createElement("p", "", kpi.label));
    card.append(copy);
    container.append(card);
  });
}

function renderProjects(section) {
  renderPanelHeader("projects-header", section);
  const container = document.getElementById("client-projects");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }

  const head = createElement("div", "project-table__head");
  (section.columns || []).forEach((label) => head.append(createElement("span", "", label)));
  container.append(head);

  section.items.forEach((project) => {
    const row = createElement("div", "project-row");
    const name = createElement("strong", "", project.name);
    const progress = createElement("span");
    const track = createElement("b", "progress-track");
    const fill = createElement("i");
    fill.style.width = `${Math.max(0, Math.min(100, Number(project.progress) || 0))}%`;
    track.append(fill);
    progress.append(track, createElement("em", "", `${project.progress}%`));
    row.append(name, progress, createElement("span", "status-pill", project.status), createElement("span", "deadline", project.deadline));
    container.append(row);
  });
}

function renderActivity(section) {
  renderPanelHeader("activity-header", section);
  const container = document.getElementById("client-activity");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((item) => {
    const row = createElement("div", "activity-item");
    row.append(createElement("span", "activity-icon", item.icon));
    const copy = createElement("div");
    copy.append(createElement("time", "", item.time));
    copy.append(createElement("p", "", item.message));
    row.append(copy);
    container.append(row);
  });
}

function renderChat(section) {
  renderPanelHeader("chat-header", section);
  const container = document.getElementById("client-chat");
  container.replaceChildren();
  if (!Array.isArray(section?.messages) || section.messages.length === 0) {
    emptyState(container, section?.emptyMessage);
  } else {
    section.messages.forEach((message) => {
      const row = createElement("div", `chat-message chat-message--${message.direction === "incoming" ? "in" : "out"}`);
      if (message.direction === "incoming" && message.avatar) row.append(createElement("span", "chat-avatar", message.avatar));
      const copy = createElement("div");
      copy.append(createElement("p", "", message.body));
      copy.append(createElement("time", "", message.time));
      row.append(copy);
      container.append(row);
    });
  }

  const form = document.getElementById("client-chat-form");
  const input = form.querySelector("input");
  const send = form.querySelector("button");
  input.setAttribute("aria-label", section?.inputLabel || "");
  input.placeholder = section?.inputPlaceholder || "";
  send.setAttribute("aria-label", section?.sendLabel || "");
  form.hidden = !section?.endpoint;
  dashboardData.chatEndpoint = section?.endpoint;
}

function renderApprovals(section) {
  renderPanelHeader("approvals-header", section);
  const container = document.getElementById("client-approvals");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((item) => {
    const row = createElement("div", "approval-item");
    const strong = createElement("strong", "", item.title);
    strong.append(createElement("small", "", item.meta));
    const link = createElement("a", "", item.reviewLabel);
    link.href = item.href || "#";
    row.append(strong, link);
    container.append(row);
  });
}

function renderInvoices(section) {
  renderPanelHeader("invoices-header", section);
  const container = document.getElementById("client-invoices");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((invoice) => {
    const row = createElement("div");
    row.append(createElement("strong", "", invoice.number), createElement("b", "", invoice.amount), createElement("span", "status-pill", invoice.status));
    container.append(row);
  });
}

function renderFiles(section) {
  renderPanelHeader("files-header", section);
  const container = document.getElementById("client-files");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((file) => {
    const row = createElement("div");
    if (file.icon) row.append(createElement("span", "file-icon", file.icon));
    const strong = createElement("strong", "", file.name);
    strong.append(createElement("small", "", file.meta));
    const link = createElement("a", "", "↓");
    link.href = file.downloadUrl;
    link.setAttribute("download", "");
    row.append(strong, link);
    container.append(row);
  });
}

function renderNotes(section) {
  renderPanelHeader("notes-header", section);
  const container = document.getElementById("client-notes");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((note) => container.append(createElement("li", "", note)));
}

function renderTeam(section) {
  renderPanelHeader("team-header", section);
  const container = document.getElementById("client-team");
  container.replaceChildren();
  if (!Array.isArray(section?.items) || section.items.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.items.forEach((member) => {
    const row = createElement("div");
    row.append(createElement("span", "team-avatar", member.initials));
    const strong = createElement("strong", "", member.name);
    strong.append(createElement("small", "", member.role));
    row.append(strong);
    container.append(row);
  });
}

function renderInformation(section) {
  renderPanelHeader("information-header", section);
  const container = document.getElementById("client-information");
  container.replaceChildren();
  if (!Array.isArray(section?.groups) || section.groups.length === 0) {
    emptyState(container, section?.emptyMessage);
    return;
  }
  section.groups.forEach((group) => {
    group.forEach((field) => {
      const fieldRow = createElement("div", "client-information-row");
      fieldRow.append(createElement("strong", "", field.label), createElement("p", "", field.value));
      container.append(fieldRow);
    });
  });
}

function renderQuickActions(actions) {
  const button = document.getElementById("client-quick-action-button");
  const menu = document.getElementById("quick-action-menu");
  menu.replaceChildren();
  button.hidden = false;
  button.replaceChildren(document.createTextNode(actions?.label || "Quick Actions"));
  button.append(createElement("span", "", "⌄"));
  const availableActions = Array.isArray(actions?.actions)
    ? actions.actions.filter((action) =>
        action
        && typeof action.label === "string"
        && action.label.trim()
        && typeof action.endpoint === "string"
        && action.endpoint.trim(),
      )
    : [];

  if (availableActions.length === 0) {
    menu.append(createElement("div", "quick-action-empty", "No quick actions available."));
    return;
  }

  availableActions.forEach((action) => {
    const item = createElement("button", "", action.label);
    item.type = "button";
    item.role = "menuitem";
    item.dataset.endpoint = action.endpoint.trim();
    menu.append(item);
  });
}

function renderDashboard(data) {
  dashboardData = data;
  const apiClient = data.client && typeof data.client === "object" ? data.client : {};
  const effectiveClient = selectedClient
    ? {
        ...selectedClient,
        ...Object.fromEntries(
          Object.entries(apiClient).filter(([, value]) =>
            value !== undefined && value !== null && String(value).trim() !== "",
          ),
        ),
      }
    : apiClient;
  renderProfile(effectiveClient);
  renderKpis(data.kpis);
  renderProjects(data.projects);
  renderActivity(data.activity);
  renderChat(data.chat);
  renderApprovals(data.approvals);
  renderInvoices(data.invoices);
  renderFiles(data.files);
  renderNotes(data.notes);
  renderTeam(data.team);
  if (selectedClient) {
    const selectedFields = [
      { label: "Name", value: fallbackText(effectiveClient.name) },
      { label: "Email", value: fallbackText(effectiveClient.email) },
      { label: "Phone", value: fallbackText(effectiveClient.phone) },
      { label: "Status", value: typeof effectiveClient.status === "string" && effectiveClient.status.trim()
        ? effectiveClient.status.trim().charAt(0).toUpperCase() + effectiveClient.status.trim().slice(1)
        : "Pending API data" },
    ];
    const apiInformation = data.information && typeof data.information === "object"
      ? data.information
      : {};
    renderInformation({
      ...apiInformation,
      groups: [
        selectedFields,
        ...(Array.isArray(apiInformation.groups) ? apiInformation.groups : []),
      ],
    });
  } else {
    renderInformation(data.information);
  }
  renderQuickActions(data.quickActions);
  setNotice("", "ready");
}

async function loadDashboard() {
  if (!clientId) {
    showUnavailableDashboard("A client id is required.");
    return;
  }
  if (selectedClient) {
    renderSelectedClient(selectedClient);
  }
  setNotice("Loading client profile...", "loading");
  try {
    const data = await ClientProfileService.getDashboard(clientId);
    if (!data || typeof data !== "object") throw new Error("The client profile response was empty.");
    renderDashboard(data);
  } catch (error) {
    showUnavailableDashboard(error instanceof Error ? error.message : "Unable to load client profile.");
  }
}

const quickActionButton = document.getElementById("client-quick-action-button");
const quickActionMenu = document.getElementById("quick-action-menu");
const editProfileButton = document.getElementById("edit-profile-button");
quickActionButton?.addEventListener("click", () => {
  quickActionMenu.hidden = !quickActionMenu.hidden;
  quickActionButton.setAttribute("aria-expanded", String(!quickActionMenu.hidden));
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".client-profile__quick-action")) {
    quickActionMenu.hidden = true;
    quickActionButton.setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    quickActionMenu.hidden = true;
    quickActionButton.setAttribute("aria-expanded", "false");
  }
});
quickActionMenu?.addEventListener("click", async (event) => {
  const action = event.target.closest("[data-endpoint]");
  if (!action) return;
  try {
    await ClientProfileService.executeQuickAction(action.dataset.endpoint);
  } catch (error) {
    setNotice(error instanceof Error ? error.message : "Unable to execute action.", "error");
  }
  quickActionMenu.hidden = true;
  quickActionButton.setAttribute("aria-expanded", "false");
});

editProfileButton?.addEventListener("click", async () => {
  const endpoint = editProfileButton.dataset.endpoint;
  if (!endpoint) return;
  try {
    await ClientProfileService.executeQuickAction(endpoint);
  } catch (error) {
    setNotice(error instanceof Error ? error.message : "Unable to open profile editor.", "error");
  }
});

const chatForm = document.getElementById("client-chat-form");
chatForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = chatForm.querySelector("input");
  const message = input.value.trim();
  if (!message || !dashboardData?.chatEndpoint) return;
  try {
    await ClientProfileService.sendMessage(dashboardData.chatEndpoint, message);
    await loadDashboard();
  } catch (error) {
    setNotice(error instanceof Error ? error.message : "Unable to send message.", "error");
  }
});

loadDashboard();
