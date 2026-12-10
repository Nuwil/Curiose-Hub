/**
 * Configure window.PROJECT_PLAN_API_BASE_URL to use a backend.
 * Contract:
 * GET    /projects/:id/plan
 * PUT    /projects/:id/plan
 * POST   /projects/:id/plan/sections
 * PUT    /projects/:id/plan/sections/:sectionId
 * DELETE /projects/:id/plan/sections/:sectionId
 * POST   /projects/:id/plan/tasks
 * PUT    /projects/:id/plan/tasks/:taskId
 * DELETE /projects/:id/plan/tasks/:taskId
 */
const ProjectPlanService = {
  get baseUrl() {
    return window.PROJECT_PLAN_API_BASE_URL?.replace(/\/+$/, "") || null;
  },

  projectId() {
    return new URLSearchParams(window.location.search).get("id") || "current";
  },

  storageKey() {
    return `curiose.projectPlan.${this.projectId()}`;
  },

  async request(path, options = {}) {
    if (!this.baseUrl) return null;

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
      } catch {
        // Keep the HTTP status as the fallback.
      }
      throw new Error(message || `Request failed (${response.status})`);
    }

    if (response.status === 204) return null;
    return response.json();
  },

  async getPlan() {
    if (!this.baseUrl) {
      try {
        return JSON.parse(localStorage.getItem(this.storageKey())) || null;
      } catch {
        return null;
      }
    }
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan`,
    );
  },

  async saveProject(project) {
    if (!this.baseUrl) {
      localStorage.setItem(this.storageKey(), JSON.stringify(project));
      return project;
    }
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan`,
      { method: "PUT", body: JSON.stringify(project) },
    );
  },

  async createSection(section) {
    if (!this.baseUrl) return section;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/sections`,
      { method: "POST", body: JSON.stringify(section) },
    );
  },

  async updateSection(sectionId, section) {
    if (!this.baseUrl) return section;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/sections/${encodeURIComponent(sectionId)}`,
      { method: "PUT", body: JSON.stringify(section) },
    );
  },

  async deleteSection(sectionId) {
    if (!this.baseUrl) return null;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/sections/${encodeURIComponent(sectionId)}`,
      { method: "DELETE" },
    );
  },

  async createTask(task) {
    if (!this.baseUrl) return task;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/tasks`,
      { method: "POST", body: JSON.stringify(task) },
    );
  },

  async updateTask(taskId, task) {
    if (!this.baseUrl) return task;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/tasks/${encodeURIComponent(taskId)}`,
      { method: "PUT", body: JSON.stringify(task) },
    );
  },

  async deleteTask(taskId) {
    if (!this.baseUrl) return null;
    return this.request(
      `/projects/${encodeURIComponent(this.projectId())}/plan/tasks/${encodeURIComponent(taskId)}`,
      { method: "DELETE" },
    );
  },
};

const gantt = document.getElementById("gantt");
const timeline = document.getElementById("gantt-timeline");
const labels = document.getElementById("gantt-labels");
const grid = document.getElementById("gantt-grid");
const notice = document.getElementById("project-plan-notice");
const emptyState = document.getElementById("project-plan-empty");
const retryButton = document.getElementById("project-plan-retry");
const dateRange = document.getElementById("project-plan-date-range");
const title = document.getElementById("project-plan-title");
const progressLabel = document.getElementById("project-plan-progress-label");
const progressBar = document.getElementById("project-plan-progress");
const previousRangeButton = document.getElementById("timeline-previous");
const todayRangeButton = document.getElementById("timeline-today");
const nextRangeButton = document.getElementById("timeline-next");

const projectDialog = document.getElementById("project-dialog");
const sectionDialog = document.getElementById("section-dialog");
const taskDialog = document.getElementById("task-dialog");
const projectForm = document.getElementById("project-form");
const sectionForm = document.getElementById("section-form");
const taskForm = document.getElementById("task-form");
const taskSectionSelect = document.getElementById("task-section");

let plan = null;
let editingSectionId = null;
let editingTaskId = null;
const collapsedSections = new Set();
const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(value) {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toDateInput(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(date) {
  return new Intl.DateTimeFormat(undefined, {
    day: "2-digit",
    month: "short",
  }).format(date);
}

function formatDateRange(startDate, endDate) {
  if (!startDate || !endDate) return "Timeline";
  const options = { day: "numeric", month: "short", year: "numeric" };
  return `${new Intl.DateTimeFormat(undefined, options).format(startDate)} - ${new Intl.DateTimeFormat(undefined, options).format(endDate)}`;
}

function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function makeId(prefix) {
  if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}`;
}

function normalizePlan(response) {
  if (!response) return null;
  const startDate = parseDate(response.startDate);
  const endDate = parseDate(response.endDate);
  if (!response.title || !startDate || !endDate || endDate < startDate) {
    throw new Error("The project plan is missing required project details.");
  }
  if (!Array.isArray(response.sections)) {
    throw new Error("The project plan must include sections.");
  }

  return {
    ...response,
    startDate: toDateInput(startDate),
    endDate: toDateInput(endDate),
    sections: response.sections.map((section, sectionIndex) => ({
      ...section,
      id: section.id ?? `section-${sectionIndex + 1}`,
      tasks: (section.tasks || []).map((task, taskIndex) => ({
        ...task,
        id: task.id ?? `task-${sectionIndex + 1}-${taskIndex + 1}`,
      })),
    })),
  };
}

async function savePlanAndNormalize(fallback) {
  const saved = await ProjectPlanService.saveProject(fallback);
  return normalizePlan(saved || fallback);
}

async function refreshMutatedPlan(fallback) {
  if (ProjectPlanService.baseUrl) {
    return normalizePlan(await ProjectPlanService.getPlan()) || fallback;
  }
  return savePlanAndNormalize(fallback);
}

function setNotice(message = "", state = "") {
  notice.textContent = message;
  notice.dataset.state = state;
}

function clearGantt() {
  timeline.replaceChildren();
  labels.replaceChildren();
  grid.replaceChildren();
}

function getRowColor(section) {
  return {
    amber: "#e4ad37",
    blue: "#5e72d8",
    violet: "#7965ad",
    pink: "#e66da7",
    coral: "#ff7566",
  }[section?.color] || section?.color || "#5e72d8";
}

function dayIndex(date, origin) {
  const dateValue = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const originValue = Date.UTC(
    origin.getFullYear(),
    origin.getMonth(),
    origin.getDate(),
  );
  return Math.round((dateValue - originValue) / DAY_MS);
}

function buildDateColumns(startDate, endDate) {
  const totalDays = dayIndex(endDate, startDate);
  if (totalDays < 0) return [];
  return Array.from(
    { length: totalDays + 1 },
    (_, index) =>
      new Date(
        startDate.getFullYear(),
        startDate.getMonth(),
        startDate.getDate() + index,
      ),
  );
}

function updateProjectProgress() {
  const tasks = plan.sections.flatMap((section) => section.tasks || []);
  const completed = tasks.filter((task) =>
    ["done", "complete", "completed"].includes(
      String(task.status || "").toLowerCase(),
    ),
  ).length;
  const percentage = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;
  progressLabel.textContent = `${completed} of ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} complete`;
  progressBar.setAttribute("aria-valuenow", String(percentage));
  progressBar.querySelector("span").style.width = `${percentage}%`;
}

function taskStatusClass(status) {
  return String(status || "Upcoming")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function rowActionMarkup(action, id, label, entity) {
  const icon = action === "edit"
    ? '<path d="m14 5 5 5M4 20l4.2-.8L19 8.4 15.6 5 4.8 15.8 4 20Z"/>'
    : '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>';
  const dataAttribute = `data-${action}-${entity}`;
  return `<button type="button" class="gantt__icon-button" ${dataAttribute}="${escapeText(id)}" aria-label="${label}" title="${label}"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></button>`;
}

function scrollToToday(behavior = "smooth") {
  if (!plan) return;
  const startDate = parseDate(plan.startDate);
  const endDate = parseDate(plan.endDate);
  const today = parseDate(toDateInput(new Date()));
  if (!startDate || !endDate || !today || today < startDate || today > endDate) {
    gantt.scrollTo({ left: 0, behavior });
    return;
  }
  const columns = buildDateColumns(startDate, endDate);
  const dayWidth = timeline.clientWidth / columns.length;
  gantt.scrollTo({
    left: Math.max(0, dayIndex(today, startDate) * dayWidth),
    behavior,
  });
}

function renderGantt() {
  clearGantt();
  if (!plan) {
    gantt.hidden = true;
    emptyState.hidden = false;
    return;
  }

  const startDate = parseDate(plan.startDate);
  const endDate = parseDate(plan.endDate);
  if (!startDate || !endDate) return;

  title.textContent = plan.title;
  dateRange.textContent = formatDateRange(startDate, endDate);
  const dates = buildDateColumns(startDate, endDate);
  if (!dates.length) {
    gantt.hidden = true;
    emptyState.hidden = false;
    emptyState.querySelector("strong").textContent = "Invalid project dates";
    emptyState.querySelector("span").textContent =
      "The project end date must be on or after its start date.";
    return;
  }
  updateProjectProgress();
  timeline.style.gridTemplateColumns =
    `repeat(${dates.length}, minmax(74px, 1fr))`;

  dates.forEach((date) => {
    const label = document.createElement("span");
    const isToday = toDateInput(date) === toDateInput(new Date());
    label.className = isToday ? "gantt__date-label is-today" : "gantt__date-label";
    label.innerHTML =
      `${isToday ? '<span class="gantt__today-badge">Today</span>' : ""}` +
      `<span>${formatDate(date)}</span>`;
    timeline.append(label);
  });

  const rows = [];
  plan.sections.forEach((section) => {
    rows.push({ kind: "section", section });
    if (!collapsedSections.has(section.id)) {
      (section.tasks || []).forEach((task) =>
        rows.push({ kind: "task", section, task }),
      );
    }
  });

  if (!rows.length) {
    gantt.hidden = true;
    emptyState.hidden = false;
    emptyState.querySelector("strong").textContent = "No timeline items";
    emptyState.querySelector("span").textContent =
      "Add a section and task to begin the project timeline.";
    return;
  }

  gantt.hidden = false;
  emptyState.hidden = true;
  gantt.style.setProperty("--gantt-columns", dates.length);
  gantt.style.setProperty("--gantt-min-width", `${dates.length * 74}px`);
  const todayIndex = dates.findIndex(
    (date) => toDateInput(date) === toDateInput(new Date()),
  );
  grid.style.setProperty(
    "--gantt-today-left",
    `${Math.max(0, todayIndex) / dates.length * 100}%`,
  );
  grid.classList.toggle("has-today", todayIndex >= 0);

  rows.forEach((row) => {
    const label = document.createElement("div");
    label.className =
      row.kind === "section"
        ? "gantt__section-label"
        : "gantt__task-label";

    if (row.kind === "section") {
      label.style.setProperty("--row-color", getRowColor(row.section));
      const taskCount = (row.section.tasks || []).length;
      const collapsed = collapsedSections.has(row.section.id);
      label.innerHTML =
        `<button type="button" class="gantt__section-toggle" data-toggle-section="${escapeText(row.section.id)}" aria-expanded="${!collapsed}">` +
          `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg>` +
          `<span class="gantt__section-name">${escapeText(row.section.title)}</span>` +
          `<span class="gantt__section-count">${taskCount}</span>` +
        `</button>`;
      const actions = document.createElement("span");
      actions.className = "gantt__row-actions";
      actions.innerHTML = rowActionMarkup("edit", row.section.id, "Edit section", "section") +
        rowActionMarkup("delete", row.section.id, "Delete section", "section");
      label.append(actions);
    } else {
      const status = String(row.task.status || "Upcoming");
      const assignee = String(row.task.assignee || row.task.assignedTo || "").trim();
      label.dataset.taskId = row.task.id;
      label.innerHTML =
        `<span class="gantt__task-copy">` +
          `<button type="button" class="gantt__task-name" data-edit-task="${escapeText(row.task.id)}">${escapeText(row.task.name)}</button>` +
          `<span class="gantt__task-meta">` +
            `<span class="gantt__status gantt__status--${taskStatusClass(status)}"><i aria-hidden="true"></i>${escapeText(status)}</span>` +
            `<span class="gantt__task-assignee">${escapeText(assignee || "Unassigned")}</span>` +
          `</span>` +
        `</span>`;
      const actions = document.createElement("span");
      actions.className = "gantt__row-actions";
      actions.innerHTML = rowActionMarkup("edit", row.task.id, "Edit task", "task") +
        rowActionMarkup("delete", row.task.id, "Delete task", "task");
      label.append(actions);
    }
    labels.append(label);

    const gridRow = document.createElement("div");
    gridRow.className =
      row.kind === "section"
        ? "gantt__section-row"
        : "gantt__task-row";
    if (row.kind === "section") {
      gridRow.style.setProperty("--row-color", getRowColor(row.section));
    }

    if (row.kind === "task") {
      const taskStart = parseDate(row.task.startDate);
      const taskEnd = parseDate(row.task.endDate);
      if (!taskStart || !taskEnd || taskEnd < taskStart) {
        grid.append(gridRow);
        return;
      }

      const firstDay = Math.max(0, Math.min(dates.length - 1, dayIndex(taskStart, startDate)));
      const lastDay = Math.max(firstDay, Math.min(dates.length - 1, dayIndex(taskEnd, startDate)));
      const left = (firstDay / dates.length) * 100;
      const width = ((lastDay - firstDay + 1) / dates.length) * 100;

      const color = row.task.color || row.section.color || "blue";
      const allowed = ["amber", "blue", "violet", "pink", "coral"];
      const bar = document.createElement("button");
      bar.type = "button";
      bar.className =
        `gantt-bar gantt-bar--${allowed.includes(color) ? color : "blue"}`;
      bar.style.left = `${left}%`;
      bar.style.width = `${width}%`;
      bar.dataset.editTask = row.task.id;
      bar.setAttribute("aria-label", `Edit task: ${row.task.name}`);
      bar.innerHTML = `<span>${escapeText(row.task.name)}</span>`;
      bar.title = `${row.task.name}: ${formatDate(taskStart)} - ${formatDate(taskEnd)}`;
      gridRow.append(bar);
    }
    grid.append(gridRow);
  });

}

async function loadProjectPlan() {
  setNotice("Loading project plan...", "loading");
  gantt.hidden = true;
  emptyState.hidden = false;
  emptyState.querySelector("strong").textContent = "Loading project plan";
  emptyState.querySelector("span").textContent =
    "Retrieving timeline information.";
  retryButton.hidden = true;

  try {
    plan = normalizePlan(await ProjectPlanService.getPlan());
    if (!plan) {
      title.textContent = "Project Plan";
      dateRange.textContent = "Timeline";
      gantt.hidden = true;
      emptyState.hidden = false;
      emptyState.querySelector("strong").textContent = "No project plan";
      emptyState.querySelector("span").textContent =
        "Create project details to start planning.";
      setNotice("", "empty");
      return;
    }
    renderGantt();
    requestAnimationFrame(() => scrollToToday("auto"));
    setNotice("", "ready");
  } catch (error) {
    plan = null;
    clearGantt();
    gantt.hidden = true;
    emptyState.hidden = false;
    emptyState.querySelector("strong").textContent =
      "Project plan unavailable";
    emptyState.querySelector("span").textContent =
      error instanceof Error ? error.message : "Unable to load project plan.";
    retryButton.hidden = false;
    setNotice("", "error");
  }
}

function openDialog(dialog) {
  dialog.querySelector("[data-form-notice]").textContent = "";
  delete dialog.querySelector("[data-form-notice]").dataset.state;
  dialog.showModal();
}

function closeDialog(dialog) {
  dialog.close();
}

document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () =>
    closeDialog(document.getElementById(button.dataset.closeDialog)),
  );
});

[projectDialog, sectionDialog, taskDialog].forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog(dialog);
  });
});

document.getElementById("project-plan-edit").addEventListener("click", () => {
  const data = plan || {};
  projectForm.elements.title.value = data.title || "";
  projectForm.elements.startDate.value = data.startDate || "";
  projectForm.elements.endDate.value = data.endDate || "";
  openDialog(projectDialog);
});

projectForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(projectForm);
  const titleValue = String(formData.get("title") || "").trim();
  const startDate = String(formData.get("startDate") || "");
  const endDate = String(formData.get("endDate") || "");
  const noticeElement = projectDialog.querySelector("[data-form-notice]");

  if (!titleValue || !startDate || !endDate) {
    noticeElement.textContent = "Complete all project details.";
    noticeElement.dataset.state = "error";
    return;
  }
  if (parseDate(endDate) < parseDate(startDate)) {
    noticeElement.textContent = "End date must be on or after start date.";
    noticeElement.dataset.state = "error";
    return;
  }

  const submitButton = projectForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  noticeElement.textContent = "";

  const nextPlan = {
    ...(plan || {}),
    title: titleValue,
    startDate,
    endDate,
    sections: plan?.sections || [],
  };

  try {
    const saved = await ProjectPlanService.saveProject(nextPlan);
    plan = normalizePlan(saved || nextPlan);
    renderGantt();
    closeDialog(projectDialog);
    setNotice("Project details saved.", "success");
  } catch (error) {
    noticeElement.textContent =
      error instanceof Error ? error.message : "Unable to save project.";
    noticeElement.dataset.state = "error";
  } finally {
    submitButton.disabled = false;
  }
});

function populateTaskSections(selectedId = "") {
  taskSectionSelect.replaceChildren();
  if (!plan?.sections?.length) return;

  plan.sections.forEach((section) => {
    const option = document.createElement("option");
    option.value = section.id;
    option.textContent = section.title;
    if (selectedId === section.id) option.selected = true;
    taskSectionSelect.append(option);
  });
}

function openTaskEditor(taskId) {
  editingTaskId = taskId;
  let task = null;
  let sectionId = "";
  plan.sections.forEach((section) => {
    const found = (section.tasks || []).find((item) => item.id === taskId);
    if (found) {
      task = found;
      sectionId = section.id;
    }
  });
  if (!task) return;

  document.getElementById("task-dialog-title").textContent = "Edit task";
  taskForm.elements.name.value = task.name || "";
  taskForm.elements.assignee.value = task.assignee || task.assignedTo || "";
  taskForm.elements.startDate.value = task.startDate || "";
  taskForm.elements.endDate.value = task.endDate || "";
  taskForm.elements.status.value = task.status || "Upcoming";
  populateTaskSections(sectionId);
  openDialog(taskDialog);
}

function scrollTimelineByRange(direction) {
  const visibleTimelineWidth = gantt.clientWidth - labels.offsetWidth;
  gantt.scrollBy({
    left: direction * Math.max(visibleTimelineWidth, 74),
    behavior: "smooth",
  });
}

previousRangeButton.addEventListener("click", () => scrollTimelineByRange(-1));
nextRangeButton.addEventListener("click", () => scrollTimelineByRange(1));
todayRangeButton.addEventListener("click", () => scrollToToday());

document.getElementById("project-section-add").addEventListener("click", () => {
  if (!plan) {
    projectForm.elements.title.value = "";
    projectForm.elements.startDate.value = "";
    projectForm.elements.endDate.value = "";
    openDialog(projectDialog);
    return;
  }
  editingSectionId = null;
  document.getElementById("section-dialog-title").textContent = "Add section";
  sectionForm.elements.title.value = "";
  sectionForm.elements.color.value = "blue";
  openDialog(sectionDialog);
});

sectionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const titleValue = String(sectionForm.elements.title.value || "").trim();
  const noticeElement = sectionDialog.querySelector("[data-form-notice]");
  if (!titleValue) {
    noticeElement.textContent = "Enter a section name.";
    noticeElement.dataset.state = "error";
    return;
  }

  const section = {
    id: editingSectionId || makeId("section"),
    title: titleValue,
    color: sectionForm.elements.color.value,
    tasks: editingSectionId
      ? plan.sections.find((item) => item.id === editingSectionId)?.tasks || []
      : [],
  };
  const submitButton = sectionForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  noticeElement.textContent = "";

  try {
    const saved = editingSectionId
      ? await ProjectPlanService.updateSection(editingSectionId, section)
      : await ProjectPlanService.createSection(section);
    const sectionResult = saved || section;

    if (editingSectionId) {
      plan.sections = plan.sections.map((item) =>
        item.id === editingSectionId ? { ...item, ...sectionResult } : item,
      );
    } else {
      plan.sections.push(sectionResult);
    }
    plan = await refreshMutatedPlan(plan);
    renderGantt();
    closeDialog(sectionDialog);
    setNotice("Section saved.", "success");
  } catch (error) {
    noticeElement.textContent =
      error instanceof Error ? error.message : "Unable to save section.";
    noticeElement.dataset.state = "error";
  } finally {
    submitButton.disabled = false;
  }
});

document.getElementById("project-task-add").addEventListener("click", () => {
  if (!plan) {
    document.getElementById("project-plan-edit").click();
    return;
  }
  if (!plan.sections.length) {
    document.getElementById("project-section-add").click();
    return;
  }

  editingTaskId = null;
  document.getElementById("task-dialog-title").textContent = "Add task";
  taskForm.reset();
  populateTaskSections();
  openDialog(taskDialog);
});

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const taskName = String(taskForm.elements.name.value || "").trim();
  const sectionId = taskForm.elements.sectionId.value;
  const startDate = taskForm.elements.startDate.value;
  const endDate = taskForm.elements.endDate.value;
  const noticeElement = taskDialog.querySelector("[data-form-notice]");

  if (!taskName || !sectionId || !startDate || !endDate) {
    noticeElement.textContent = "Complete all task details.";
    noticeElement.dataset.state = "error";
    return;
  }
  if (parseDate(endDate) < parseDate(startDate)) {
    noticeElement.textContent = "End date must be on or after start date.";
    noticeElement.dataset.state = "error";
    return;
  }
  if (parseDate(startDate) < parseDate(plan.startDate) ||
      parseDate(endDate) > parseDate(plan.endDate)) {
    noticeElement.textContent =
      "Task dates must be within the project timeline.";
    noticeElement.dataset.state = "error";
    return;
  }

  const submitButton = taskForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  noticeElement.textContent = "";

  const task = {
    ...(editingTaskId
      ? plan.sections
          .flatMap((section) => section.tasks || [])
          .find((item) => item.id === editingTaskId) || {}
      : {}),
    id: editingTaskId || makeId("task"),
    name: taskName,
    sectionId,
    assignee: String(taskForm.elements.assignee.value || "").trim(),
    startDate,
    endDate,
    status: taskForm.elements.status.value,
  };

  try {
    let saved;
    if (editingTaskId) {
      saved = await ProjectPlanService.updateTask(editingTaskId, task);
    } else {
      saved = await ProjectPlanService.createTask(task);
    }
    const taskResult = saved || task;

    plan.sections.forEach((section) => {
      section.tasks = (section.tasks || []).filter(
        (item) => item.id !== taskResult.id,
      );
    });
    const targetSection = plan.sections.find(
      (section) => section.id === taskResult.sectionId,
    );
    if (!targetSection) throw new Error("The selected section no longer exists.");
    targetSection.tasks.push(taskResult);

    plan = await refreshMutatedPlan(plan);
    renderGantt();
    closeDialog(taskDialog);
    setNotice("Task saved.", "success");
  } catch (error) {
    noticeElement.textContent =
      error instanceof Error ? error.message : "Unable to save task.";
    noticeElement.dataset.state = "error";
  } finally {
    submitButton.disabled = false;
  }
});

labels.addEventListener("click", async (event) => {
  const sectionToggle = event.target.closest("[data-toggle-section]");
  if (sectionToggle) {
    const sectionId = sectionToggle.dataset.toggleSection;
    if (collapsedSections.has(sectionId)) {
      collapsedSections.delete(sectionId);
    } else {
      collapsedSections.add(sectionId);
    }
    renderGantt();
    return;
  }

  const taskLabel = event.target.closest(".gantt__task-label[data-task-id]");
  if (taskLabel && !event.target.closest(".gantt__row-actions")) {
    openTaskEditor(taskLabel.dataset.taskId);
    return;
  }

  const editSectionButton = event.target.closest("[data-edit-section]");
  const deleteSectionButton = event.target.closest("[data-delete-section]");
  const editTaskButton = event.target.closest("[data-edit-task]");
  const deleteTaskButton = event.target.closest("[data-delete-task]");

  if (editSectionButton) {
    editingSectionId = editSectionButton.dataset.editSection;
    const section = plan.sections.find(
      (item) => item.id === editingSectionId,
    );
    if (!section) return;
    document.getElementById("section-dialog-title").textContent =
      "Edit section";
    sectionForm.elements.title.value = section.title;
    sectionForm.elements.color.value = section.color || "blue";
    openDialog(sectionDialog);
  }

  if (deleteSectionButton) {
    const sectionId = deleteSectionButton.dataset.deleteSection;
    if (!window.confirm("Delete this section and all of its tasks?")) return;
    try {
      await ProjectPlanService.deleteSection(sectionId);
      plan.sections = plan.sections.filter((section) => section.id !== sectionId);
      plan = await refreshMutatedPlan(plan);
      renderGantt();
      setNotice("Section deleted.", "success");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to delete section.",
        "error",
      );
    }
  }

  if (editTaskButton) {
    openTaskEditor(editTaskButton.dataset.editTask);
  }

  if (deleteTaskButton) {
    const taskId = deleteTaskButton.dataset.deleteTask;
    if (!window.confirm("Delete this task?")) return;
    try {
      await ProjectPlanService.deleteTask(taskId);
      plan.sections.forEach((section) => {
        section.tasks = (section.tasks || []).filter(
          (task) => task.id !== taskId,
        );
      });
      plan = await refreshMutatedPlan(plan);
      renderGantt();
      setNotice("Task deleted.", "success");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Unable to delete task.",
        "error",
      );
    }
  }
});

grid.addEventListener("click", (event) => {
  const taskBar = event.target.closest("[data-edit-task]");
  if (taskBar) openTaskEditor(taskBar.dataset.editTask);
});

retryButton.addEventListener("click", loadProjectPlan);
loadProjectPlan();
