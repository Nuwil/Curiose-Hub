// Shared rendering helpers for the client Projects list and project page.
const ProjectUI = (() => {
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
  const ICON = {
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    filter: svg('<path d="M4 6h16M7 12h10M10 18h4"/>'),
    sliders: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    list: svg('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    board: svg('<rect x="3.5" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="16.5" y="4" width="4" height="7" rx="1.5"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    chevronDown: svg('<path d="m6 9 6 6 6-6"/>'),
    chevronRight: svg('<path d="m9 6 6 6-6 6"/>'),
    chevronLeft: svg('<path d="m15 6-6 6 6 6"/>'),
    check: svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    calendar: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M7.5 3v4M16.5 3v4M3.5 9.5h17"/>'),
    flag: svg('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
    pulse: svg('<path d="M3 12h4l2.5-6 5 12 2.5-6h4"/>'),
    layers: svg('<path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8z"/><path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5"/>'),
    user: svg('<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>'),
    team: svg('<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8"/>'),
    approvals: svg('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 4.5V3h6v1.5M9 13l2 2 4-4"/>'),
    files: svg('<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
    file: svg('<path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z"/><path d="M14 3.5v5h5"/>'),
    image: svg('<rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="9" cy="9.5" r="1.8"/><path d="m20.5 16-5-5L6 20"/>'),
    sheet: svg('<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M4 9.5h16M4 15h16M10 9.5v11"/>'),
    archive: svg('<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>'),
    download: svg('<path d="M12 4.5V15M7.5 10.5 12 15l4.5-4.5M4.5 19.5h15"/>'),
    chat: svg('<path d="M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    bell: svg('<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>'),
    bellOff: svg('<path d="M8.7 3.9A6 6 0 0 1 18 9c0 3 .6 4.9 1.3 6M17 16.5H3.5S6 15 6 9c0-.9.2-1.8.6-2.6M10.3 20a2 2 0 0 0 3.4 0M3 3l18 18"/>'),
    upload: svg('<path d="M12 15V4.5M7.5 9 12 4.5 16.5 9M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>'),
    bolt: svg('<path d="M13 3 4.5 13.5H11L10 21l8.5-10.5H12z"/>'),
    pause: svg('<path d="M9 5v14M15 5v14"/>'),
    arrowRight: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    external: svg('<path d="M7 17 17 7M8 7h9v9"/>'),
    lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  };

  // ---------- Dates ----------
  const DAY = 86_400_000;
  const today = () => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    return date;
  };
  const daysFromToday = (date) => Math.round((new Date(date.getFullYear(), date.getMonth(), date.getDate()) - today()) / DAY);
  const fmt = (date, options) => new Intl.DateTimeFormat(undefined, options).format(date);
  const shortDate = (date) =>
    fmt(date, date.getFullYear() === today().getFullYear() ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  const longDate = (date) => fmt(date, { month: "long", day: "numeric", year: "numeric" });
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

  function relativeDay(date) {
    const offset = daysFromToday(date);
    if (Math.abs(offset) < 7) return capitalize(rtf.format(offset, "day"));
    if (Math.abs(offset) < 35) return capitalize(rtf.format(Math.round(offset / 7), "week"));
    return shortDate(date);
  }

  function relativeTime(date) {
    const minutes = Math.round((date - Date.now()) / 60000);
    if (Math.abs(minutes) < 1) return "Just now";
    if (Math.abs(minutes) < 60) return capitalize(rtf.format(minutes, "minute"));
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24 && daysFromToday(date) === 0) return capitalize(rtf.format(hours, "hour"));
    return relativeDay(date);
  }

  // Due label for a target date, with tone for overdue / due soon.
  function due(project) {
    if (!project.end) return { text: "No target date", tone: "muted" };
    const offset = daysFromToday(project.end);
    if (project.status === "completed") return { text: `Delivered ${shortDate(project.end)}`, tone: "muted" };
    if (offset < 0) return { text: `Overdue · ${shortDate(project.end)}`, tone: "danger" };
    if (offset === 0) return { text: "Due today", tone: "warning" };
    if (offset <= 7) return { text: `Due ${relativeDay(project.end).toLowerCase()}`, tone: "warning" };
    return { text: `Due ${shortDate(project.end)}`, tone: "muted" };
  }

  // ---------- People & visuals ----------
  const initials = (name) =>
    String(name).trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase() || "?";
  const AVATAR_TONES = ["lime", "lavender", "sky", "coral"];
  const hash = (text) => [...String(text)].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const toneFor = (text) => AVATAR_TONES[hash(text) % AVATAR_TONES.length];

  const avatar = (person, size = "") =>
    `<span class="cp-avatar cp-avatar--${toneFor(person.name)} ${size ? `cp-avatar--${size}` : ""}" title="${esc(person.name)}${person.role ? ` · ${esc(person.role)}` : ""}" aria-hidden="true">${esc(initials(person.name))}</span>`;

  const avatarStack = (people, max = 3) => {
    if (!people.length) return "";
    const shown = people.slice(0, max);
    const extra = people.length - shown.length;
    return `<span class="cp-stack" aria-label="${esc(people.map((p) => p.name).join(", "))}" role="img">${shown.map((p) => avatar(p, "sm")).join("")}${
      extra > 0 ? `<span class="cp-avatar cp-avatar--sm cp-avatar--more" aria-hidden="true">+${extra}</span>` : ""
    }</span>`;
  };

  const thumb = (project, size = "") =>
    `<span class="cp-thumb cp-thumb--${toneFor(project.id)} ${size ? `cp-thumb--${size}` : ""}" aria-hidden="true">${esc(initials(project.name))}</span>`;

  const statusBadge = (project) =>
    `<span class="badge badge--${project.statusInfo.tone}">${esc(project.statusInfo.label)}</span>`;

  const healthPill = (health, { compact = false } = {}) =>
    health
      ? `<span class="cp-health cp-health--${health.tone}" ${compact ? `title="${esc(health.label)}"` : ""}><i aria-hidden="true"></i><span class="${compact ? "sr-only" : ""}">${esc(health.label)}</span></span>`
      : `<span class="cp-health cp-health--none"><i aria-hidden="true"></i><span class="${compact ? "sr-only" : ""}">No update yet</span></span>`;

  // Circular progress (SVG ring), used in rows and cards.
  function ring(value, label) {
    if (value === null) return `<span class="cp-ring cp-ring--empty" title="No tasks yet"><span class="sr-only">${esc(label)}: no tasks yet</span></span>`;
    const r = 7;
    const c = 2 * Math.PI * r;
    return `<span class="cp-ring" role="img" aria-label="${esc(label)}: ${value}% complete">
      <svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="${r}" class="cp-ring__track"/><circle cx="9" cy="9" r="${r}" class="cp-ring__value" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - value / 100)}"/></svg>
      <span class="cp-ring__label" aria-hidden="true">${value}%</span></span>`;
  }

  const bar = (value, label) =>
    `<div class="progress" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value ?? 0}"><span style="width:${value ?? 0}%"></span></div>`;

  // ---------- Toast (polite live region) ----------
  let toastTimer;
  function toast(message) {
    let el = document.querySelector(".cp-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "cp-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.append(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3200);
  }

  // Link to a person's profile on My Team (slug matches ClientTeam.slug).
  const personUrl = (name, projectId) =>
    `team.html?person=${String(name ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}${projectId ? `&project=${encodeURIComponent(projectId)}` : ""}`;

  const previewBadge = () =>
    `<span class="cp-preview" title="These projects are sample data for previewing the page. Real projects appear once the backend is connected.">Preview data</span>`;

  return {
    esc, ICON, fmt, shortDate, longDate, relativeDay, relativeTime, daysFromToday, due,
    initials, avatar, avatarStack, thumb, statusBadge, healthPill, ring, bar, toast, previewBadge, personUrl,
  };
})();

window.ProjectUI = ProjectUI;
