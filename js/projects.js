const PROJECT_STORAGE_KEY = "curiose.projects";

const projectForm = document.getElementById("project-form");
const projectDialog = document.getElementById("project-dialog");
const projectDialogClose = document.getElementById("project-dialog-close");
const projectFormTitle = document.getElementById("project-form-title");
const projectSubmit = document.getElementById("project-submit");
const projectCancel = document.getElementById("project-cancel");
const projectAdd = document.getElementById("project-add");
const projectList = document.getElementById("project-list");
const projectNotice = document.getElementById("project-notice");
const projectFormNotice = document.getElementById("project-form-notice");
const projectCount = document.getElementById("project-count");
const projectSearch = document.getElementById("project-search");
const projectStatusFilter = document.getElementById("project-status-filter");

const projectStatuses = ["planning", "in-progress", "on-hold", "completed"];
let projects = [];
let editingProjectId = null;

function makeId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `project-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDate(value) {
  const date = parseDate(value);
  return date
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)
    : "Not set";
}

function formatStatus(status) {
  return status
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function announce(message, isError = false) {
  projectNotice.textContent = message;
  projectNotice.classList.toggle("is-error", isError);
}

function loadProjects() {
  let storedProjects;
  try {
    storedProjects = localStorage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    announce("Browser storage is unavailable. Projects cannot be saved.", true);
    return false;
  }

  if (storedProjects === null) return true;

  try {
    const parsedProjects = JSON.parse(storedProjects);
    const isValid = Array.isArray(parsedProjects) && parsedProjects.every((project) =>
      project &&
      typeof project.id === "string" &&
      typeof project.name === "string" &&
      typeof project.client === "string" &&
      typeof project.startDate === "string" &&
      typeof project.endDate === "string" &&
      projectStatuses.includes(project.status),
    );
    if (!isValid) throw new Error("Invalid saved projects");
    projects = parsedProjects;
    return true;
  } catch {
    announce("Saved project data is invalid and could not be loaded.", true);
    return false;
  }
}

function saveProjects(nextProjects) {
  try {
    localStorage.setItem(PROJECT_STORAGE_KEY, JSON.stringify(nextProjects));
  } catch {
    announce("Couldn't save projects. Check that browser storage is available.", true);
    return false;
  }

  projects = nextProjects;
  renderProjects();
  return true;
}

function planStorageKey(projectId) {
  return `curiose.projectPlan.${projectId}`;
}

function syncProjectPlan(project) {
  const storageKey = planStorageKey(project.id);
  let existingPlan = null;

  try {
    const savedPlan = localStorage.getItem(storageKey);
    if (savedPlan) existingPlan = JSON.parse(savedPlan);
  } catch {
    announce("The project was saved, but its timeline could not be updated.", true);
  }

  const nextPlan = {
    ...(existingPlan && typeof existingPlan === "object" ? existingPlan : {}),
    title: project.name,
    startDate: project.startDate,
    endDate: project.endDate,
    sections: Array.isArray(existingPlan?.sections) ? existingPlan.sections : [],
  };

  try {
    localStorage.setItem(storageKey, JSON.stringify(nextPlan));
  } catch {
    announce("The project was saved, but its timeline could not be updated.", true);
  }
}

function createCell(text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function renderProjects() {
  projectList.replaceChildren();
  const searchQuery = projectSearch.value.trim().toLowerCase();
  const statusFilter = projectStatusFilter.value;
  const activeCount = projects.filter((project) => project.status === "in-progress").length;
  const completeCount = projects.filter((project) => project.status === "completed").length;

  document.getElementById("projects-total").textContent = String(projects.length);
  document.getElementById("projects-active").textContent = String(activeCount);
  document.getElementById("projects-complete").textContent = String(completeCount);

  const visibleProjects = projects.filter((project) =>
    (statusFilter === "all" || project.status === statusFilter) &&
    [project.name, project.client, project.status, project.description || ""]
      .some((value) => value.toLowerCase().includes(searchQuery)),
  );

  projectCount.textContent = searchQuery || statusFilter !== "all"
    ? `${visibleProjects.length} of ${projects.length} projects`
    : `${projects.length} ${projects.length === 1 ? "project" : "projects"}`;

  if (visibleProjects.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 5;
    cell.className = "projects-table__empty";
    cell.textContent = projects.length
      ? "No projects match your filters."
      : "No projects yet. Add one to create its timeline.";
    row.append(cell);
    projectList.append(row);
    return;
  }

  visibleProjects.forEach((project) => {
    const row = document.createElement("tr");
    row.dataset.projectId = project.id;
    row.className = "projects-table__row";
    row.tabIndex = 0;
    row.setAttribute("aria-label", `Open ${project.name} timeline`);

    const nameCell = document.createElement("td");
    const projectLink = document.createElement("a");
    projectLink.className = "projects-table__project-link";
    projectLink.href = `project-plan.html?id=${encodeURIComponent(project.id)}`;
    projectLink.textContent = project.name;
    const description = document.createElement("span");
    description.textContent = project.description || "Open project timeline";
    nameCell.append(projectLink, description);

    const statusCell = document.createElement("td");
    const statusBadge = document.createElement("span");
    statusBadge.className = `projects-status projects-status--${project.status}`;
    statusBadge.textContent = formatStatus(project.status);
    statusCell.append(statusBadge);

    const actions = document.createElement("td");
    actions.className = "projects-table__actions";
    for (const [action, label, style] of [
      ["edit", "Edit", "projects-table__action"],
      ["delete", "Delete", "projects-table__action projects-table__action--delete"],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = style;
      button.dataset.action = action;
      button.dataset.projectId = project.id;
      button.textContent = label;
      button.setAttribute("aria-label", `${label} ${project.name}`);
      actions.append(button);
    }

    row.append(
      nameCell,
      createCell(project.client),
      createCell(`${formatDate(project.startDate)} – ${formatDate(project.endDate)}`),
      statusCell,
      actions,
    );
    projectList.append(row);
  });
}

function openProjectDialog(project = null) {
  editingProjectId = project?.id || null;
  projectFormTitle.textContent = project ? "Edit project" : "Add project";
  projectSubmit.textContent = project ? "Save changes" : "Add project";
  projectForm.elements.name.value = project?.name || "";
  projectForm.elements.client.value = project?.client || "";
  projectForm.elements.startDate.value = project?.startDate || "";
  projectForm.elements.endDate.value = project?.endDate || "";
  projectForm.elements.status.value = project?.status || "planning";
  projectForm.elements.description.value = project?.description || "";
  projectFormNotice.textContent = "";
  projectDialog.showModal();
  projectForm.elements.name.focus();
}

function closeProjectDialog() {
  projectDialog.close();
  editingProjectId = null;
}

projectAdd.addEventListener("click", () => openProjectDialog());
projectDialogClose.addEventListener("click", closeProjectDialog);
projectCancel.addEventListener("click", closeProjectDialog);
projectDialog.addEventListener("click", (event) => {
  if (event.target === projectDialog) closeProjectDialog();
});

projectForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(projectForm);
  const name = String(formData.get("name") || "").trim();
  const client = String(formData.get("client") || "").trim();
  const startDate = String(formData.get("startDate") || "");
  const endDate = String(formData.get("endDate") || "");
  const status = String(formData.get("status") || "planning");
  const description = String(formData.get("description") || "").trim();

  if (!name || !client || !startDate || !endDate) {
    projectFormNotice.textContent = "Complete the project name, client, and timeline.";
    return;
  }
  if (parseDate(endDate) < parseDate(startDate)) {
    projectFormNotice.textContent = "End date must be on or after start date.";
    return;
  }

  const project = {
    id: editingProjectId || makeId(),
    name,
    client,
    startDate,
    endDate,
    status,
    description,
  };
  const wasEditing = Boolean(editingProjectId);
  const nextProjects = editingProjectId
    ? projects.map((item) => item.id === editingProjectId ? project : item)
    : [...projects, project];

  if (!saveProjects(nextProjects)) return;
  syncProjectPlan(project);
  closeProjectDialog();
  announce(wasEditing ? "Project updated." : "Project created.");
});

projectList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  const row = event.target.closest("[data-project-id]");
  if (!row) return;

  const project = projects.find((item) => item.id === row.dataset.projectId);
  if (!project) return;

  if (!button && !event.target.closest("a")) {
    window.location.href =
      `project-plan.html?id=${encodeURIComponent(project.id)}`;
    return;
  }

  if (!button) return;

  if (button.dataset.action === "edit") {
    openProjectDialog(project);
    return;
  }

  if (!window.confirm(`Delete "${project.name}" and its timeline?`)) return;
  if (!saveProjects(projects.filter((item) => item.id !== project.id))) return;

  try {
    localStorage.removeItem(planStorageKey(project.id));
  } catch {
    announce("Project deleted, but its timeline data could not be removed.", true);
    return;
  }
  announce("Project and timeline deleted.");
});

projectList.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  if (event.target.closest("a, button")) return;

  const row = event.target.closest("[data-project-id]");
  if (!row) return;

  event.preventDefault();
  window.location.href =
    `project-plan.html?id=${encodeURIComponent(row.dataset.projectId)}`;
});

projectSearch.addEventListener("input", renderProjects);
projectStatusFilter.addEventListener("change", renderProjects);

loadProjects();
renderProjects();

// Deep link from the dashboard: projects.html#new opens the "Add project" dialog.
if (window.location.hash === "#new") {
  history.replaceState(null, "", window.location.pathname + window.location.search);
  openProjectDialog();
}
