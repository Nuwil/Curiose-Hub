// Approval Station (client): review submitted deliverables, project by project.
//
// Sources: projects come from ClientProjects (js/client-projects-store.js), approvals from
// localStorage "curiose.approvals". While the design is in preview, the shared mock data in
// js/mock/client-projects.mock.js (CURIOSE_MOCK_PROJECTS / CURIOSE_MOCK_APPROVALS) is merged
// in memory, exactly as on the Dashboard and My Projects. Remove that <script> tag from
// approvals.html to turn it off.
//
// Links: approvals.html?project=<project id or name>#<approval id> opens that project's list
// with the item selected. Both parts are optional.
//
// Contract (localStorage "curiose.approvals"), shared with dashboard.js and sidebar.js:
//   {
//     id, title, project,               // project = a project name from curiose.projects
//     area,                             // page or component label, e.g. "Homepage · Hero"
//     version,                          // 1, 2, "v3"…
//     status,                           // draft | pending-review | changes-requested | resubmitted | approved
//     submittedAt, decidedAt,           // ISO date strings
//     submittedBy, description,         // optional: who sent it, notes from the team
//     previewUrl,                       // optional: image of the submitted version
//     feedback,                         // optional: the client's last change request
//     history: [{ type, at, version, by, note, attachment: { name, url } }]
//   }
//   history.type: submitted | resubmitted | changes-requested | approved
//
// Draft-design stage: Approve, Request changes and the attachment field are static.
// Project, status, search and item selection are real navigation and do work.
(() => {
  const user = Auth.user();
  const root = document.querySelector("[data-approvals-app]");
  if (!user || !root) return;

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const norm = (value) => String(value ?? "").trim().toLowerCase();
  const readList = (key) => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  };
  const toDate = (value) => {
    const date = new Date(String(value ?? ""));
    return Number.isNaN(date.getTime()) ? null : date;
  };
  // Only http(s), same-site paths and inline images may be used as preview/attachment URLs.
  const safeUrl = (value) => {
    if (typeof value !== "string" || !value.trim()) return "";
    if (/^data:image\//i.test(value)) return value;
    try {
      const url = new URL(value, location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  };
  const versionLabel = (version) =>
    version === undefined || version === null || version === "" ? "" : `v${String(version).replace(/^v/i, "")}`;

  const dateFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
  const timeFormat = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const DAY = 86_400_000;
  const whenShort = (value) => {
    const date = toDate(value);
    if (!date) return "";
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    const offset = Math.round((day - today) / DAY);
    if (offset >= -6 && offset <= 0) {
      const text = relative.format(offset, "day");
      return text.charAt(0).toUpperCase() + text.slice(1);
    }
    return dateFormat.format(date);
  };

  const ICON = {
    approvals: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 13l2 2 4-4"/></svg>',
    upload: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 12a8.5 8.5 0 0 1-15.2 5.2M3.5 12A8.5 8.5 0 0 1 18.7 6.8"/><path d="M18.5 3v4h-4M5.5 21v-4h4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    message: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/><path d="M8.5 10.5h7M8.5 14h4"/></svg>',
    paperclip: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.3 3.3 0 0 1 4.7 4.7l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m15 18-6-6 6-6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>',
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    folder: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/></svg>',
    chevronDown: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.4-4.4"/></svg>',
  };

  const STATUS = {
    "pending-review": { label: "Pending review", badge: "warning" },
    resubmitted: { label: "Resubmitted", badge: "sky" },
    "changes-requested": { label: "Changes requested", badge: "info" },
    approved: { label: "Approved", badge: "success" },
  };
  const VIEWS = [
    { id: "pending", label: "Pending review", statuses: ["pending-review", "resubmitted"] },
    { id: "changes", label: "Changes requested", statuses: ["changes-requested"] },
    { id: "approved", label: "Approved", statuses: ["approved"] },
    { id: "all", label: "All submissions", statuses: Object.keys(STATUS) },
  ];
  // Mascot art for empty states: file name -> intrinsic size (sized by height in CSS)
  const MASCOTS = { "pink-clipboard": [656, 852], "purple-laptop": [680, 788], "green-question": [616, 884], "mascots-portal": [1152, 588] };
  const mascotImg = (name, extra = "") =>
    `<img src="../../assets/${name}.png" alt="" width="${MASCOTS[name][0]}" height="${MASCOTS[name][1]}"${extra}>`;

  const EMPTY = {
    pending: ["You're all caught up", "When the team sends work for your review, it will appear here.", "pink-clipboard"],
    changes: ["No open change requests", "Items you send back to the team will wait here until they're resubmitted.", "purple-laptop"],
    approved: ["Nothing approved yet", "Deliverables you approve will be kept here for reference.", "mascots-portal"],
    all: ["No submissions yet", "Your project team hasn't submitted anything for review.", "purple-laptop"],
  };

  // ---- Data: only this client's projects (real + preview), only reviewable statuses ----
  const projects = ClientProjects.list(user)
    .filter((project) => typeof project.name === "string")
    .sort((a, b) => a.name.localeCompare(b.name));
  const projectKey = new Map(projects.map((project) => [norm(project.name), project.name]));
  const projectById = new Map(projects.map((project) => [String(project.id), norm(project.name)]));
  const usesPreview = ClientProjects.usesPreviewData();
  const items = [...readList("curiose.approvals"), ...(Array.isArray(window.CURIOSE_MOCK_APPROVALS) ? window.CURIOSE_MOCK_APPROVALS : [])]
    .filter((item) => item && typeof item.title === "string" && STATUS[item.status])
    .map((item) => ({ ...item, project: projectById.get(String(item.projectId)) ?? item.project }))
    .filter((item) => projectKey.has(norm(item.project)))
    .map((item, index) => ({ ...item, id: String(item.id ?? `approval-${index}`), projectName: projectKey.get(norm(item.project)) }));

  // Same "Preview data" badge as My Projects and Files.
  if (usesPreview) {
    document.querySelector(".approvals-main .page-header h1")?.insertAdjacentHTML("beforeend", ` ${ProjectUI.previewBadge()}`);
  }

  const state = { project: "all", view: "pending", q: "", selectedId: null, detailOpen: false };
  const narrow = matchMedia("(max-width: 1023px)");

  // Links from My Projects / a project page: ?project=<id or name> preselects that project.
  const params = new URLSearchParams(location.search);
  const projectParam = params.get("project");
  if (projectParam) {
    const key = projectById.get(projectParam) ?? norm(projectParam);
    if (projectKey.has(key)) state.project = key;
  }

  // Deep link (dashboard, project page): #<id> opens that item in its view.
  const linked = items.find((item) => item.id === decodeURIComponent(location.hash.slice(1)));
  if (linked) {
    if (state.project !== "all" && norm(linked.project) !== state.project) state.project = "all";
    state.view = VIEWS.find((view) => view.id !== "all" && view.statuses.includes(linked.status))?.id ?? "all";
    state.selectedId = linked.id;
    state.detailOpen = true;
  }

  const inProject = (item) => state.project === "all" || norm(item.project) === state.project;
  const inView = (item, viewId = state.view) => VIEWS.find((view) => view.id === viewId).statuses.includes(item.status);
  const matchesSearch = (item) =>
    !state.q || [item.title, item.area, item.projectName].some((text) => norm(text).includes(state.q));
  const visibleItems = () =>
    items
      .filter((item) => inProject(item) && inView(item) && matchesSearch(item))
      .sort((a, b) => {
        const order = String(a.submittedAt ?? "").localeCompare(String(b.submittedAt ?? ""));
        return state.view === "pending" ? order : -order; // pending: longest-waiting first
      });
  const pendingIn = (key) =>
    items.filter((item) => (key === "all" || norm(item.project) === key) && inView(item, "pending")).length;

  // ---- No projects at all: one honest empty state, no board ----
  if (!projects.length) {
    root.innerHTML = `
      <section class="card approvals-empty">
        <div class="empty-panel">
          ${mascotImg("pink-clipboard")}
          <h3>No projects yet</h3>
          <p>Once a project is set up for you, its submissions will be reviewed here.</p>
        </div>
      </section>`;
    return;
  }

  function pickerMarkup(id, label, icon, extraClass = "") {
    return `
        <div class="approval-picker ${extraClass}" data-picker="${id}">
          <span class="sr-only" id="approval-${id}-label">${label}</span>
          <button type="button" class="approval-picker__button" aria-haspopup="listbox" aria-expanded="false"
                  aria-labelledby="approval-${id}-label approval-${id}-value" data-picker-button>
            ${icon}
            <span class="approval-picker__value" id="approval-${id}-value" data-picker-value></span>
            <span class="approval-picker__chevron">${ICON.chevronDown}</span>
          </button>
          <ul class="approval-picker__list" role="listbox" tabindex="-1" aria-labelledby="approval-${id}-label" hidden data-picker-list></ul>
        </div>`;
  }

  root.innerHTML = `
    <section class="approval-toolbar" aria-label="Filter submissions">
      <div class="approval-toolbar__filters">
        ${pickerMarkup("project", "Project", ICON.folder)}
        <span class="approval-toolbar__divider" aria-hidden="true"></span>
        <div class="approval-views" role="group" aria-label="Status" data-approval-views></div>
        <!-- Phones: the status tabs become this dropdown (same component as Project) -->
        ${pickerMarkup("status", "Status", ICON.filter, "approval-picker--status")}
      </div>
      <div class="approval-toolbar__tools">
        <label class="approval-search">
          <span class="sr-only">Search submissions</span>
          ${ICON.search}
          <input type="search" placeholder="Search submissions" autocomplete="off" spellcheck="false" data-approval-search>
        </label>
      </div>
    </section>
    <p class="sr-only" role="status" aria-live="polite" data-approval-live></p>
    <div class="approval-layout" data-approval-body>
      <section class="approval-list card" aria-label="Submissions" data-approval-list></section>
      <div class="approval-detail" data-approval-detail></div>
    </div>`;

  const $ = (selector) => root.querySelector(selector);
  const viewsEl = $("[data-approval-views]");
  const searchInput = $("[data-approval-search]");
  const liveEl = $("[data-approval-live]");
  const bodyEl = $("[data-approval-body]");
  const listEl = $("[data-approval-list]");
  const detailEl = $("[data-approval-detail]");

  // ---- Dropdown: custom listbox, because a native <select> popup can't be styled.
  // Used for Project, and for Status on phones. options() returns [{ key, name, count, tone }].
  function createPicker(el, { options, current, choose }) {
    const id = el.dataset.picker;
    const button = el.querySelector("[data-picker-button]");
    const value = el.querySelector("[data-picker-value]");
    const list = el.querySelector("[data-picker-list]");
    let opts = [];
    let active = 0;

    function render() {
      opts = options();
      const selectedKey = current();
      value.textContent = (opts.find((option) => option.key === selectedKey) ?? opts[0]).name;
      list.innerHTML = opts
        .map((option, index) => {
          const selected = option.key === selectedKey;
          const count = option.count
            ? `<span class="approval-picker__count${option.tone ? ` approval-picker__count--${option.tone}` : ""}">${option.count}${option.tone === "warning" ? '<span class="sr-only"> pending</span>' : ""}</span>`
            : "";
          return `
          <li role="option" id="approval-${id}-option-${index}" class="approval-picker__option" data-option="${index}" aria-selected="${selected}">
            <span class="approval-picker__check">${selected ? ICON.check : ""}</span>
            <span class="approval-picker__name">${esc(option.name)}</span>
            ${count}
          </li>`;
        })
        .join("");
    }

    function setActive(index) {
      active = (index + opts.length) % opts.length;
      list.querySelectorAll("[data-option]").forEach((option, i) => option.classList.toggle("is-active", i === active));
      list.setAttribute("aria-activedescendant", `approval-${id}-option-${active}`);
      list.querySelector(`[data-option="${active}"]`)?.scrollIntoView({ block: "nearest" });
    }

    function open() {
      list.hidden = false;
      button.setAttribute("aria-expanded", "true");
      setActive(Math.max(0, opts.findIndex((option) => option.key === current())));
      list.focus();
    }

    function close({ focusButton = true } = {}) {
      if (list.hidden) return;
      list.hidden = true;
      button.setAttribute("aria-expanded", "false");
      if (focusButton) button.focus();
    }

    function pick(index) {
      close();
      choose(opts[index].key);
    }

    button.addEventListener("click", () => (list.hidden ? open() : close()));
    button.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        open();
      }
    });
    list.addEventListener("click", (event) => {
      const option = event.target.closest("[data-option]");
      if (option) pick(Number(option.dataset.option));
    });
    list.addEventListener("pointermove", (event) => {
      const option = event.target.closest("[data-option]");
      if (option && Number(option.dataset.option) !== active) setActive(Number(option.dataset.option));
    });
    list.addEventListener("keydown", (event) => {
      const moves = { ArrowDown: 1, ArrowUp: -1 };
      if (event.key in moves) setActive(active + moves[event.key]);
      else if (event.key === "Home") setActive(0);
      else if (event.key === "End") setActive(opts.length - 1);
      else if (event.key === "Enter" || event.key === " ") pick(active);
      else if (event.key === "Escape") close();
      else if (event.key === "Tab") return close({ focusButton: false });
      else return;
      event.preventDefault();
    });
    document.addEventListener("pointerdown", (event) => {
      if (!el.contains(event.target)) close({ focusButton: false });
    });

    return { render };
  }

  const viewCount = (viewId) => items.filter((item) => inProject(item) && matchesSearch(item) && inView(item, viewId)).length;

  const projectPicker = createPicker($('[data-picker="project"]'), {
    options: () => [
      { key: "all", name: "All projects" },
      ...projects.map((project) => ({ key: norm(project.name), name: project.name })),
    ].map((option) => ({ ...option, count: pendingIn(option.key), tone: "warning" })),
    current: () => state.project,
    choose: (key) => {
      state.project = key;
      state.detailOpen = false;
      render();
      syncUrl();
    },
  });

  const statusPicker = createPicker($('[data-picker="status"]'), {
    options: () => VIEWS.map((view) => ({ key: view.id, name: view.label, count: viewCount(view.id) })),
    current: () => state.view,
    choose: (key) => {
      state.view = key;
      state.detailOpen = false;
      render();
    },
  });

  // ---- Status views: segmented control, counts follow the project + search ----
  function renderViews() {
    viewsEl.innerHTML = VIEWS.map((view) => {
      const count = viewCount(view.id);
      return `
        <button type="button" class="approval-view-btn" data-view="${view.id}" aria-pressed="${state.view === view.id}">
          <span class="approval-view-btn__label">${view.label}</span>
          <span class="approval-view-btn__count">${count}</span>
        </button>`;
    }).join("");
  }

  function statusBadge(status) {
    const meta = STATUS[status];
    return `<span class="badge badge--${meta.badge}">${meta.label}</span>`;
  }

  // ---- List ----
  function renderList(list) {
    const viewLabel = VIEWS.find((view) => view.id === state.view).label;
    const header = `
      <header class="approval-list__header">
        <h2>${viewLabel}</h2>
        <span class="approval-list__count">${list.length} ${list.length === 1 ? "item" : "items"}</span>
      </header>`;
    if (!list.length) {
      const [title, text, mascot] = state.q
        ? ["No matching submissions", "Try a different search, project or status.", "green-question"]
        : EMPTY[state.view];
      listEl.innerHTML = `
        ${header}
        <div class="empty-panel approval-list__empty">
          ${mascotImg(mascot)}
          <h3>${title}</h3>
          <p>${text}</p>
        </div>`;
      return;
    }
    listEl.innerHTML = `
      ${header}
      <ul class="approval-list__items">
        ${list
          .map((item) => {
            const selected = item.id === state.selectedId;
            const context = [state.project === "all" ? item.projectName : "", item.area].filter(Boolean).map(esc).join(" · ");
            return `
              <li>
                <button type="button" class="approval-item" data-item="${esc(item.id)}" ${selected ? 'aria-current="true"' : ""}>
                  <span class="approval-item__main">
                    <span class="approval-item__title">${esc(item.title)}</span>
                    ${context ? `<span class="approval-item__context">${context}</span>` : ""}
                    <span class="approval-item__meta">
                      ${statusBadge(item.status)}
                      ${versionLabel(item.version) ? `<span class="approval-version">${esc(versionLabel(item.version))}</span>` : ""}
                      ${whenShort(item.submittedAt) ? `<span class="approval-item__date">${esc(whenShort(item.submittedAt))}</span>` : ""}
                    </span>
                  </span>
                  <span class="approval-item__chevron">${ICON.chevron}</span>
                </button>
              </li>`;
          })
          .join("")}
      </ul>`;
  }

  // ---- History: stored timeline, or derived from submittedAt / decidedAt ----
  function historyOf(item) {
    const stored = Array.isArray(item.history) ? item.history.filter((entry) => entry && toDate(entry.at)) : [];
    const entries = stored.length
      ? stored
      : [
          toDate(item.submittedAt) && {
            type: item.status === "resubmitted" ? "resubmitted" : "submitted",
            at: item.submittedAt,
            version: item.version,
            by: item.submittedBy,
          },
          toDate(item.decidedAt) &&
            ["approved", "changes-requested"].includes(item.status) && {
              type: item.status,
              at: item.decidedAt,
              version: item.version,
              note: item.status === "changes-requested" ? item.feedback : "",
            },
        ].filter(Boolean);
    return entries.sort((a, b) => toDate(b.at) - toDate(a.at));
  }

  const EVENT = {
    submitted: { icon: ICON.upload, tone: "neutral", text: (e) => `${versionLabel(e.version) ? `Version ${versionLabel(e.version).slice(1)}` : "Item"} submitted` },
    resubmitted: { icon: ICON.refresh, tone: "sky", text: (e) => `${versionLabel(e.version) ? `Version ${versionLabel(e.version).slice(1)}` : "Item"} resubmitted` },
    "changes-requested": { icon: ICON.message, tone: "info", text: () => "Changes requested" },
    approved: { icon: ICON.check, tone: "success", text: () => "Approved" },
  };

  function historyHTML(item) {
    const entries = historyOf(item).filter((entry) => EVENT[entry.type]);
    if (!entries.length) return `<p class="approval-history__empty">No activity recorded yet.</p>`;
    return `
      <ol class="approval-history">
        ${entries
          .map((entry) => {
            const event = EVENT[entry.type];
            const date = toDate(entry.at);
            const by = entry.by ? esc(entry.by) : entry.type === "approved" || entry.type === "changes-requested" ? "You" : "";
            const link = entry.attachment && typeof entry.attachment.name === "string" ? safeUrl(entry.attachment.url) : "";
            return `
              <li class="approval-history__entry approval-history__entry--${event.tone}">
                <span class="approval-history__icon">${event.icon}</span>
                <div class="approval-history__body">
                  <p class="approval-history__title">${esc(event.text(entry))}</p>
                  <p class="approval-history__meta">${[by, `<time datetime="${esc(date.toISOString())}">${esc(timeFormat.format(date))}</time>`].filter(Boolean).join(" · ")}</p>
                  ${entry.note ? `<blockquote class="approval-history__note">${esc(entry.note)}</blockquote>` : ""}
                  ${
                    entry.attachment && typeof entry.attachment.name === "string"
                      ? link
                        ? `<a class="approval-attachment" href="${esc(link)}" target="_blank" rel="noopener">${ICON.paperclip}<span>${esc(entry.attachment.name)}</span></a>`
                        : `<span class="approval-attachment">${ICON.paperclip}<span>${esc(entry.attachment.name)}</span></span>`
                      : ""
                  }
                </div>
              </li>`;
          })
          .join("")}
      </ol>`;
  }

  // What the client can do depends on the status.
  function decisionHTML(item) {
    if (item.status === "changes-requested") {
      const date = toDate(item.decidedAt);
      return `
        <div class="approval-callout approval-callout--info">
          ${ICON.message}
          <p><strong>You requested changes${date ? ` on ${esc(dateFormat.format(date))}` : ""}.</strong> The team is working on a new version. It will come back to Pending review when it's ready.</p>
        </div>`;
    }
    if (item.status === "approved") {
      const date = toDate(item.decidedAt);
      return `
        <div class="approval-callout approval-callout--success">
          ${ICON.check}
          <p><strong>Approved${date ? ` on ${esc(dateFormat.format(date))}` : ""}.</strong> No further action is needed.</p>
        </div>`;
    }
    const id = esc(item.id);
    return `
      <section class="approval-decision" aria-labelledby="decision-title-${id}">
        <h3 class="approval-section-title" id="decision-title-${id}">Your decision</h3>
        <div class="field">
          <label class="field__label" for="feedback-${id}">Feedback <span class="approval-required">Required to request changes</span></label>
          <textarea id="feedback-${id}" rows="4" aria-describedby="feedback-hint-${id}"
                    placeholder="Describe what should change on this ${item.area ? "page or component" : "item"}."></textarea>
          <p class="approval-hint" id="feedback-hint-${id}">Be as specific as you can, for example which section, text or image to change.</p>
        </div>
        <label class="approval-upload" for="attachment-${id}">
          <span class="approval-upload__icon">${ICON.paperclip}</span>
          <span class="approval-upload__copy">
            <strong>Attach a file</strong>
            <span>Optional. A screenshot or reference helps the team.</span>
          </span>
          <input type="file" id="attachment-${id}" class="approval-upload__input">
        </label>
        <div class="approval-decision__actions">
          <button type="button" class="btn btn--secondary">${ICON.message}<span>Request changes</span></button>
          <button type="button" class="btn btn--primary">${ICON.check}<span>Approve</span></button>
        </div>
      </section>`;
  }

  // ---- Detail ----
  function renderDetail(item) {
    if (!item) {
      detailEl.innerHTML = `
        <div class="approval-detail__placeholder">
          <span class="approval-detail__placeholder-icon">${ICON.approvals}</span>
          <p>Select an item to see its preview, details and history.</p>
        </div>`;
      return;
    }

    const src = safeUrl(item.previewUrl);
    const submitted = toDate(item.submittedAt);
    const version = versionLabel(item.version);
    detailEl.innerHTML = `
      <article class="approval-view" aria-labelledby="approval-view-title">
        <button type="button" class="btn btn--ghost btn--sm approval-view__back" data-back>${ICON.back}<span>All items</span></button>

        <header class="approval-view__header">
          <p class="approval-view__context">
            <span>${esc(item.projectName)}</span>
            ${item.area ? `<span aria-hidden="true">/</span><span>${esc(item.area)}</span>` : ""}
          </p>
          <h2 id="approval-view-title" tabindex="-1">${esc(item.title)}</h2>
          <div class="approval-view__meta">
            ${statusBadge(item.status)}
            ${version ? `<span class="approval-version">${esc(version)}</span>` : ""}
            ${
              submitted
                ? `<span class="approval-view__submitted">Submitted <time datetime="${esc(submitted.toISOString())}">${esc(dateFormat.format(submitted))}</time>${item.submittedBy ? ` by ${esc(item.submittedBy)}` : ""}</span>`
                : ""
            }
          </div>
        </header>

        ${
          // Only when the team attached a preview: the image as uploaded, no frame.
          // Clicking it opens the full-size file in a new tab.
          src
            ? `<a class="approval-preview" href="${esc(src)}" target="_blank" rel="noopener" title="Open full size">
                 <img src="${esc(src)}" alt="Preview of ${esc(item.title)}${version ? `, ${esc(version)}` : ""}">
               </a>`
            : ""
        }

        ${
          item.description
            ? `<section class="approval-notes">
                 <h3 class="approval-section-title">Notes from the team</h3>
                 <p>${esc(item.description)}</p>
               </section>`
            : ""
        }

        ${decisionHTML(item)}

        <section class="approval-history-wrap" aria-labelledby="history-title">
          <h3 class="approval-section-title" id="history-title">Revision and decision history</h3>
          ${historyHTML(item)}
        </section>
      </article>`;
  }

  function render({ focusDetail = false } = {}) {
    const list = visibleItems();
    // Keep the selection inside the current filter; on wide screens open the first item.
    if (!list.some((item) => item.id === state.selectedId)) {
      state.selectedId = narrow.matches ? null : list[0]?.id ?? null;
      if (narrow.matches) state.detailOpen = false;
    }
    const selected = list.find((item) => item.id === state.selectedId) ?? null;

    projectPicker.render();
    statusPicker.render();
    renderViews();
    renderList(list);
    renderDetail(selected);
    bodyEl.classList.toggle("is-empty", !list.length);
    bodyEl.classList.toggle("is-detail-open", Boolean(selected && state.detailOpen));
    liveEl.textContent = `${list.length} ${list.length === 1 ? "submission" : "submissions"} shown`;

    if (focusDetail) $("#approval-view-title")?.focus({ preventScroll: false });
  }

  // ---- Events ----
  viewsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    state.view = button.dataset.view;
    state.detailOpen = false;
    render();
    $(`[data-view="${state.view}"]`)?.focus();
  });

  const syncUrl = () => {
    const url = new URL(location.href);
    const project = projects.find((p) => norm(p.name) === state.project);
    if (project) url.searchParams.set("project", project.id ?? project.name);
    else url.searchParams.delete("project");
    url.hash = state.selectedId ? encodeURIComponent(state.selectedId) : "";
    history.replaceState(null, "", url);
  };

  searchInput.addEventListener("input", () => {
    state.q = norm(searchInput.value);
    state.detailOpen = false;
    render();
  });

  listEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-item]");
    if (!button) return;
    state.selectedId = button.dataset.item;
    state.detailOpen = true;
    render({ focusDetail: narrow.matches });
    syncUrl();
  });

  detailEl.addEventListener("click", (event) => {
    if (!event.target.closest("[data-back]")) return;
    const id = state.selectedId;
    state.detailOpen = false;
    render();
    root.querySelector(`[data-item="${CSS.escape(id ?? "")}"]`)?.focus();
  });

  narrow.addEventListener("change", () => render());

  render({ focusDetail: Boolean(linked) && narrow.matches });
})();
