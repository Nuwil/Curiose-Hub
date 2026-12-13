// My Projects (client portal): Linear-style project list.
// Views (Active / Needs you / Completed / All), search, filter chips, display options
// (list or board, group by, order by). Filters live in the URL so a view can be bookmarked
// or shared; layout preferences are remembered per browser.
(() => {
  const user = Auth.user();
  const main = document.querySelector("main[data-my-projects]");
  if (!user || !main) return;

  const { esc, ICON } = ProjectUI;
  const { STATUS, HEALTH, STAGES } = ClientProjects;
  const projects = ClientProjects.list(user);

  // ---------- State ----------
  const VIEWS = {
    active: { label: "Active", test: (p) => p.status !== "completed" },
    attention: {
      label: "Needs you",
      test: (p) => p.status !== "completed" && (p.needsReview > 0 || ["at-risk", "off-track"].includes(p.health)),
    },
    completed: { label: "Completed", test: (p) => p.status === "completed" },
    all: { label: "All", test: () => true },
  };
  const DUE = {
    overdue: { label: "Overdue", test: (p) => p.end && p.status !== "completed" && ProjectUI.daysFromToday(p.end) < 0 },
    week: { label: "Due in 7 days", test: (p) => p.end && p.status !== "completed" && ProjectUI.daysFromToday(p.end) >= 0 && ProjectUI.daysFromToday(p.end) <= 7 },
    month: { label: "Due in 30 days", test: (p) => p.end && p.status !== "completed" && ProjectUI.daysFromToday(p.end) >= 0 && ProjectUI.daysFromToday(p.end) <= 30 },
    none: { label: "No target date", test: (p) => !p.end },
  };
  const leads = [...new Set(projects.map((p) => p.lead?.name).filter(Boolean))].sort();
  const stagesInUse = STAGES.filter((stage) => projects.some((p) => p.stage === stage));

  const FACETS = {
    status: {
      label: "Status", icon: ICON.layers,
      options: () => Object.entries(STATUS).map(([value, info]) => ({ value, label: info.label, swatch: `badge--${info.tone}` })),
      test: (p, values) => values.has(p.status),
    },
    health: {
      label: "Health", icon: ICON.pulse,
      options: () => Object.entries(HEALTH).map(([value, info]) => ({ value, label: info.label, swatch: `cp-health--${info.tone}` })),
      test: (p, values) => values.has(p.health),
    },
    stage: {
      label: "Stage", icon: ICON.flag,
      options: () => stagesInUse.map((stage) => ({ value: stage, label: stage })),
      test: (p, values) => values.has(p.stage),
    },
    lead: {
      label: "Project lead", icon: ICON.user,
      options: () => leads.map((name) => ({ value: name, label: name, person: { name } })),
      test: (p, values) => values.has(p.lead?.name),
    },
    due: {
      label: "Target date", icon: ICON.calendar,
      options: () => Object.entries(DUE).map(([value, info]) => ({ value, label: info.label })),
      test: (p, values) => [...values].some((value) => DUE[value]?.test(p)),
    },
  };

  const GROUPS = {
    status: { label: "Status", key: (p) => p.status, title: (k) => STATUS[k]?.label, order: (k) => STATUS[k]?.order ?? 9 },
    health: { label: "Health", key: (p) => p.health ?? "none", title: (k) => HEALTH[k]?.label ?? "No update yet", order: (k) => HEALTH[k]?.order ?? 9 },
    stage: { label: "Stage", key: (p) => p.stage ?? "none", title: (k) => (k === "none" ? "No stage" : k), order: (k) => (STAGES.includes(k) ? STAGES.indexOf(k) : 99) },
    lead: { label: "Project lead", key: (p) => p.lead?.name ?? "none", title: (k) => (k === "none" ? "No lead" : k), order: (k) => (k === "none" ? "~" : k) },
    none: { label: "No grouping", key: () => "all", title: () => "", order: () => 0 },
  };
  const ORDERS = {
    due: { label: "Target date", compare: (a, b) => (a.end ?? Infinity) - (b.end ?? Infinity) },
    progress: { label: "Progress", compare: (a, b) => (b.progress ?? -1) - (a.progress ?? -1) },
    updated: { label: "Last updated", compare: (a, b) => (b.updated ?? 0) - (a.updated ?? 0) },
    name: { label: "Name", compare: (a, b) => a.name.localeCompare(b.name) },
  };

  const PREFS_KEY = "curiose.myProjects.display";
  const DEFAULT_DISPLAY = { layout: "list", group: "status", order: "due" };
  const display = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PREFS_KEY)) ?? {};
      return {
        layout: ["list", "board"].includes(saved.layout) ? saved.layout : DEFAULT_DISPLAY.layout,
        group: GROUPS[saved.group] ? saved.group : DEFAULT_DISPLAY.group,
        order: ORDERS[saved.order] ? saved.order : DEFAULT_DISPLAY.order,
      };
    } catch {
      return { ...DEFAULT_DISPLAY };
    }
  })();
  const saveDisplay = () => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(display)); } catch {}
  };

  const params = new URLSearchParams(location.search);
  const state = {
    view: VIEWS[params.get("view")] ? params.get("view") : "active",
    q: params.get("q") ?? "",
    filters: Object.fromEntries(
      Object.keys(FACETS).map((facet) => [facet, new Set((params.get(facet) ?? "").split(",").filter(Boolean))]),
    ),
    collapsed: new Set(),
  };

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.view !== "active") next.set("view", state.view);
    if (state.q.trim()) next.set("q", state.q.trim());
    for (const [facet, values] of Object.entries(state.filters)) if (values.size) next.set(facet, [...values].join(","));
    const query = next.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  }

  // ---------- Derivations ----------
  const matchesQuery = (p) => {
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    return [p.name, p.summary, p.stage, p.lead?.name, ...p.team.map((m) => m.name)].some((text) => String(text ?? "").toLowerCase().includes(q));
  };
  const matchesFilters = (p, except) =>
    Object.entries(state.filters).every(([facet, values]) => facet === except || !values.size || FACETS[facet].test(p, values));

  const inView = (view) => projects.filter(VIEWS[view].test);
  const visible = () => inView(state.view).filter(matchesQuery).filter((p) => matchesFilters(p));
  const activeFilterCount = () => Object.values(state.filters).reduce((sum, values) => sum + (values.size ? 1 : 0), 0);

  // ---------- Shell ----------
  const pendingTotal = projects.reduce((sum, p) => sum + p.needsReview, 0);
  const pendingProjects = projects.filter((p) => p.needsReview).length;

  main.innerHTML = `
    <header class="page-header cp-header">
      <div class="page-header__copy">
        <h1>My Projects ${ClientProjects.usesPreviewData() ? ProjectUI.previewBadge() : ""}</h1>
        <p>Follow progress, see what's next, and find everything for each project in one place.</p>
      </div>
      <a class="btn btn--secondary" href="support.html">${ICON.chat} Talk to us about a new project</a>
    </header>

    ${pendingTotal ? `
    <aside class="cp-attention" aria-label="Waiting for you">
      <span class="cp-attention__icon">${ICON.approvals}</span>
      <p><strong>${pendingTotal} ${pendingTotal === 1 ? "deliverable is" : "deliverables are"} waiting for your review</strong>
        <span>across ${pendingProjects} ${pendingProjects === 1 ? "project" : "projects"}. Reviewing soon keeps your timeline on track.</span></p>
      <a class="btn btn--primary btn--sm" href="approvals.html${pendingProjects === 1 ? `?project=${encodeURIComponent(projects.find((p) => p.needsReview).id)}` : ""}">Review now ${ICON.arrowRight}</a>
    </aside>` : ""}

    <section class="cp-surface card" aria-label="Projects">
      <div class="cp-toolbar">
        <div class="cp-views" role="group" aria-label="Views" data-views></div>
        <div class="cp-toolbar__tools">
          <label class="cp-search">
            <span class="sr-only">Search projects</span>
            ${ICON.search}
            <input type="search" placeholder="Search projects" autocomplete="off" spellcheck="false" data-search value="${esc(state.q)}">
            <kbd aria-hidden="true">/</kbd>
          </label>
          <div class="cp-popover-anchor">
            <button type="button" class="btn btn--secondary btn--sm cp-tool" aria-haspopup="dialog" aria-expanded="false" data-filter-btn>
              ${ICON.filter}<span>Filter</span><span class="cp-tool__count" data-filter-count hidden></span>
            </button>
            <div class="cp-pop" role="dialog" aria-label="Filter projects" hidden data-filter-pop></div>
          </div>
          <div class="cp-popover-anchor">
            <button type="button" class="btn btn--secondary btn--sm cp-tool" aria-haspopup="dialog" aria-expanded="false" data-display-btn>
              ${ICON.sliders}<span>Display</span>
            </button>
            <div class="cp-pop cp-pop--display" role="dialog" aria-label="Display options" hidden data-display-pop></div>
          </div>
        </div>
      </div>
      <div class="cp-chips" data-chips hidden></div>
      <p class="sr-only" role="status" aria-live="polite" data-live></p>
      <div class="cp-results" data-results></div>
    </section>`;

  const $ = (selector) => main.querySelector(selector);
  const viewsEl = $("[data-views]");
  const searchEl = $("[data-search]");
  const resultsEl = $("[data-results]");
  const chipsEl = $("[data-chips]");
  const liveEl = $("[data-live]");
  const filterBtn = $("[data-filter-btn]");
  const filterPop = $("[data-filter-pop]");
  const displayBtn = $("[data-display-btn]");
  const displayPop = $("[data-display-pop]");

  // ---------- Views ----------
  function renderViews() {
    viewsEl.innerHTML = Object.entries(VIEWS)
      .map(([key, view]) => {
        const count = inView(key).length;
        return `<button type="button" class="cp-view" aria-pressed="${state.view === key}" data-view="${key}">
          ${esc(view.label)}<span class="cp-view__count">${count}</span></button>`;
      })
      .join("");
  }
  viewsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-view]");
    if (!button) return;
    state.view = button.dataset.view;
    update();
  });

  // ---------- Chips ----------
  function renderChips() {
    const chips = Object.entries(state.filters)
      .filter(([, values]) => values.size)
      .map(([facet, values]) => {
        const options = FACETS[facet].options();
        const labels = [...values].map((value) => options.find((o) => o.value === value)?.label ?? value);
        const verb = values.size > 1 ? "is any of" : "is";
        return `<span class="cp-chip">
          <button type="button" class="cp-chip__body" data-chip-edit="${facet}" aria-label="Edit ${esc(FACETS[facet].label)} filter">
            ${FACETS[facet].icon}<span class="cp-chip__facet">${esc(FACETS[facet].label)}</span>
            <span class="cp-chip__verb">${verb}</span><span class="cp-chip__value">${esc(labels.join(", "))}</span>
          </button>
          <button type="button" class="cp-chip__remove" data-chip-remove="${facet}" aria-label="Remove ${esc(FACETS[facet].label)} filter">${ICON.close}</button>
        </span>`;
      });
    chipsEl.hidden = !chips.length;
    chipsEl.innerHTML = chips.length
      ? `${chips.join("")}<button type="button" class="cp-chips__clear" data-clear-filters>Clear all</button>`
      : "";
    const count = activeFilterCount();
    const countEl = $("[data-filter-count]");
    countEl.hidden = !count;
    countEl.textContent = count;
  }
  chipsEl.addEventListener("click", (event) => {
    const remove = event.target.closest("[data-chip-remove]");
    const edit = event.target.closest("[data-chip-edit]");
    if (event.target.closest("[data-clear-filters]")) {
      clearFilters();
      searchEl.focus();
    } else if (remove) {
      state.filters[remove.dataset.chipRemove].clear();
      update();
      filterBtn.focus();
    } else if (edit) {
      openFilter(edit.dataset.chipEdit);
    }
  });

  function clearFilters() {
    Object.values(state.filters).forEach((values) => values.clear());
    state.q = "";
    searchEl.value = "";
    update();
  }

  // ---------- Popovers ----------
  let openPop = null;
  function showPop(button, pop) {
    closePop(false);
    pop.hidden = false;
    button.setAttribute("aria-expanded", "true");
    openPop = { button, pop };
  }
  function closePop(restoreFocus = true) {
    if (!openPop) return;
    openPop.pop.hidden = true;
    openPop.button.setAttribute("aria-expanded", "false");
    if (restoreFocus) openPop.button.focus();
    openPop = null;
  }
  document.addEventListener("pointerdown", (event) => {
    if (openPop && !openPop.pop.contains(event.target) && !openPop.button.contains(event.target) && !event.target.closest("[data-chip-edit]")) closePop(false);
  });
  main.addEventListener("keydown", (event) => {
    if (!openPop) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closePop();
      return;
    }
    if (["ArrowDown", "ArrowUp"].includes(event.key) && openPop.pop.contains(document.activeElement)) {
      const items = [...openPop.pop.querySelectorAll(".cp-pop__item, .cp-pop__back")];
      const index = items.indexOf(document.activeElement.closest(".cp-pop__item, .cp-pop__back"));
      if (index === -1) return;
      event.preventDefault();
      const next = items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length];
      (next.querySelector("input") ?? next).focus();
    }
  });

  // Filter popover: facet list → option list (multi-select, applies instantly)
  function renderFacetList() {
    filterPop.innerHTML = `
      <p class="cp-pop__title">Filter by</p>
      <ul class="cp-pop__list" role="list">${Object.entries(FACETS)
        .filter(([, facet]) => facet.options().length)
        .map(([key, facet]) => {
          const n = state.filters[key].size;
          return `<li><button type="button" class="cp-pop__item" data-facet="${key}">
            ${facet.icon}<span>${esc(facet.label)}</span>
            ${n ? `<span class="cp-pop__badge">${n}</span>` : ""}${ICON.chevronRight}</button></li>`;
        })
        .join("")}</ul>`;
  }

  function renderFacetOptions(key) {
    const facet = FACETS[key];
    const pool = inView(state.view).filter(matchesQuery).filter((p) => matchesFilters(p, key));
    filterPop.innerHTML = `
      <button type="button" class="cp-pop__back" data-facet-back>${ICON.chevronLeft}<span>${esc(facet.label)}</span></button>
      <ul class="cp-pop__list" role="list">${facet
        .options()
        .map((option) => {
          const count = pool.filter((p) => facet.test(p, new Set([option.value]))).length;
          const id = `cp-opt-${key}-${String(option.value).replace(/\W+/g, "-")}`;
          const lead = option.person
            ? ProjectUI.avatar(option.person, "xs")
            : option.swatch ? `<i class="cp-swatch ${option.swatch}" aria-hidden="true"></i>` : "";
          return `<li><label class="cp-pop__item cp-pop__item--check" for="${id}">
            <input type="checkbox" id="${id}" value="${esc(option.value)}" data-option="${key}" ${state.filters[key].has(option.value) ? "checked" : ""}>
            ${lead}<span>${esc(option.label)}</span><span class="cp-pop__count">${count}</span></label></li>`;
        })
        .join("")}</ul>`;
  }

  function openFilter(facet = null) {
    if (facet) renderFacetOptions(facet);
    else renderFacetList();
    showPop(filterBtn, filterPop);
    (filterPop.querySelector("input, .cp-pop__item") ?? filterPop).focus();
  }

  filterBtn.addEventListener("click", () => (openPop?.pop === filterPop ? closePop() : openFilter()));
  filterPop.addEventListener("click", (event) => {
    const facet = event.target.closest("[data-facet]");
    if (facet) {
      renderFacetOptions(facet.dataset.facet);
      filterPop.querySelector("input")?.focus();
    } else if (event.target.closest("[data-facet-back]")) {
      renderFacetList();
      filterPop.querySelector(".cp-pop__item")?.focus();
    }
  });
  filterPop.addEventListener("change", (event) => {
    const input = event.target.closest("[data-option]");
    if (!input) return;
    const values = state.filters[input.dataset.option];
    input.checked ? values.add(input.value) : values.delete(input.value);
    update({ keepPop: true });
  });

  // Display popover
  function renderDisplay() {
    const select = (name, options, value) => `
      <label class="cp-pop__row field">
        <span class="field__label">${name === "group" ? "Grouping" : "Ordering"}</span>
        <select data-display="${name}">${Object.entries(options)
          .map(([key, option]) => `<option value="${key}" ${key === value ? "selected" : ""}>${esc(option.label)}</option>`)
          .join("")}</select>
      </label>`;
    displayPop.innerHTML = `
      <div class="cp-layout" role="group" aria-label="Layout">
        <button type="button" class="cp-layout__btn" aria-pressed="${display.layout === "list"}" data-layout="list">${ICON.list}<span>List</span></button>
        <button type="button" class="cp-layout__btn" aria-pressed="${display.layout === "board"}" data-layout="board">${ICON.board}<span>Board</span></button>
      </div>
      ${select("group", GROUPS, display.group)}
      ${select("order", ORDERS, display.order)}
      <button type="button" class="cp-pop__reset" data-display-reset>Reset to default</button>`;
  }
  displayBtn.addEventListener("click", () => {
    if (openPop?.pop === displayPop) return closePop();
    renderDisplay();
    showPop(displayBtn, displayPop);
    displayPop.querySelector('[aria-pressed="true"]')?.focus();
  });
  displayPop.addEventListener("click", (event) => {
    const layout = event.target.closest("[data-layout]");
    if (layout) {
      display.layout = layout.dataset.layout;
      displayPop.querySelectorAll("[data-layout]").forEach((b) => b.setAttribute("aria-pressed", String(b === layout)));
    } else if (event.target.closest("[data-display-reset]")) {
      Object.assign(display, DEFAULT_DISPLAY);
      renderDisplay();
      displayPop.querySelector('[aria-pressed="true"]')?.focus();
    } else return;
    saveDisplay();
    renderResults();
  });
  displayPop.addEventListener("change", (event) => {
    const select = event.target.closest("[data-display]");
    if (!select) return;
    display[select.dataset.display] = select.value;
    saveDisplay();
    renderResults();
  });

  // ---------- Search ----------
  let searchTimer;
  searchEl.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.q = searchEl.value;
      update();
    }, 120);
  });
  searchEl.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && searchEl.value) {
      event.stopPropagation();
      searchEl.value = "";
      state.q = "";
      update();
    }
  });
  document.addEventListener("keydown", (event) => {
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      searchEl.focus();
      searchEl.select();
    }
  });

  // ---------- Results ----------
  function grouped(list) {
    const group = GROUPS[display.group];
    const order = ORDERS[display.order];
    const map = new Map();
    for (const p of [...list].sort(order.compare)) {
      const key = group.key(p);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(p);
    }
    return [...map.entries()].sort(([a], [b]) => {
      const oa = group.order(a);
      const ob = group.order(b);
      return typeof oa === "string" ? oa.localeCompare(ob) : oa - ob;
    });
  }

  const groupIcon = (key) => {
    if (display.group === "status") return `<span class="badge badge--${STATUS[key]?.tone ?? "plain"} cp-group__dot" aria-hidden="true"></span>`;
    if (display.group === "health") return `<span class="cp-health cp-health--${HEALTH[key]?.tone ?? "none"}"><i aria-hidden="true"></i></span>`;
    if (display.group === "lead" && key !== "none") return ProjectUI.avatar({ name: key }, "xs");
    return "";
  };

  function row(p) {
    const due = ProjectUI.due(p);
    return `<li>
      <a class="cp-row" href="my-project.html?id=${encodeURIComponent(p.id)}">
        ${ProjectUI.thumb(p)}
        <span class="cp-row__main">
          <span class="cp-row__name">${esc(p.name)}
            ${p.needsReview ? `<span class="cp-needs" title="Deliverables waiting for your review">${p.needsReview} to review</span>` : ""}
          </span>
          <span class="cp-row__summary">${esc(p.summary ?? p.stage ?? p.statusInfo.label)}</span>
        </span>
        <span class="cp-row__stage">${p.stage ? `${ICON.flag}<span>${esc(p.stage)}</span>` : ""}</span>
        <span class="cp-row__health">${ProjectUI.healthPill(p.healthInfo)}</span>
        <span class="cp-row__progress">${ProjectUI.ring(p.progress, p.name)}</span>
        <span class="cp-row__team">${ProjectUI.avatarStack(p.team)}</span>
        <span class="cp-row__due cp-due--${due.tone}">${esc(due.text)}</span>
        ${display.group === "status" ? "" : `<span class="cp-row__status">${ProjectUI.statusBadge(p)}</span>`}
      </a>
    </li>`;
  }

  function card(p) {
    const due = ProjectUI.due(p);
    return `<li>
      <a class="cp-card" href="my-project.html?id=${encodeURIComponent(p.id)}">
        <span class="cp-card__head">${ProjectUI.thumb(p, "sm")}<span class="cp-card__name">${esc(p.name)}</span></span>
        ${p.summary ? `<span class="cp-card__summary">${esc(p.summary)}</span>` : ""}
        ${p.needsReview ? `<span class="cp-needs">${p.needsReview} to review</span>` : ""}
        <span class="cp-card__progress">${p.progress === null ? `<span class="cp-muted">No tasks yet</span>` : `${ProjectUI.bar(p.progress, `${p.name} progress`)}<span>${p.progress}%</span>`}</span>
        <span class="cp-card__foot">
          ${ProjectUI.healthPill(p.healthInfo, { compact: true })}
          <span class="cp-due--${due.tone}">${esc(due.text)}</span>
          ${ProjectUI.avatarStack(p.team, 2)}
        </span>
      </a>
    </li>`;
  }

  function renderResults() {
    const list = visible();
    liveEl.textContent = `Showing ${list.length} ${list.length === 1 ? "project" : "projects"}`;
    resultsEl.dataset.layout = display.layout;

    if (!projects.length) {
      resultsEl.innerHTML = `
        <div class="empty-panel">
          <img src="../../assets/purple-laptop.png" alt="" width="680" height="788">
          <h3>No projects yet</h3>
          <p>When the Curiose team starts a project with you, it will appear here with its progress, files and team.</p>
          <a class="btn btn--primary" href="support.html">Talk to us about a project</a>
        </div>`;
      return;
    }
    if (!list.length) {
      const filtered = activeFilterCount() || state.q.trim();
      resultsEl.innerHTML = `
        <div class="empty-panel empty-panel--quiet">
          <span class="empty-panel__icon">${filtered ? ICON.search : ICON.check}</span>
          <h3>${filtered ? "No projects match" : state.view === "attention" ? "Nothing needs you right now" : `No ${VIEWS[state.view].label.toLowerCase()} projects`}</h3>
          <p>${filtered ? "Try a different search or remove a filter." : state.view === "attention" ? "We'll flag projects here when a deliverable needs your review or a timeline is at risk." : "Switch to another view to see the rest of your projects."}</p>
          ${filtered ? `<button type="button" class="btn btn--secondary" data-empty-clear>Clear filters</button>` : `<button type="button" class="btn btn--secondary" data-empty-all>Show all projects</button>`}
        </div>`;
      return;
    }

    const groups = grouped(list);
    const showHeaders = display.group !== "none";

    if (display.layout === "board") {
      resultsEl.innerHTML = `<div class="cp-board">${groups
        .map(([key, items]) => `
          <section class="cp-column" aria-label="${esc(GROUPS[display.group].title(key) || "Projects")}">
            ${showHeaders ? `<h2 class="cp-column__title">${groupIcon(key)}<span>${esc(GROUPS[display.group].title(key))}</span><span class="cp-group__count">${items.length}</span></h2>` : ""}
            <ul class="cp-cards" role="list">${items.map(card).join("")}</ul>
          </section>`)
        .join("")}</div>`;
      return;
    }

    resultsEl.innerHTML = `
      <div class="cp-list-head ${display.group === "status" ? "cp-list-head--no-status" : ""}" aria-hidden="true">
        <span>Project</span><span>Stage</span><span>Health</span><span>Progress</span><span>Team</span><span>Target date</span>${display.group === "status" ? "" : "<span>Status</span>"}
      </div>
      ${groups
        .map(([key, items]) => {
          const id = `cp-group-${display.group}-${String(key).replace(/\W+/g, "-")}`;
          const collapsed = state.collapsed.has(`${display.group}:${key}`);
          return `<section class="cp-group" aria-labelledby="${id}-label">
            ${showHeaders ? `<h2 class="cp-group__header">
              <button type="button" class="cp-group__toggle" aria-expanded="${!collapsed}" aria-controls="${id}" data-group-toggle="${esc(`${display.group}:${key}`)}">
                ${ICON.chevronDown}${groupIcon(key)}<span id="${id}-label">${esc(GROUPS[display.group].title(key))}</span><span class="cp-group__count">${items.length}</span>
              </button></h2>` : `<span id="${id}-label" class="sr-only">Projects</span>`}
            <ul class="cp-rows ${display.group === "status" ? "cp-rows--no-status" : ""}" id="${id}" role="list" ${collapsed ? "hidden" : ""}>${items.map(row).join("")}</ul>
          </section>`;
        })
        .join("")}`;
  }

  resultsEl.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-group-toggle]");
    if (toggle) {
      const key = toggle.dataset.groupToggle;
      const list = document.getElementById(toggle.getAttribute("aria-controls"));
      const collapse = !state.collapsed.has(key);
      collapse ? state.collapsed.add(key) : state.collapsed.delete(key);
      toggle.setAttribute("aria-expanded", String(!collapse));
      list.hidden = collapse;
    } else if (event.target.closest("[data-empty-clear]")) {
      clearFilters();
    } else if (event.target.closest("[data-empty-all]")) {
      state.view = "all";
      update();
    }
  });

  function update({ keepPop = false } = {}) {
    if (!keepPop) closePop(false);
    syncUrl();
    renderViews();
    renderChips();
    renderResults();
  }

  update();
})();
