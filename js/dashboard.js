// Dashboard: a read-only summary of real workspace data.
// Sources: projects + timelines (localStorage), calendar events (local + cached Zoho
// session), managed users (admins only). Nothing here is sample data. Every panel
// shows an empty state until there is something real to show.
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

  const allProjects = asArray(readJSON(localStorage, "curiose.projects", [])).filter(
    (project) => project && typeof project.id === "string" && typeof project.name === "string" && STATUS[project.status],
  );
  // Clients only see projects assigned to them (matched by name or email).
  const projects = isAdmin
    ? allProjects
    : allProjects.filter((project) =>
        [normalize(user.name), normalize(user.email)].includes(normalize(project.client)),
      );

  const withPlans = projects.map((project) => {
    const plan = readJSON(localStorage, `curiose.projectPlan.${project.id}`, null);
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

  const activeClients = isAdmin
    ? asArray(readJSON(localStorage, "curious.managed-users", [])).filter(
        (person) => person?.role === "client" && person?.status === "active",
      ).length
    : null;

  // ---------- Hero ----------
  const hour = new Date().getHours();
  const firstName = String(user.name || "").trim().split(/\s+/)[0];
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  $("[data-dash-date]").textContent = fmt(new Date(), { weekday: "long", month: "long", day: "numeric" });
  $("[data-dash-greeting]").textContent = firstName ? `${greeting}, ${firstName}` : greeting;

  const summaryParts = [];
  summaryParts.push(todayEvents.length ? `${plural(todayEvents.length, "event")} today` : "a clear calendar today");
  summaryParts.push(activeProjects.length ? plural(activeProjects.length, "active project") : "no active projects yet");
  const overdue = deadlines.filter(({ due }) => daysFromToday(due) < 0).length;
  $("[data-dash-summary]").textContent =
    `You have ${summaryParts.join(" and ")}.` +
    (overdue ? ` ${plural(overdue, "task")} ${overdue === 1 ? "is" : "are"} overdue.` : "");

  $("[data-dash-actions]").innerHTML = isAdmin
    ? `<a class="btn btn--primary" href="projects.html#new">
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>New Project</a>
       <a class="btn btn--secondary" href="calendar.html">Open Calendar</a>`
    : `<a class="btn btn--primary" href="calendar.html">Open Calendar</a>`;

  // ---------- Stats ----------
  const nextToday = todayEvents.find((event) => event.time !== "All day");
  const dueThisWeek = deadlines.filter(({ due }) => daysFromToday(due) >= 0 && daysFromToday(due) < 7).length;
  const stats = [
    {
      label: "Active projects",
      value: activeProjects.length,
      note: activeProjects.length
        ? `${number.format(activeProjects.filter((p) => p.status === "in-progress").length)} in progress`
        : "None yet",
    },
    {
      label: "Due this week",
      value: dueThisWeek,
      note: overdue ? `${number.format(overdue)} overdue` : "Nothing overdue",
      tone: overdue ? "danger" : "",
    },
    {
      label: "Events today",
      value: todayEvents.length,
      note: nextToday ? `Next at ${displayTime(nextToday)}` : todayEvents.length ? "All-day" : "Calendar is clear",
    },
    isAdmin
      ? { label: "Active clients", value: activeClients, note: "From user management" }
      : { label: "Completed", value: completedCount, note: plural(completedCount, "project") + " delivered" },
  ];
  $("[data-dash-stats]").innerHTML = stats
    .map(
      (stat) => `
        <div class="dash-stat">
          <dt>${esc(stat.label)}</dt>
          <dd class="dash-stat__value">${number.format(stat.value)}</dd>
          <dd class="dash-stat__note ${stat.tone ? `is-${stat.tone}` : ""}">${esc(stat.note)}</dd>
        </div>`,
    )
    .join("");

  // ---------- Panels ----------
  const empty = (mascot, title, body, action = "") => `
    <div class="empty-panel">
      <img src="../../assets/mascot-${mascot}-sm.png" alt="" width="96" height="88" loading="lazy">
      <h3>${title}</h3>
      <p>${body}</p>
      ${action}
    </div>`;

  const projectsEl = $("[data-dash-projects]");
  if (!isAdmin) $("[data-dash-projects-link]").remove();
  if (!activeProjects.length) {
    projectsEl.innerHTML = isAdmin
      ? empty("lime", "No active projects", "Create a project to track its timeline and progress here.",
          `<a class="btn btn--secondary btn--sm" href="projects.html#new">New Project</a>`)
      : empty("lime", "No active projects", "When the Curiose team starts a project with you, it will appear here.");
  } else {
    projectsEl.innerHTML = `<ul class="dash-projects">${activeProjects
      .slice(0, 5)
      .map((project) => {
        const status = STATUS[project.status];
        const end = parseDay(project.endDate);
        const offset = end ? daysFromToday(end) : null;
        const dueText = end
          ? offset < 0
            ? `Overdue · ended ${fmt(end, { month: "short", day: "numeric" })}`
            : `Due ${fmt(end, { month: "short", day: "numeric" })}`
          : "No end date";
        return `
          <li class="dash-project">
            <div class="dash-project__main">
              <a class="dash-project__name" href="project-plan.html?id=${encodeURIComponent(project.id)}">${esc(project.name)}</a>
              <p class="dash-project__meta">${isAdmin && project.client ? `${esc(project.client)} · ` : ""}<span class="${offset !== null && offset < 0 ? "is-danger" : ""}">${esc(dueText)}</span></p>
            </div>
            <span class="badge badge--${status.tone}">${status.label}</span>
            <div class="dash-project__progress">
              ${
                project.progress === null
                  ? `<span class="dash-project__progress-label">No tasks yet</span>`
                  : `<div class="progress" role="progressbar" aria-label="${esc(project.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${project.progress}"><span style="width:${project.progress}%"></span></div>
                     <span class="dash-project__progress-label">${project.progress}% · ${project.done}/${project.tasks.length} tasks</span>`
              }
            </div>
          </li>`;
      })
      .join("")}</ul>`;
  }

  const deadlinesEl = $("[data-dash-deadlines]");
  if (!deadlines.length) {
    deadlinesEl.innerHTML = empty("coral", "No deadlines coming up", "Nothing is due in the next two weeks. Timeline tasks with end dates show up here.");
  } else {
    deadlinesEl.innerHTML = `<ul class="dash-deadlines">${deadlines
      .slice(0, 6)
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
            <span class="dash-deadline__when">${esc(when.charAt(0).toUpperCase() + when.slice(1))}</span>
          </li>`;
      })
      .join("")}</ul>`;
  }

  const scheduleEl = $("[data-dash-schedule]");
  if (zohoSession.connected !== true) {
    $("[data-dash-schedule-caption]").textContent = "Next 7 days · Zoho not connected";
  }
  if (!weekEvents.length) {
    scheduleEl.innerHTML = empty("lavender", "Your week is clear", "No events in the next 7 days.",
      `<a class="btn btn--secondary btn--sm" href="calendar.html">Plan Something</a>`);
  } else {
    const byDay = new Map();
    for (const event of weekEvents) byDay.set(event.date, [...(byDay.get(event.date) || []), event]);
    scheduleEl.innerHTML = [...byDay]
      .map(([key, events]) => {
        const date = parseDay(key);
        const offset = daysFromToday(date);
        const label = offset <= 1 ? relative.format(offset, "day") : fmt(date, { weekday: "long" });
        return `
          <section class="dash-day" aria-label="${esc(fmt(date, { weekday: "long", month: "long", day: "numeric" }))}">
            <h3 class="dash-day__label">${esc(label.charAt(0).toUpperCase() + label.slice(1))}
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
})();
