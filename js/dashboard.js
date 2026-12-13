// Dashboard: a read-only summary of real workspace data.
// Sources: projects + timelines (localStorage), calendar events (local + cached Zoho
// session), managed users, and approval submissions (curiose.approvals, written by
// Approval Station once it ships). Nothing here is sample data. Every panel shows
// an empty state until there is something real to show.
(() => {
  const user = Auth.user();
  if (!user) return;

  const isAdmin = user.role === ROLES.ADMIN;
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const readJSON = (storage, key, fallback) => {
    try {
      return JSON.parse(storage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const asArray = (value) => (Array.isArray(value) ? value : []);
  const normalize = (value) => String(value ?? "").trim().toLowerCase();

  // ---------- Dates ----------
  const DAY = 86_400_000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parseDay = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
    const date = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const dayKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const daysFromToday = (date) => Math.round((date - today) / DAY);
  const fmt = (date, options) => new Intl.DateTimeFormat(undefined, options).format(date);
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const number = new Intl.NumberFormat();
  const plural = (count, one, many = `${one}s`) => `${number.format(count)} ${count === 1 ? one : many}`;
  const clockMinutes = (value) => {
    const match = /^(\d{2}):(\d{2})$/.exec(String(value));
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const displayTime = (event) => {
    const minutes = clockMinutes(event.time);
    if (minutes === null) return event.time;
    return fmt(new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60), { hour: "numeric", minute: "2-digit" });
  };
  const eventSort = (event) => (event.time === "All day" ? -1 : event.sortKey ?? clockMinutes(event.time) ?? 0);

  // ---------- Data ----------
  const STATUS = {
    planning: { label: "Planning", tone: "info" },
    "in-progress": { label: "In Progress", tone: "success" },
    "on-hold": { label: "On Hold", tone: "warning" },
    completed: { label: "Completed", tone: "sky" },
  };
  const isDone = (task) => ["done", "complete", "completed"].includes(normalize(task.status));

  // Preview data (js/mock/client-projects.mock.js) is merged for clients only, in memory.
  // Remove that <script> tag from dashboard.html to show real records only.
  const mockProjects = isAdmin ? [] : asArray(window.CURIOSE_MOCK_PROJECTS);
  const mockApprovals = isAdmin ? [] : asArray(window.CURIOSE_MOCK_APPROVALS);
  const readApprovals = () => [...asArray(readJSON(localStorage, "curiose.approvals", [])), ...mockApprovals];
  const storedProjects = asArray(readJSON(localStorage, "curiose.projects", []));
  const storedIds = new Set(storedProjects.map((project) => project?.id));
  const allProjects = [...storedProjects, ...mockProjects.filter((project) => !storedIds.has(project.id))].filter(
    (project) => project && typeof project.id === "string" && typeof project.name === "string" && STATUS[project.status],
  );
  // Clients only see projects assigned to them (matched by name or email).
  const projects = isAdmin
    ? allProjects
    : allProjects.filter((project) =>
        [normalize(user.name), normalize(user.email)].includes(normalize(project.client)),
      );

  const withPlans = projects.map((project) => {
    const plan = project.plan ?? readJSON(localStorage, `curiose.projectPlan.${project.id}`, null);
    const tasks = asArray(plan?.sections).flatMap((section) => asArray(section?.tasks));
    const done = tasks.filter(isDone).length;
    return { ...project, tasks, done, progress: tasks.length ? Math.round((done / tasks.length) * 100) : null };
  });
  const activeProjects = withPlans
    .filter((project) => project.status !== "completed")
    .sort((a, b) => (parseDay(a.endDate) ?? Infinity) - (parseDay(b.endDate) ?? Infinity));
  const completedCount = withPlans.length - activeProjects.length;

  const deadlines = withPlans
    .flatMap((project) =>
      project.tasks
        .filter((task) => task && typeof task.name === "string" && !isDone(task))
        .map((task) => ({ task, project, due: parseDay(task.endDate) })),
    )
    .filter(({ due }) => due && daysFromToday(due) <= 14)
    .sort((a, b) => a.due - b.due);

  const zohoSession = readJSON(sessionStorage, "curiose.zoho.session", {});
  const zohoUid = zohoSession.selectedCalendarUid;
  const zohoEvents = Object.entries(zohoSession.events || {})
    .filter(([key]) => !zohoUid || key.startsWith(`${zohoUid}:`))
    .flatMap(([, value]) => asArray(value?.events))
    .map((event) => ({ ...event, source: "zoho" }));
  const localEvents = asArray(readJSON(localStorage, "curiose.calendar.local-events", [])).map((event) => ({
    ...event,
    source: "local",
  }));
  const seen = new Set();
  const weekEnd = new Date(today.getTime() + 7 * DAY);
  const weekEvents = [...zohoEvents, ...localEvents]
    .filter((event) => event && typeof event.title === "string" && parseDay(event.date))
    .filter((event) => {
      const key = `${event.date}|${event.time}|${event.title}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const date = parseDay(event.date);
      return date >= today && date < weekEnd;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || eventSort(a) - eventSort(b));
  const todayEvents = weekEvents.filter((event) => event.date === dayKey(today));

  // Approval Station contract: [{ id, title, project, version, status, submittedAt }]
  // status: draft | pending-review | changes-requested | resubmitted | approved
  const projectNames = new Set(projects.map((project) => normalize(project.name)));
  const pendingApprovals = readApprovals()
    .filter((item) => item && typeof item.title === "string")
    .filter((item) => ["pending-review", "resubmitted"].includes(item.status))
    .filter((item) => isAdmin || projectNames.has(normalize(item.project)))
    .sort((a, b) => String(a.submittedAt ?? "").localeCompare(String(b.submittedAt ?? "")));

  const managedUsers = asArray(readJSON(localStorage, "curious.managed-users", [])).filter(
    (person) => person && typeof person.name === "string" && person.status === "active",
  );
  const activeClients = managedUsers.filter((person) => person.role === "client").length;

  // Admins see the internal team; clients see the people assigned to their projects.
  const team = isAdmin
    ? managedUsers.filter((person) => person.role === "admin").map((person) => ({ name: person.name, role: "Admin" }))
    : [...new Map(
        projects
          .flatMap((project) => [project.lead, ...asArray(project.team)].filter(Boolean))
          .map((member) => (typeof member === "string" ? { name: member } : member))
          .filter((member) => member && typeof member.name === "string" && member.name.trim())
          .map((member) => [normalize(member.name), { name: member.name.trim(), role: member.role }]),
      ).values()];

  // ---------- Icons (Lucide-style, stroke via CSS) ----------
  const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const ICON = {
    projects: svg('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M8.5 8.5v6M12 8.5v3M15.5 8.5v8"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/>'),
    clients: svg('<path d="M3.5 20.5h17M5 20.5V6.5l7-3v17M12 9.5h7v11"/>'),
    approvals: svg('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 13l2 2 4-4"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    megaphone: svg('<path d="M3 10v4h3l11 5V5L6 10z"/><path d="M17 9a4 4 0 0 1 0 6"/>'),
    ticket: svg('<path d="M3.5 7.5h17v3a2 2 0 0 0 0 4v3h-17v-3a2 2 0 0 0 0-4z"/>'),
    chat: svg('<path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/>'),
    files: svg('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    userPlus: svg('<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M18.5 8v6M15.5 11h6"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    folder: svg('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    layers: svg('<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/>'),
    upload: svg('<path d="M12 15V4.5M7.5 9 12 4.5 16.5 9M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>'),
    bolt: svg('<path d="M13 3 4.5 13.5H11L10 21l8.5-10.5H12z"/>'),
    team: svg('<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8"/>'),
  };
  const initials = (name) =>
    String(name).trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "?";
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
  const firstName = String(user.name || "").trim().split(/\s+/)[0];

  // Mascot art for empty states: file name -> intrinsic size (sized by height in CSS)
  const MASCOTS = { "pink-clipboard": [656, 852], "purple-laptop": [680, 788], "green-question": [616, 884], "mascots-portal": [1152, 588] };
  const mascotImg = (name, extra = "") =>
    `<img src="../../assets/${name}.png" alt="" width="${MASCOTS[name][0]}" height="${MASCOTS[name][1]}"${extra}>`;
  const empty = (mascot, title, body, action = "") => `
    <div class="empty-panel">
      ${mascotImg(mascot, ' loading="lazy"')}
      <h3>${title}</h3>
      <p>${body}</p>
      ${action}
    </div>`;
  // Secondary panels use a quiet icon, so the page never shows a wall of mascots.
  const quietEmpty = (icon, title, body, action = "") => `
    <div class="empty-panel empty-panel--quiet">
      <span class="empty-panel__icon">${icon}</span>
      <h3>${title}</h3>
      <p>${body}</p>
      ${action}
    </div>`;

  // ---------- Client portal dashboard (client-hub reference) ----------
  // Clients get their own layout; admins continue to the operations dashboard below.
  if (!isAdmin) {
    renderClientDashboard();
    return;
  }

  function renderClientDashboard() {
    const main = $("#main");
    main.className = "dashboard-main hub-dashboard";
    const name = firstName || "there";
    const inProgress = withPlans.filter((project) => project.status === "in-progress").length;
    const allMyApprovals = readApprovals().filter(
      (item) => item && typeof item.title === "string" && projectNames.has(normalize(item.project)),
    );

    // Recent activity, built only from real records: approval submissions/decisions and project starts.
    const stamp = (value) => {
      const date = new Date(String(value ?? ""));
      return Number.isNaN(date.getTime()) ? null : date;
    };
    const activity = [
      ...allMyApprovals.flatMap((item) => {
        const events = [];
        const submitted = stamp(item.submittedAt);
        if (submitted) events.push({ at: submitted, icon: ICON.upload, tone: "accent", text: `New submission: ${item.title}` });
        const decided = stamp(item.decidedAt);
        if (decided && item.status === "approved") events.push({ at: decided, icon: ICON.check, tone: "accent", text: `You approved: ${item.title}` });
        if (decided && item.status === "changes-requested") events.push({ at: decided, icon: ICON.chat, tone: "lavender", text: `You requested changes: ${item.title}` });
        return events;
      }),
      // Files shared in the last 14 days (team uploads + the client's own, from Shared Files).
      ...projects.flatMap((project) =>
        [
          ...asArray(project.files),
          ...asArray(readJSON(localStorage, "curiose.files.uploads", [])).filter((file) => file?.projectId === project.id),
        ]
          .filter((file) => file && typeof file.name === "string")
          .map((file) => ({ file, at: stamp(file.updatedAt) }))
          .filter(({ at }) => at && daysFromToday(new Date(at.getFullYear(), at.getMonth(), at.getDate())) >= -14)
          .map(({ file, at }) => ({
            at,
            icon: ICON.files,
            tone: "sky",
            text: normalize(file.uploadedBy) === normalize(user.name) ? `You shared: ${file.name}` : `New file: ${file.name} (${project.name})`,
          })),
      ),
      ...projects
        .map((project) => ({ project, at: parseDay(project.startDate) }))
        .filter(({ at }) => at && at <= today)
        .map(({ project, at }) => ({ at, dateOnly: true, icon: ICON.projects, tone: "sky", text: `Project started: ${project.name}` })),
    ]
      .sort((a, b) => b.at - a.at)
      .slice(0, 4);
    const when = (event) => {
      const offset = daysFromToday(new Date(event.at.getFullYear(), event.at.getMonth(), event.at.getDate()));
      const day = offset >= -1 ? capitalize(relative.format(offset, "day")) : fmt(event.at, { month: "short", day: "numeric" });
      return event.dateOnly ? day : `${day}, ${fmt(event.at, { hour: "numeric", minute: "2-digit" })}`;
    };

    const TONES = ["lime", "lavender", "sky", "coral"];
    const stats = [
      { label: "Total projects", value: projects.length, icon: ICON.folder, tone: "accent" },
      { label: "In progress", value: inProgress, icon: ICON.layers, tone: "accent" },
      { label: "Completed", value: completedCount, icon: ICON.check, tone: "accent" },
      { label: "Pending approvals", value: pendingApprovals.length, icon: ICON.clock, tone: "warning" },
    ];
    const visibleProjects = [...withPlans].sort(
      (a, b) => (a.status === "completed") - (b.status === "completed") || (parseDay(a.endDate) ?? Infinity) - (parseDay(b.endDate) ?? Infinity),
    );

    main.innerHTML = `
      <section class="hub-hero card" aria-labelledby="hub-title">
        <div class="hub-hero__copy">
          <p class="hub-hero__eyebrow" data-dash-greeting>Hello, ${esc(name)}!</p>
          <h1 id="hub-title">Here’s your project workspace.</h1>
          <p class="hub-hero__summary" data-dash-summary></p>
        </div>
        <div class="hub-hero__art" aria-hidden="true">
          <img src="../../assets/mascots-portal.png" alt="" width="1152" height="588" fetchpriority="high">
        </div>
      </section>

      <section aria-label="At a glance">
        <ul class="dash-stats__list hub-stats" role="list">${stats
          .map(
            (stat) => `
            <li class="dash-stat hub-stat card">
              <span class="hub-stat__icon hub-stat__icon--${stat.tone}">${stat.icon}</span>
              <p class="dash-stat__value">${number.format(stat.value)}</p>
              <p class="dash-stat__label">${esc(stat.label)}</p>
            </li>`,
          )
          .join("")}</ul>
      </section>

      <div class="hub-grid">
        <section class="dash-panel card hub-grid__projects" aria-labelledby="hub-projects-title">
          <header class="dash-panel__header">
            <span class="hub-panel-icon">${ICON.folder}</span>
            <div><h2 id="hub-projects-title">My Projects</h2><p>All your projects with Curiose.</p></div>
            <a class="dash-panel__link" href="my-projects.html">View all</a>
          </header>
          <div data-hub-projects></div>
        </section>

        <section class="dash-panel card hub-grid__approvals" aria-labelledby="hub-approvals-title">
          <header class="dash-panel__header">
            <span class="hub-panel-icon">${ICON.approvals}</span>
            <div><h2 id="hub-approvals-title">Approval Station <span class="dash-count" data-dash-approvals-count hidden></span></h2><p>Review and approve project items.</p></div>
            <a class="dash-panel__link" href="approvals.html">View all</a>
          </header>
          <div data-hub-approvals></div>
        </section>

        <section class="dash-panel card" aria-labelledby="hub-activity-title">
          <header class="dash-panel__header">
            <span class="hub-panel-icon">${ICON.bolt}</span>
            <div><h2 id="hub-activity-title">Recent Activity</h2><p>Latest updates on your projects.</p></div>
          </header>
          <div data-hub-activity></div>
        </section>

        <section class="dash-panel card" aria-labelledby="hub-messages-title">
          <header class="dash-panel__header">
            <span class="hub-panel-icon">${ICON.chat}</span>
            <div><h2 id="hub-messages-title">Messages</h2><p>Your conversations with the Curiose team.</p></div>
          </header>
          <div class="hub-panel-body">
            <div data-hub-messages></div>
            <a class="btn btn--secondary hub-panel-cta" href="support.html">Open chat
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
          </div>
        </section>

        <section class="dash-panel card" aria-labelledby="hub-team-title">
          <header class="dash-panel__header">
            <span class="hub-panel-icon">${ICON.team}</span>
            <div><h2 id="hub-team-title">Your Project Team</h2><p>The people working on your projects.</p></div>
          </header>
          <div class="hub-panel-body">
            <div data-hub-team></div>
            <a class="btn btn--secondary hub-panel-cta" href="team.html">View team
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
          </div>
        </section>
      </div>`;

    const summary = [
      "Track progress, review designs, approve deliverables, and stay in sync with our team, all in one place.",
      pendingApprovals.length
        ? `${plural(pendingApprovals.length, "item")} ${pendingApprovals.length === 1 ? "needs" : "need"} your review.`
        : "",
    ].filter(Boolean);
    $("[data-dash-summary]").textContent = summary.join(" ");

    // My Projects
    $("[data-hub-projects]").innerHTML = visibleProjects.length
      ? `<ul class="hub-projects">${visibleProjects
          .slice(0, 4)
          .map((project, index) => {
            const status = STATUS[project.status];
            const end = parseDay(project.endDate);
            const subtitle = project.summary || project.description || (end ? `Due ${fmt(end, { month: "short", day: "numeric" })}` : status.label);
            return `
              <li class="dash-project hub-project">
                <span class="hub-thumb hub-thumb--${TONES[index % TONES.length]}" aria-hidden="true">${esc(initials(project.name))}</span>
                <div class="hub-project__main">
                  <a class="dash-project__name" href="my-project.html?id=${encodeURIComponent(project.id)}">${esc(project.name)}</a>
                  <span class="dash-project__meta">${esc(subtitle)}</span>
                </div>
                ${
                  project.progress === null
                    ? `<span class="dash-project__progress-label hub-project__progress">No tasks yet</span>`
                    : `<div class="dash-progress hub-project__progress"><div class="progress" role="progressbar" aria-label="${esc(project.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${project.progress}"><span style="width:${project.progress}%"></span></div><span class="dash-project__progress-label">${project.progress}%</span></div>`
                }
                <span class="badge badge--${status.tone}">${status.label}</span>
              </li>`;
          })
          .join("")}</ul>`
      : empty("purple-laptop", "No projects yet", "When the Curiose team starts a project with you, it will appear here.");

    // Approval Station
    const countEl = $("[data-dash-approvals-count]");
    if (pendingApprovals.length) {
      countEl.hidden = false;
      countEl.textContent = number.format(pendingApprovals.length);
      countEl.setAttribute("aria-label", `${plural(pendingApprovals.length, "item")} pending`);
    }
    $("[data-hub-approvals]").innerHTML = pendingApprovals.length
      ? `<ul class="dash-approvals hub-approvals">${pendingApprovals
          .slice(0, 3)
          .map(
            (item) => `
            <li>
              <a class="dash-approval hub-approval" href="approvals.html#${encodeURIComponent(item.id ?? "")}">
                <span class="dash-approval__icon">${ICON.approvals}</span>
                <span class="dash-approval__main">
                  <span class="dash-approval__title">${esc(item.title)}</span>
                  <span class="hub-approval__meta">${[item.project, item.version ? `v${String(item.version).replace(/^v/i, "")}` : ""].filter(Boolean).map(esc).join(" · ")}</span>
                </span>
                <span class="badge badge--${item.status === "resubmitted" ? "info" : "danger"}">${item.status === "resubmitted" ? "Resubmitted" : "Needs review"}</span>
                <svg class="hub-approval__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
              </a>
            </li>`,
          )
          .join("")}</ul>`
      : quietEmpty(ICON.check, "You're all caught up", "When the team submits work for your review, it will appear here.");

    // Recent activity
    $("[data-hub-activity]").innerHTML = activity.length
      ? `<ol class="hub-timeline">${activity
          .map(
            (event) => `
            <li class="hub-timeline__item">
              <span class="hub-timeline__icon hub-timeline__icon--${event.tone}">${event.icon}</span>
              <div>
                <time datetime="${event.at.toISOString()}">${esc(when(event))}</time>
                <p>${esc(event.text)}</p>
              </div>
            </li>`,
          )
          .join("")}</ol>`
      : quietEmpty(ICON.bolt, "No activity yet", "Submissions, approvals and project updates will show up here.");

    // Messages (ClientMessages store, when the Messages scripts are loaded on this page)
    const threads = (window.ClientMessages?.threads(user) ?? []).filter((thread) => thread.last).slice(0, 3);
    const preview = (thread) => {
      const m = thread.last;
      const who = m.from === "client" ? "You" : String(m.author?.name ?? "Curiose team").split(/\s+/)[0];
      const text = m.body.trim() || (m.attachments.length ? `Sent ${plural(m.attachments.length, "file")}` : "");
      return `${who}: ${text}`;
    };
    const ago = (date) => {
      const offset = daysFromToday(new Date(date.getFullYear(), date.getMonth(), date.getDate()));
      return offset === 0 ? fmt(date, { hour: "numeric", minute: "2-digit" }) : offset === -1 ? "Yesterday" : fmt(date, { month: "short", day: "numeric" });
    };
    $("[data-hub-messages]").innerHTML = threads.length
      ? `<ul class="hub-messages" role="list">${threads
          .map((thread) => {
            const at = new Date(thread.last.createdAt);
            return `<li><a class="hub-message ${thread.unread ? "is-unread" : ""}" href="support.html?thread=${encodeURIComponent(thread.id)}">
              <span class="hub-message__avatar hub-message__avatar--${thread.kind}" aria-hidden="true">${thread.kind === "support" ? ICON.chat : esc(initials(thread.title))}</span>
              <span class="hub-message__main">
                <span class="hub-message__top"><span class="hub-message__title">${esc(thread.title)}</span><time datetime="${at.toISOString()}">${esc(ago(at))}</time></span>
                <span class="hub-message__preview">${esc(preview(thread))}</span>
              </span>
              ${thread.unread ? `<span class="hub-message__unread">${thread.unread}<span class="sr-only"> unread</span></span>` : ""}
            </a></li>`;
          })
          .join("")}</ul>`
      : quietEmpty(ICON.chat, "No messages yet", "Conversations with your project team will show up here.");

    // Team
    $("[data-hub-team]").innerHTML = team.length
      ? `<ul class="dash-team hub-team">${team
          .slice(0, 5)
          .map(
            (member) => `
            <li class="dash-member">
              <span class="dash-member__avatar" aria-hidden="true">${esc(initials(member.name))}</span>
              <a class="dash-member__name hub-member__link" href="team.html?person=${encodeURIComponent(normalize(member.name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))}">${esc(member.name)}</a>
              ${member.role ? `<span class="dash-member__role">${esc(member.role)}</span>` : ""}
            </li>`,
          )
          .join("")}</ul>`
      : quietEmpty(ICON.team, "No team assigned yet", "Your project team will appear here once they're assigned.");
  }

  // ---------- Hero ----------
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  $("[data-dash-date]").textContent = fmt(new Date(), { weekday: "long", month: "long", day: "numeric" });
  $("[data-dash-greeting]").textContent = firstName ? `${greeting}, ${firstName}` : greeting;

  const overdue = deadlines.filter(({ due }) => daysFromToday(due) < 0).length;
  const summaryParts = [
    todayEvents.length ? `${plural(todayEvents.length, "event")} today` : "a clear calendar today",
    activeProjects.length ? plural(activeProjects.length, "active project") : "no active projects yet",
  ];
  const attention = [
    overdue ? `${plural(overdue, "task")} ${overdue === 1 ? "is" : "are"} overdue` : "",
    !isAdmin && pendingApprovals.length
      ? `${plural(pendingApprovals.length, "item")} ${pendingApprovals.length === 1 ? "needs" : "need"} your review`
      : "",
  ].filter(Boolean);
  $("[data-dash-summary]").textContent =
    `You have ${summaryParts.join(" and ")}.` + (attention.length ? ` ${capitalize(attention.join(", and "))}.` : "");

  // ---------- Quick actions (menu button pattern) ----------
  const ACTIONS = isAdmin
    ? [
        { label: "New project", href: "projects.html#new", icon: ICON.plus },
        { label: "Add client", href: "clients.html#new", icon: ICON.userPlus },
        { label: "Book a meeting", href: "calendar.html#new", icon: ICON.calendar },
        { label: "New announcement", href: "announcements.html#new", icon: ICON.megaphone },
        { label: "Support tickets", href: "ticket.html", icon: ICON.ticket },
      ]
    : [
        { label: "Book a meeting", href: "calendar.html#new", icon: ICON.calendar },
        { label: "Review approvals", href: "approvals.html", icon: ICON.approvals },
        { label: "Message the team", href: "support.html", icon: ICON.chat },
        { label: "Shared files", href: "files.html", icon: ICON.files },
      ];
  const menuButton = $("#quick-actions-button");
  const menuList = $("[data-quick-actions-list]");
  menuList.innerHTML = ACTIONS.map(
    (action) => `<li role="none"><a role="menuitem" tabindex="-1" class="menu__item" href="${action.href}">${action.icon}<span>${esc(action.label)}</span></a></li>`,
  ).join("");
  const menuItems = [...menuList.querySelectorAll("[role=menuitem]")];
  const setMenu = (open, { focus = "first", restore = true } = {}) => {
    menuList.hidden = !open;
    menuButton.setAttribute("aria-expanded", String(open));
    if (open) (focus === "last" ? menuItems.at(-1) : menuItems[0])?.focus();
    else if (restore) menuButton.focus();
  };
  menuButton.addEventListener("click", () => setMenu(menuList.hidden));
  menuButton.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setMenu(true, { focus: event.key === "ArrowUp" ? "last" : "first" });
    }
  });
  menuList.addEventListener("keydown", (event) => {
    const index = menuItems.indexOf(document.activeElement);
    const move = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (move) {
      event.preventDefault();
      menuItems[(index + move + menuItems.length) % menuItems.length].focus();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      (event.key === "Home" ? menuItems[0] : menuItems.at(-1)).focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setMenu(false);
    } else if (event.key === "Tab") {
      setMenu(false, { restore: false });
    }
  });
  document.addEventListener("click", (event) => {
    if (!menuList.hidden && !event.target.closest("[data-quick-actions]")) setMenu(false, { restore: false });
  });

  // ---------- Stats ----------
  const nextToday = todayEvents.find((event) => event.time !== "All day");
  const dueThisWeek = deadlines.filter(({ due }) => daysFromToday(due) >= 0 && daysFromToday(due) < 7).length;
  const stats = [
    {
      label: "Active projects",
      icon: ICON.projects,
      tone: "accent",
      value: activeProjects.length,
      note: activeProjects.length
        ? `${number.format(activeProjects.filter((p) => p.status === "in-progress").length)} in progress`
        : "None yet",
    },
    {
      label: "Due this week",
      icon: ICON.clock,
      tone: "coral",
      value: dueThisWeek,
      note: overdue ? `${number.format(overdue)} overdue` : "Nothing overdue",
      alert: overdue > 0,
    },
    isAdmin
      ? {
          label: "Events today",
          icon: ICON.calendar,
          tone: "lavender",
          value: todayEvents.length,
          note: nextToday ? `Next at ${displayTime(nextToday)}` : todayEvents.length ? "All-day" : "Calendar is clear",
        }
      : {
          label: "Pending approvals",
          icon: ICON.approvals,
          tone: "lavender",
          value: pendingApprovals.length,
          note: pendingApprovals.length ? "Waiting for your decision" : "You're all caught up",
        },
    isAdmin
      ? { label: "Active clients", icon: ICON.clients, tone: "sky", value: activeClients, note: "From user management" }
      : {
          label: "Meetings this week",
          icon: ICON.calendar,
          tone: "sky",
          value: weekEvents.length,
          note: nextToday ? `Today at ${displayTime(nextToday)}` : "Book from the calendar",
        },
  ];
  $("[data-dash-stats]").innerHTML = stats
    .map(
      (stat) => `
        <li class="dash-stat card">
          <span class="dash-stat__icon dash-stat__icon--${stat.tone}">${stat.icon}</span>
          <p class="dash-stat__value">${number.format(stat.value)}</p>
          <p class="dash-stat__label">${esc(stat.label)}</p>
          <p class="dash-stat__note ${stat.alert ? "is-danger" : ""}">${esc(stat.note)}</p>
        </li>`,
    )
    .join("");

  // ---------- Panels ----------
  // Projects table
  const projectsEl = $("[data-dash-projects]");
  if (!isAdmin) $("[data-dash-projects-link]").href = "my-projects.html";
  if (!activeProjects.length) {
    projectsEl.innerHTML = isAdmin
      ? empty("purple-laptop", "No active projects", "Create a project to track its timeline and progress here.",
          `<a class="btn btn--secondary btn--sm" href="projects.html#new">New project</a>`)
      : empty("purple-laptop", "No active projects", "When the Curiose team starts a project with you, it will appear here.");
  } else {
    projectsEl.innerHTML = `
      <div class="dash-table-wrap">
        <table class="dash-table">
          <thead>
            <tr><th scope="col">Project</th><th scope="col">Progress</th><th scope="col">Status</th><th scope="col">Due</th></tr>
          </thead>
          <tbody>${activeProjects
            .slice(0, 5)
            .map((project) => {
              const status = STATUS[project.status];
              const end = parseDay(project.endDate);
              const late = end && daysFromToday(end) < 0;
              return `
                <tr class="dash-project">
                  <td class="dash-project__main">
                    <a class="dash-project__name" href="project-plan.html?id=${encodeURIComponent(project.id)}">${esc(project.name)}</a>
                    ${isAdmin && project.client ? `<span class="dash-project__meta">${esc(project.client)}</span>` : ""}
                  </td>
                  <td class="dash-project__progress">${
                    project.progress === null
                      ? `<span class="dash-project__progress-label">No tasks yet</span>`
                      : `<div class="dash-progress"><div class="progress" role="progressbar" aria-label="${esc(project.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${project.progress}"><span style="width:${project.progress}%"></span></div>
                         <span class="dash-project__progress-label">${project.progress}%</span></div>`
                  }</td>
                  <td><span class="badge badge--${status.tone}">${status.label}</span></td>
                  <td class="dash-project__due ${late ? "is-danger" : ""}">${
                    end ? `<time datetime="${dayKey(end)}">${esc(fmt(end, { month: "short", day: "numeric" }))}</time>${late ? `<span class="sr-only"> (overdue)</span>` : ""}` : "Not set"
                  }</td>
                </tr>`;
            })
            .join("")}</tbody>
        </table>
      </div>`;
  }

  // Deadlines
  const deadlinesEl = $("[data-dash-deadlines]");
  if (!deadlines.length) {
    deadlinesEl.innerHTML = quietEmpty(ICON.check, "No deadlines coming up", "Timeline tasks due in the next two weeks show up here.");
  } else {
    deadlinesEl.innerHTML = `<ul class="dash-deadlines">${deadlines
      .slice(0, 5)
      .map(({ task, project, due }) => {
        const offset = daysFromToday(due);
        const when = offset < 0 ? `${plural(-offset, "day")} overdue` : relative.format(offset, "day");
        return `
          <li class="dash-deadline ${offset < 0 ? "is-overdue" : ""}">
            <time class="dash-deadline__date" datetime="${dayKey(due)}">
              <span>${fmt(due, { month: "short" })}</span><strong>${due.getDate()}</strong>
            </time>
            <div class="dash-deadline__main">
              <a class="dash-deadline__task" href="project-plan.html?id=${encodeURIComponent(project.id)}">${esc(task.name)}</a>
              <p>${esc(project.name)}${task.assignee ? ` · ${esc(task.assignee)}` : ""}</p>
            </div>
            <span class="dash-deadline__when">${esc(capitalize(when))}</span>
          </li>`;
      })
      .join("")}</ul>`;
  }

  // This week
  const scheduleEl = $("[data-dash-schedule]");
  if (zohoSession.connected !== true) {
    $("[data-dash-schedule-caption]").textContent = "Next 7 days · Zoho not connected";
  }
  if (!weekEvents.length) {
    scheduleEl.innerHTML = empty("pink-clipboard", "Your week is clear", "No events in the next 7 days.",
      `<a class="btn btn--secondary btn--sm" href="calendar.html#new">Book a meeting</a>`);
  } else {
    const byDay = new Map();
    for (const event of weekEvents) byDay.set(event.date, [...(byDay.get(event.date) || []), event]);
    scheduleEl.innerHTML = [...byDay]
      .slice(0, 4)
      .map(([key, events]) => {
        const date = parseDay(key);
        const offset = daysFromToday(date);
        const label = offset <= 1 ? relative.format(offset, "day") : fmt(date, { weekday: "long" });
        return `
          <section class="dash-day" aria-label="${esc(fmt(date, { weekday: "long", month: "long", day: "numeric" }))}">
            <h3 class="dash-day__label">${esc(capitalize(label))}
              <span>${esc(fmt(date, { month: "short", day: "numeric" }))}</span></h3>
            <ul class="dash-events">
              ${events
                .map(
                  (event) => `
                <li class="dash-event dash-event--${event.source}">
                  <time>${esc(displayTime(event))}</time>
                  <span>${esc(event.title)}</span>
                </li>`,
                )
                .join("")}
            </ul>
          </section>`;
      })
      .join("");
  }

  // Pending approvals
  const approvalsEl = $("[data-dash-approvals]");
  const approvalsCount = $("[data-dash-approvals-count]");
  if (!isAdmin) $("[data-dash-approvals-caption]").textContent = "Deliverables waiting for your decision.";
  if (pendingApprovals.length) {
    approvalsCount.hidden = false;
    approvalsCount.textContent = number.format(pendingApprovals.length);
    approvalsCount.setAttribute("aria-label", `${plural(pendingApprovals.length, "item")} pending`);
  }
  if (!pendingApprovals.length) {
    approvalsEl.innerHTML = quietEmpty(
      ICON.approvals,
      isAdmin ? "Nothing awaiting clients" : "You're all caught up",
      isAdmin
        ? "Deliverables you submit for client review will be listed here."
        : "When the team submits work for your review, it will appear here.",
      isAdmin ? "" : `<a class="btn btn--secondary btn--sm" href="approvals.html">Open Approval Station</a>`,
    );
  } else {
    approvalsEl.innerHTML = `<ul class="dash-approvals">${pendingApprovals
      .slice(0, 4)
      .map(
        (item) => `
          <li class="dash-approval">
            <span class="dash-approval__icon">${ICON.approvals}</span>
            <div class="dash-approval__main">
              <a class="dash-approval__title" href="approvals.html#${encodeURIComponent(item.id ?? "")}">${esc(item.title)}</a>
              <p>${[item.project, item.version ? `v${String(item.version).replace(/^v/i, "")}` : ""].filter(Boolean).map(esc).join(" · ")}</p>
            </div>
            <span class="badge badge--${item.status === "resubmitted" ? "info" : "warning"}">${item.status === "resubmitted" ? "Resubmitted" : "Pending"}</span>
          </li>`,
      )
      .join("")}</ul>`;
  }

  // Team
  const teamEl = $("[data-dash-team]");
  const teamLink = $("[data-dash-team-link]");
  if (!isAdmin) {
    $("[data-dash-team-title]").textContent = "My Team";
    $("[data-dash-team-caption]").textContent = "The Curiose people on your projects.";
    teamLink.href = "team.html";
    teamLink.textContent = "View team";
  }
  if (!team.length) {
    teamEl.innerHTML = isAdmin
      ? quietEmpty(ICON.userPlus, "No team members yet", "Add admins in User Management to see your team here.")
      : quietEmpty(ICON.userPlus, "No team assigned yet", "Your project team will appear here once they're assigned.");
  } else {
    teamEl.innerHTML = `<ul class="dash-team">${team
      .slice(0, 6)
      .map(
        (member) => `
          <li class="dash-member">
            <span class="dash-member__avatar" aria-hidden="true">${esc(initials(member.name))}</span>
            <span class="dash-member__name">${esc(member.name)}</span>
            ${member.role ? `<span class="dash-member__role">${esc(member.role)}</span>` : ""}
          </li>`,
      )
      .join("")}</ul>`;
  }
})();
