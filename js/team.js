// My Team (client portal), Development Plan §4.1: assigned team members with name, role, avatar,
// short bio, skills, project responsibility and the contact actions the client is allowed to use.
// URL state: ?project=<id>&person=<slug>&q=
(() => {
  const user = Auth.user();
  const main = document.querySelector("main[data-team]");
  if (!user || !main) return;

  const { esc, ICON } = ProjectUI;
  const people = ClientTeam.people(user);
  const support = ClientTeam.support();
  const projects = ClientProjects.list(user).filter((p) => p.team.length);

  const params = new URLSearchParams(location.search);
  const state = {
    project: projects.some((p) => p.id === params.get("project")) ? params.get("project") : "",
    q: params.get("q") ?? "",
    person: params.get("person") ?? "",
  };

  const syncUrl = () => {
    const next = new URLSearchParams();
    for (const key of ["project", "person", "q"]) if (state[key].trim?.() ?? state[key]) next.set(key, state[key].trim());
    const query = next.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  };

  const onProject = (person) => !state.project || person.projects.some((p) => p.project.id === state.project);
  const matches = (person) => {
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    return [person.name, person.role, ...person.skills, ...person.projects.map((p) => p.project.name)].some((t) => String(t ?? "").toLowerCase().includes(q));
  };
  // Where "Message" goes: the chat of the filtered project, else the person's most active shared project.
  const chatProject = (person) =>
    person.projects.find((p) => p.project.id === state.project)?.project ??
    person.activeProjects.find((p) => p.lead)?.project ??
    person.activeProjects[0]?.project ??
    person.projects[0]?.project;

  const big = (person, size = "lg") => `
    <span class="tm-avatar tm-avatar--${size}">
      ${person.photo ? `<img src="${esc(person.photo)}" alt="" width="64" height="64">` : ProjectUI.avatar(person)}
      ${person.availability ? `<span class="tm-presence tm-presence--${person.availability.state}" title="${esc(person.availability.label)}"></span>` : ""}
    </span>`;

  const availabilityLine = (person) =>
    person.availability
      ? `<span class="tm-avail tm-avail--${person.availability.state}"><i aria-hidden="true"></i>${esc(person.availability.label)}${person.availability.local ? `<span class="cp-muted tm-local">${esc(person.availability.local)}</span>` : ""}</span>`
      : "";

  // ---------- Shell ----------
  main.innerHTML = `
    <header class="page-header cp-header">
      <div class="page-header__copy">
        <h1>My Team ${ClientProjects.usesPreviewData() ? ProjectUI.previewBadge() : ""}</h1>
        <p>The Curiose people working on your projects, what each of them handles, and how to reach them.</p>
      </div>
      <a class="btn btn--secondary" href="calendar.html">${ICON.calendar} Book a meeting</a>
    </header>

    <section class="cp-surface card tm-surface" aria-label="Team">
      <div class="cp-toolbar">
        <div class="cp-views tm-views" role="group" aria-label="Show people on" data-views></div>
        <div class="cp-toolbar__tools">
          <label class="cp-search">
            <span class="sr-only">Search people or skills</span>${ICON.search}
            <input type="search" placeholder="Search people or skills" autocomplete="off" spellcheck="false" data-search value="${esc(state.q)}">
            <kbd aria-hidden="true">/</kbd>
          </label>
        </div>
      </div>
      <p class="sr-only" role="status" aria-live="polite" data-live></p>
      <div class="tm-body" data-body></div>
    </section>

    ${support.length ? `
    <section class="tm-support card" aria-labelledby="tm-support-title">
      ${big(support[0], "md")}
      <div class="tm-support__copy">
        <h2 id="tm-support-title">Need help with your account?</h2>
        <p><strong>${esc(support[0].name)}</strong>, ${esc(support[0].role)}. ${esc(support[0].bio ?? "")}</p>
        ${availabilityLine(support[0])}
      </div>
      <a class="btn btn--secondary" href="support.html#new">${ICON.chat} Start a support request</a>
    </section>` : ""}

    <aside class="fl-drawer tm-drawer" role="dialog" aria-modal="false" aria-labelledby="tm-drawer-title" hidden data-drawer></aside>`;

  const $ = (s) => main.querySelector(s);
  const viewsEl = $("[data-views]");
  const bodyEl = $("[data-body]");
  const drawer = $("[data-drawer]");

  // ---------- Project views ----------
  function renderViews() {
    const views = [{ id: "", label: "All projects", count: people.length }, ...projects.map((p) => ({ id: p.id, label: p.name, count: p.team.length }))];
    viewsEl.innerHTML = views
      .map((v) => `<button type="button" class="cp-view" aria-pressed="${state.project === v.id}" data-project="${esc(v.id)}">${esc(v.label)}<span class="cp-view__count">${v.count}</span></button>`)
      .join("");
  }
  viewsEl.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-project]");
    if (!btn) return;
    state.project = btn.dataset.project;
    render();
  });

  // ---------- Cards ----------
  const MAX_PROJECT_CHIPS = 2;
  function projectChips(person) {
    const list = (state.project ? person.projects.filter((p) => p.project.id === state.project) : person.projects)
      .slice()
      .sort((a, b) => b.lead - a.lead || (a.project.status === "completed") - (b.project.status === "completed"));
    const shown = list.slice(0, MAX_PROJECT_CHIPS);
    const extra = list.length - shown.length;
    const label = (p) => `${p.lead ? "Lead · " : ""}${p.project.name}`;
    return `<ul class="tm-chips" role="list" aria-label="Projects">${shown
      .map((p) => `<li class="tm-chip ${p.lead ? "tm-chip--lead" : ""}" title="${esc(label(p))}">${ProjectUI.thumb(p.project, "xs")}<span class="tm-chip__text">${esc(label(p))}</span></li>`)
      .join("")}${extra > 0 ? `<li class="tm-chip tm-chip--more" title="${esc(list.slice(MAX_PROJECT_CHIPS).map(label).join(", "))}">+${extra} more</li>` : ""}</ul>`;
  }

  function skills(person, max = 4) {
    if (!person.skills.length) return "";
    const shown = person.skills.slice(0, max);
    const extra = person.skills.length - shown.length;
    return `<ul class="tm-skills" role="list" aria-label="Skills" ${max < 99 ? "data-fit" : ""}>${shown.map((s) => `<li title="${esc(s)}">${esc(s)}</li>`).join("")}<li class="tm-skills__more" ${extra > 0 ? "" : "hidden"} data-extra="${extra}">+${extra}</li></ul>`;
  }

  // Keep card skill rows to one line: hide chips that wrap, and fold them into the "+N" chip.
  function fitChips(root = bodyEl) {
    root.querySelectorAll("ul[data-fit]").forEach((list) => {
      const items = [...list.children].filter((li) => !li.classList.contains("tm-skills__more"));
      const more = list.querySelector(".tm-skills__more");
      const base = Number(more.dataset.extra) || 0;
      items.forEach((li) => (li.hidden = false));
      more.hidden = !base;
      more.textContent = `+${base}`;
      const top = items[0]?.offsetTop ?? 0;
      let hidden = 0;
      // Hide from the end until everything, including the "+N" chip, sits on the first line.
      for (let i = items.length - 1; i > 0; i -= 1) {
        const overflowing = items.some((li) => !li.hidden && li.offsetTop > top) || (!more.hidden && more.offsetTop > top);
        if (!overflowing) break;
        items[i].hidden = true;
        hidden += 1;
        more.hidden = false;
        more.textContent = `+${base + hidden}`;
      }
      more.title = person(list)?.skills.slice(items.length - hidden).join(", ") ?? "";
    });
  }
  const person = (list) => people.find((p) => p.id === list.closest(".tm-card")?.querySelector("[data-person]")?.dataset.person);
  new ResizeObserver(() => fitChips()).observe(bodyEl);

  function card(person, { featured = false } = {}) {
    const focus = state.project ? person.projects.find((p) => p.project.id === state.project) : null;
    const chat = chatProject(person);
    return `<li class="tm-card ${featured ? "tm-card--featured" : ""} ${state.person === person.id ? "is-selected" : ""}">
      <div class="tm-card__head">
        ${big(person)}
        <div class="tm-card__id">
          <button type="button" class="tm-card__name" data-person="${esc(person.id)}">${esc(person.name)}</button>
          <span class="tm-card__role" title="${esc(person.role ?? "")}">${esc(person.role ?? "")}${person.pronouns ? `<span class="cp-muted"> · ${esc(person.pronouns)}</span>` : ""}</span>
          ${availabilityLine(person)}
        </div>
      </div>
      ${focus?.responsibility ? `<p class="tm-card__resp"><strong>On this project:</strong> ${esc(focus.responsibility)}</p>` : person.bio ? `<p class="tm-card__bio">${esc(person.bio)}</p>` : ""}
      ${skills(person)}
      ${projectChips(person)}
      <div class="tm-card__actions">
        ${chat && person.contact.includes("chat") ? `<a class="btn btn--primary btn--sm" href="support.html?project=${encodeURIComponent(chat.id)}">${ICON.chat} Message<span class="sr-only"> ${esc(person.name)}</span></a>` : ""}
        <button type="button" class="btn btn--ghost btn--sm" data-person="${esc(person.id)}" aria-label="View ${esc(person.name)}'s profile">View profile</button>
      </div>
    </li>`;
  }

  function render() {
    syncUrl();
    renderViews();
    const list = people.filter(onProject).filter(matches);
    $("[data-live]").textContent = `${list.length} ${list.length === 1 ? "person" : "people"}`;

    if (!people.length) {
      bodyEl.innerHTML = `<div class="empty-panel"><img src="../../assets/mascot-lime-sm.png" alt="" width="96" height="88">
        <h3>Your team is on its way</h3><p>Once a project starts, the people assigned to it will appear here with how to reach them.</p>
        <a class="btn btn--primary" href="support.html">Talk to us</a></div>`;
      return;
    }
    if (!list.length) {
      bodyEl.innerHTML = `<div class="empty-panel empty-panel--quiet"><span class="empty-panel__icon">${ICON.search}</span>
        <h3>No one matches</h3><p>Try a name, a role or a skill like "design".</p>
        <button type="button" class="btn btn--secondary" data-clear>Clear search</button></div>`;
      return;
    }

    // Leads first: on one project the lead is "Your main contact"; across projects, the leads of active work.
    const leads = list.filter((p) => (state.project ? p.projects.some((x) => x.project.id === state.project && x.lead) : p.isLead));
    const rest = list.filter((p) => !leads.includes(p));
    const project = projects.find((p) => p.id === state.project);
    bodyEl.innerHTML = `
      ${leads.length ? `<section aria-labelledby="tm-leads"><h2 class="tm-section" id="tm-leads">${state.project ? "Your main contact" : "Your main contacts"}
        <span class="cp-muted">${state.project ? `Leads ${esc(project?.name ?? "")}` : "They lead your active projects"}</span></h2>
        <ul class="tm-grid tm-grid--leads" role="list">${leads.map((p) => card(p, { featured: true })).join("")}</ul></section>` : ""}
      ${rest.length ? `<section aria-labelledby="tm-team"><h2 class="tm-section" id="tm-team">${leads.length ? "Also on your team" : "Your team"}</h2>
        <ul class="tm-grid" role="list">${rest.map((p) => card(p)).join("")}</ul></section>` : ""}`;
    fitChips();
  }

  bodyEl.addEventListener("click", (event) => {
    const open = event.target.closest("[data-person]");
    if (open) openDrawer(open.dataset.person, open);
    else if (event.target.closest("[data-clear]")) {
      state.q = "";
      $("[data-search]").value = "";
      render();
    }
  });

  // ---------- Profile drawer ----------
  let returnFocus = null;
  function openDrawer(id, from) {
    const person = people.find((p) => p.id === id);
    if (!person) return;
    state.person = id;
    returnFocus = from ?? null;
    // Active projects first; if all are finished, the most recent project chat still works.
    const chatTargets = person.contact.includes("chat")
      ? (person.activeProjects.length ? person.activeProjects : person.projects.slice(0, 1)).map((p) => p.project)
      : [];
    const due = (task) => (task.end ? ProjectUI.shortDate(task.end) : "");
    const taskList = (tasks) => `<ul class="tm-tasks" role="list">${tasks
      .slice(0, 4)
      .map((t) => `<li><span class="cp-task-state cp-task-state--${/progress/i.test(t.status) ? "active" : "upcoming"}" aria-hidden="true"></span>
        <span><a href="my-project.html?id=${encodeURIComponent(t.project.id)}#milestones">${esc(t.name)}</a><span class="cp-muted">${esc(t.project.name)}</span></span>
        <span class="cp-muted">${esc(due(t))}</span></li>`)
      .join("")}</ul>`;

    drawer.innerHTML = `
      <header class="fl-drawer__head tm-drawer__head">
        <div class="tm-drawer__id">
          ${big(person, "xl")}
          <div>
            <h2 id="tm-drawer-title">${esc(person.name)}</h2>
            <p>${esc(person.role ?? "")}${person.pronouns ? ` · ${esc(person.pronouns)}` : ""}</p>
          </div>
        </div>
        <button type="button" class="icon-btn" aria-label="Close profile" data-drawer-close>${ICON.close}</button>
      </header>
      <div class="fl-drawer__body">
        ${person.availability ? `<div class="tm-status">
          ${availabilityLine(person)}
          ${person.availability.hours ? `<span class="cp-muted">Works ${esc(person.availability.hours)}</span>` : ""}
          ${person.availability.note ? `<p class="tm-status__note">${esc(person.availability.note)}</p>` : ""}
        </div>` : ""}

        <div class="tm-contact">
          ${chatTargets.length === 1 ? `<a class="btn btn--primary btn--sm" href="support.html?project=${encodeURIComponent(chatTargets[0].id)}">${ICON.chat} Message in ${esc(chatTargets[0].name)}</a>` : ""}
          ${person.contact.includes("meeting") ? `<a class="btn btn--secondary btn--sm" href="calendar.html">${ICON.calendar} Book a meeting</a>` : ""}
          ${person.contact.includes("email") && person.email ? `<a class="btn btn--secondary btn--sm" href="mailto:${esc(person.email)}">${ICON.link} Email</a>` : ""}
        </div>
        ${chatTargets.length > 1 ? `<div class="tm-block"><h3 class="cp-side-card__title">Message ${esc(person.name.split(" ")[0])} in</h3>
          <ul class="cp-shortcuts" role="list">${chatTargets.map((p) => `<li><a href="support.html?project=${encodeURIComponent(p.id)}">${ICON.chat}${esc(p.name)} chat</a></li>`).join("")}</ul></div>` : ""}
        ${!person.contact.includes("email") ? `<p class="tm-hint">${ICON.lock}To keep everything in one place, ${esc(person.name.split(" ")[0])} is reached through project chat${person.contact.includes("meeting") ? " or a booked meeting" : ""}.</p>` : ""}

        ${person.bio ? `<section class="tm-block" aria-labelledby="tm-about"><h3 class="cp-side-card__title" id="tm-about">About</h3><p class="tm-bio">${esc(person.bio)}</p></section>` : ""}
        ${person.skills.length ? `<section class="tm-block" aria-labelledby="tm-skills"><h3 class="cp-side-card__title" id="tm-skills">Skills</h3>${skills(person, 99)}</section>` : ""}

        <section class="tm-block" aria-labelledby="tm-projects"><h3 class="cp-side-card__title" id="tm-projects">On your projects</h3>
          <ul class="tm-projects" role="list">${person.projects
            .map((p) => `<li>${ProjectUI.thumb(p.project, "sm")}
              <span><a href="my-project.html?id=${encodeURIComponent(p.project.id)}">${esc(p.project.name)}</a>
                <span class="cp-muted">${p.lead ? "Project lead" : esc(p.role ?? "")}${p.responsibility ? ` · ${esc(p.responsibility)}` : ""}</span></span>
              ${ProjectUI.statusBadge(p.project)}</li>`)
            .join("")}</ul></section>

        ${person.working.length ? `<section class="tm-block" aria-labelledby="tm-working"><h3 class="cp-side-card__title" id="tm-working">Working on now</h3>${taskList(person.working)}</section>` : ""}
        ${person.upcoming.length ? `<section class="tm-block" aria-labelledby="tm-next"><h3 class="cp-side-card__title" id="tm-next">Coming up</h3>${taskList(person.upcoming)}</section>` : ""}
        ${person.files.length ? `<section class="tm-block" aria-labelledby="tm-files"><h3 class="cp-side-card__title" id="tm-files">Recently shared</h3>
          <ul class="cp-shortcuts" role="list">${person.files
            .slice(0, 3)
            .map((f) => `<li><a href="files.html?project=${encodeURIComponent(f.projectId)}&folder=${encodeURIComponent(f.folder)}&file=${encodeURIComponent(f.id)}">${ICON.file}<span>${esc(f.name)}</span></a></li>`)
            .join("")}</ul></section>` : ""}
      </div>`;
    drawer.hidden = false;
    main.classList.add("has-drawer");
    bodyEl.querySelectorAll(".tm-card.is-selected").forEach((el) => el.classList.remove("is-selected"));
    bodyEl.querySelector(`.tm-card__name[data-person="${CSS.escape(id)}"]`)?.closest(".tm-card")?.classList.add("is-selected");
    syncUrl();
    drawer.querySelector("[data-drawer-close]").focus();
  }

  function closeDrawer() {
    if (drawer.hidden) return;
    drawer.hidden = true;
    main.classList.remove("has-drawer");
    state.person = "";
    bodyEl.querySelectorAll(".tm-card.is-selected").forEach((el) => el.classList.remove("is-selected"));
    syncUrl();
    (returnFocus?.isConnected ? returnFocus : $("[data-search]")).focus();
  }

  drawer.addEventListener("click", (event) => {
    if (event.target.closest("[data-drawer-close]")) closeDrawer();
  });

  // ---------- Search & keys ----------
  let timer;
  $("[data-search]").addEventListener("input", (event) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = event.target.value;
      render();
    }, 120);
  });
  document.addEventListener("keydown", (event) => {
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      $("[data-search]").focus();
    } else if (event.key === "Escape") {
      if (!drawer.hidden) closeDrawer();
      else if (event.target === $("[data-search]") && state.q) {
        state.q = "";
        event.target.value = "";
        render();
      }
    }
  });

  render();
  if (state.person && people.some((p) => p.id === state.person)) openDrawer(state.person);
  else state.person = "";
})();
