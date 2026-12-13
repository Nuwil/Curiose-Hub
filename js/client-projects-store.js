// Client Projects store: the one place the client Projects pages read data from.
//
// Real sources (same contracts as dashboard.js / projects.js / project-plan.js):
//   curiose.projects               [{ id, name, client, status, startDate, endDate, ... }]
//   curiose.projectPlan.<id>       { sections: [{ id, name, tasks: [{ name, status, startDate, endDate, assignee }] }] }
//   curiose.approvals              [{ id, title, project, version, status, submittedAt, decidedAt }]
//   curiose.projectComments.<id>   [{ id, body, author, createdAt }]   (written by the project page)
//   curiose.projectFollows         { [projectId]: true }
//   curiose.files.uploads          [{ id, projectId, folder, name, type, bytes, mime, version, uploadedBy, updatedAt }]
//                                   (metadata only: the mock never stores file contents)
//
// Optional project fields the pages use when present (the backend can add them later):
//   summary, description, health (on-track | at-risk | off-track), stage, stages[],
//   lead { name, role }, team [{ name, role }], files [], updates [], activity [], updatedAt
//   files[]: { id?, name, folder, type, size | bytes, version, updatedAt, uploadedBy, note?, versions?[] }
//
// Preview data: if js/mock/client-projects.mock.js is loaded it sets window.CURIOSE_MOCK_PROJECTS.
// Those records stay in memory only, are flagged `mock: true`, and are never written to storage.
// Remove that one <script> tag to turn the preview off.
const ClientProjects = (() => {
  const STATUS = {
    planning: { label: "Planning", tone: "info", order: 1 },
    "in-progress": { label: "In Progress", tone: "success", order: 0 },
    "on-hold": { label: "On Hold", tone: "warning", order: 2 },
    completed: { label: "Completed", tone: "sky", order: 3 },
  };
  const HEALTH = {
    "on-track": { label: "On track", tone: "success", order: 2 },
    "at-risk": { label: "At risk", tone: "warning", order: 1 },
    "off-track": { label: "Off track", tone: "danger", order: 0 },
  };
  // Development Plan §4.3. A project may configure a subset via `stages`.
  const STAGES = [
    "Discovery", "Proposal", "Agreement", "Onboarding", "Planning", "Design & Development",
    "Internal QA", "Client Review", "Revisions", "Final Approval", "Deployment", "Maintenance",
  ];
  // Approval Station statuses (§4.4). Drafts are internal and never shown to clients.
  const APPROVAL = {
    "pending-review": { label: "Needs your review", tone: "danger", needsClient: true },
    resubmitted: { label: "Resubmitted", tone: "info", needsClient: true },
    "changes-requested": { label: "Changes requested", tone: "warning", needsClient: false },
    approved: { label: "Approved", tone: "success", needsClient: false },
  };

  // Shared Files folders (Development Plan §4.5). `clientUpload`: clients may add files here;
  // every other folder is read-only for clients and filled by the project team.
  const FOLDERS = [
    { name: "Agreements", clientUpload: false, hint: "Service agreement, SOW and change orders" },
    { name: "Project documents", clientUpload: true, hint: "Briefs, content and documents you share" },
    { name: "References", clientUpload: true, hint: "Inspiration, examples and existing material" },
    { name: "Design assets", clientUpload: false, hint: "Designs and brand assets from the team" },
    { name: "Development files", clientUpload: false, hint: "Builds, exports and technical files" },
    { name: "Final deliverables", clientUpload: false, hint: "Approved, final versions to keep" },
  ];
  const UPLOAD_LIMIT = 25 * 1024 * 1024;
  const UPLOAD_TYPES = /\.(pdf|docx?|xlsx?|csv|pptx?|txt|md|png|jpe?g|gif|webp|svg|zip|fig|sketch|ai|psd)$/i;

  const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes)) return "";
    if (bytes < 1024) return `${bytes} B`;
    const units = ["KB", "MB", "GB"];
    let value = bytes / 1024;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
  };
  const typeFromName = (name) => {
    const ext = String(name).split(".").pop().toLowerCase();
    if (ext === "pdf") return "pdf";
    if (["fig", "sketch", "ai", "psd"].includes(ext)) return "design";
    if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
    if (["xls", "xlsx", "csv"].includes(ext)) return "sheet";
    if (["zip"].includes(ext)) return "archive";
    return "doc";
  };
  const slug = (text) => String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const readJSON = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const writeJSON = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  };
  const asArray = (value) => (Array.isArray(value) ? value : []);
  const norm = (value) => String(value ?? "").trim().toLowerCase();
  const isDone = (task) => ["done", "complete", "completed"].includes(norm(task?.status));
  const isActiveTask = (task) => ["in progress", "in-progress", "active"].includes(norm(task?.status));

  const parseDay = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
    const date = new Date(`${value.slice(0, 10)}T00:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const parseStamp = (value) => {
    const date = new Date(String(value ?? ""));
    return Number.isNaN(date.getTime()) ? null : date;
  };

  function milestonesFrom(plan) {
    return asArray(plan?.sections)
      .filter((section) => section && typeof section.name === "string")
      .map((section, index) => {
        const tasks = asArray(section.tasks).filter((task) => task && typeof task.name === "string");
        const done = tasks.filter(isDone).length;
        const starts = tasks.map((task) => parseDay(task.startDate)).filter(Boolean);
        const ends = tasks.map((task) => parseDay(task.endDate)).filter(Boolean);
        const state = tasks.length && done === tasks.length
          ? "done"
          : done || tasks.some(isActiveTask) ? "active" : "upcoming";
        return {
          id: section.id ?? `section-${index}`,
          name: section.name,
          tasks,
          done,
          total: tasks.length,
          progress: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
          start: starts.length ? new Date(Math.min(...starts)) : null,
          end: ends.length ? new Date(Math.max(...ends)) : null,
          state,
        };
      });
  }

  function filesFor(raw, uploads) {
    const own = asArray(raw.files).filter((file) => file && typeof file.name === "string");
    const added = uploads.filter((file) => file.projectId === raw.id);
    return [...own, ...added]
      .map((file) => {
        const updatedAt = parseStamp(file.updatedAt);
        const version = String(file.version ?? "1").replace(/^v/i, "");
        const versions = asArray(file.versions).length
          ? file.versions
          : [{ version, updatedAt: file.updatedAt, by: file.uploadedBy, note: file.note }];
        return {
          ...file,
          id: file.id ?? `${raw.id}--${slug(file.folder ?? "general")}--${slug(file.name)}`,
          projectId: raw.id,
          projectName: raw.name,
          folder: file.folder || "Project documents",
          type: file.type || typeFromName(file.name),
          size: file.size ?? formatBytes(file.bytes),
          version,
          updated: updatedAt,
          uploadedBy: file.uploadedBy ?? "Curiose team",
          versions: versions
            .map((v) => ({ ...v, version: String(v.version ?? "1").replace(/^v/i, ""), at: parseStamp(v.updatedAt) }))
            .sort((a, b) => Number(b.version) - Number(a.version)),
          uploaded: Boolean(file.uploaded),
        };
      })
      .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
  }

  function normalize(raw, approvals, uploads = []) {
    const plan = raw.plan ?? readJSON(`curiose.projectPlan.${raw.id}`, null);
    const milestones = milestonesFrom(plan);
    const total = milestones.reduce((sum, m) => sum + m.total, 0);
    const done = milestones.reduce((sum, m) => sum + m.done, 0);
    const progress = raw.status === "completed" ? 100 : total ? Math.round((done / total) * 100) : null;
    const stages = asArray(raw.stages).filter((s) => typeof s === "string").length
      ? raw.stages.filter((s) => typeof s === "string")
      : null;
    const projectApprovals = approvals
      .filter((item) => norm(item.project) === norm(raw.name) || item.projectId === raw.id)
      .filter((item) => APPROVAL[item.status])
      .sort((a, b) => String(b.submittedAt ?? "").localeCompare(String(a.submittedAt ?? "")));
    const team = asArray(raw.team)
      .map((member) => (typeof member === "string" ? { name: member } : member))
      .filter((member) => member && typeof member.name === "string" && member.name.trim());
    const lead = raw.lead && typeof raw.lead.name === "string" ? raw.lead : null;
    const comments = asArray(readJSON(`curiose.projectComments.${raw.id}`, []));

    return {
      ...raw,
      statusInfo: STATUS[raw.status],
      healthInfo: HEALTH[raw.health] ?? null,
      start: parseDay(raw.startDate),
      end: parseDay(raw.endDate),
      updated: parseStamp(raw.updatedAt) ?? parseDay(raw.startDate),
      stage: typeof raw.stage === "string" ? raw.stage : null,
      stages,
      milestones,
      tasksTotal: total,
      tasksDone: done,
      progress,
      approvals: projectApprovals,
      needsReview: projectApprovals.filter((item) => APPROVAL[item.status].needsClient).length,
      lead,
      team: lead && !team.some((m) => norm(m.name) === norm(lead.name)) ? [lead, ...team] : team,
      files: filesFor(raw, uploads),
      updates: asArray(raw.updates)
        .filter((u) => u && typeof u.body === "string")
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
      activity: asArray(raw.activity).filter((a) => a && typeof a.text === "string"),
      comments,
      following: Boolean(readJSON("curiose.projectFollows", {})[raw.id]),
    };
  }

  function rawProjects(user) {
    const mine = (project) => [norm(user.name), norm(user.email)].includes(norm(project.client));
    const valid = (project) => project && typeof project.id === "string" && typeof project.name === "string" && STATUS[project.status];
    const real = asArray(readJSON("curiose.projects", [])).filter(valid).filter(mine);
    const mock = asArray(window.CURIOSE_MOCK_PROJECTS).filter(valid).map((p) => ({ ...p, mock: true }));
    const ids = new Set(real.map((p) => p.id));
    return [...real, ...mock.filter((p) => !ids.has(p.id))];
  }

  function allApprovals() {
    const real = asArray(readJSON("curiose.approvals", []));
    const mock = asArray(window.CURIOSE_MOCK_APPROVALS);
    return [...real, ...mock].filter((item) => item && typeof item.title === "string");
  }

  return {
    STATUS,
    HEALTH,
    STAGES,
    APPROVAL,
    FOLDERS,
    UPLOAD_LIMIT,
    formatBytes,
    parseDay,
    parseStamp,

    list(user) {
      if (!user) return [];
      const approvals = allApprovals();
      const uploads = asArray(readJSON("curiose.files.uploads", [])).filter((f) => f && typeof f.name === "string");
      return rawProjects(user).map((raw) => normalize(raw, approvals, uploads));
    },

    get(user, id) {
      return this.list(user).find((project) => project.id === id) ?? null;
    },

    usesPreviewData() {
      return asArray(window.CURIOSE_MOCK_PROJECTS).length > 0;
    },

    // Every file the client can see, newest first, each tagged with its project.
    files(user) {
      return this.list(user)
        .flatMap((project) => project.files.map((file) => ({ ...file, project })))
        .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
    },

    // Validates like the real upload will (type, size, permitted folder) before recording metadata.
    validateUpload(file, folder) {
      if (!FOLDERS.find((f) => f.name === folder)?.clientUpload) return `You can't add files to ${folder}. Your project team manages that folder.`;
      if (!UPLOAD_TYPES.test(file.name)) return `"${file.name}" isn't a supported file type.`;
      if (file.size > UPLOAD_LIMIT) return `"${file.name}" is larger than ${formatBytes(UPLOAD_LIMIT)}.`;
      return null;
    },

    addUploads(records) {
      const next = [...asArray(readJSON("curiose.files.uploads", [])), ...records];
      return writeJSON("curiose.files.uploads", next);
    },

    addComment(projectId, comment) {
      const key = `curiose.projectComments.${projectId}`;
      const next = [...asArray(readJSON(key, [])), comment];
      return writeJSON(key, next) ? next : null;
    },

    setFollowing(projectId, value) {
      const follows = readJSON("curiose.projectFollows", {});
      if (value) follows[projectId] = true;
      else delete follows[projectId];
      return writeJSON("curiose.projectFollows", follows);
    },
  };
})();

window.ClientProjects = ClientProjects;
