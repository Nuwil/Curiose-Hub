/**
 * Configure window.ANNOUNCEMENTS_API_BASE_URL before this script loads.
 * The API contract is GET /announcements -> Announcement[] and
 * POST /announcements -> Announcement, where each item has
 * { id, title, message, category, createdAt }.
 */
const AnnouncementsService = {
  get baseUrl() {
    return window.ANNOUNCEMENTS_API_BASE_URL?.replace(/\/+$/, "") || null;
  },

  async request(path, options = {}) {
    if (!this.baseUrl) {
      throw new Error("Announcements API is not configured.");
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
      } catch {
        // Use the HTTP status when the server does not return a JSON error.
      }
      throw new Error(message || `Request failed (${response.status})`);
    }

    if (response.status === 204) return null;
    return response.json();
  },

  async list() {
    const items = await this.request("/announcements");
    if (!Array.isArray(items)) {
      throw new Error("The announcements API must return an array.");
    }
    return items;
  },

  create(announcement) {
    return this.request("/announcements", {
      method: "POST",
      body: JSON.stringify(announcement),
    });
  },
};

const dialog = document.querySelector("[data-dialog]");
const openDialogButton = document.querySelector("[data-open-dialog]");
const closeDialogButtons = document.querySelectorAll("[data-close-dialog]");
const announcementForm = document.querySelector("[data-announcement-form]");
const announcementList = document.querySelector("[data-announcement-list]");
const searchInput = document.querySelector("[data-search]");
const tabs = document.querySelector("[data-tabs]");
const emptyState = document.querySelector("[data-empty]");
const notice = document.querySelector("[data-notice]");
const retryButton = document.querySelector("[data-retry]");
const formNotice = document.querySelector("[data-form-notice]");

let announcements = [];
let activeCategory = "all";

const CATEGORY_LABELS = {
  update: "Update",
  event: "Event",
  important: "Important",
};

const CATEGORY_CLASSES = {
  update: "announcement-tag--lime",
  event: "announcement-tag--lavender",
  important: "announcement-tag--coral",
};

function setNotice(message, state = "") {
  notice.textContent = message;
  notice.dataset.state = state;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error("An announcement has an invalid createdAt date.");
  }

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function createIconMarkup(type) {
  if (type === "date") {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>';
  }
  return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5h17M5 20.5V6.5l7-3v17M12 9.5h7v11"/></svg>';
}

function createAnnouncementCard(announcement) {
  if (
    !announcement ||
    announcement.id == null ||
    typeof announcement.title !== "string" ||
    typeof announcement.message !== "string" ||
    !Object.hasOwn(CATEGORY_LABELS, announcement.category) ||
    typeof announcement.createdAt !== "string"
  ) {
    throw new Error("The announcements API returned an invalid announcement.");
  }

  const card = document.createElement("article");
  card.className = "announcement-card";
  card.dataset.category = announcement.category;

  const main = document.createElement("div");
  main.className = "announcement-card__main";

  const titleRow = document.createElement("div");
  titleRow.className = "announcement-card__title-row";

  const title = document.createElement("h2");
  title.textContent = announcement.title;

  const tag = document.createElement("span");
  tag.className = `announcement-tag ${CATEGORY_CLASSES[announcement.category]}`;
  tag.textContent = CATEGORY_LABELS[announcement.category];
  titleRow.append(title, tag);

  const message = document.createElement("p");
  message.textContent = announcement.message;

  const meta = document.createElement("div");
  meta.className = "announcement-meta";
  const date = document.createElement("span");
  date.innerHTML = createIconMarkup("date");
  date.append(document.createTextNode(formatDate(announcement.createdAt)));

  const audience = document.createElement("span");
  audience.innerHTML = createIconMarkup("workspace");
  audience.append(
    document.createTextNode(
      typeof announcement.audience === "string" ? announcement.audience : "",
    ),
  );
  if (typeof announcement.audience !== "string") audience.hidden = true;

  meta.append(date, audience);
  main.append(titleRow, message, meta);
  card.append(main);
  return card;
}

function renderAnnouncements() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filtered = announcements.filter((announcement) => {
    const matchesCategory =
      activeCategory === "all" || announcement.category === activeCategory;
    const searchableText =
      `${announcement.title} ${announcement.message}`.toLocaleLowerCase();
    return matchesCategory && (!query || searchableText.includes(query));
  });

  announcementList.replaceChildren(...filtered.map(createAnnouncementCard));
  const noAnnouncements = announcements.length === 0;
  emptyState.hidden = filtered.length !== 0;
  emptyState.textContent = noAnnouncements
    ? "No announcements have been published yet."
    : "No announcements match your search or category.";
}

async function loadAnnouncements() {
  setNotice("Loading announcements...");
  retryButton.hidden = true;
  try {
    announcements = await AnnouncementsService.list();
    renderAnnouncements();
    setNotice("");
  } catch (error) {
    announcements = [];
    announcementList.replaceChildren();
    emptyState.hidden = true;
    setNotice(error.message || "Unable to load announcements.", "error");
    retryButton.hidden = false;
  }
} 

openDialogButton.addEventListener("click", () => {
  formNotice.textContent = "";
  delete formNotice.dataset.state;
  dialog.showModal();
});

closeDialogButtons.forEach((button) => {
  button.addEventListener("click", () => dialog.close());
});

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

retryButton.addEventListener("click", loadAnnouncements);

tabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;

  tabs.querySelectorAll("[data-filter]").forEach((tab) => {
    tab.classList.toggle("is-active", tab === button);
  });
  activeCategory = button.dataset.filter;
  renderAnnouncements();
});

searchInput.addEventListener("input", renderAnnouncements);

announcementForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submitButton = announcementForm.querySelector('[type="submit"]');
  const formData = new FormData(announcementForm);
  const announcement = {
    title: formData.get("title").trim(),
    category: formData.get("category"),
    message: formData.get("message").trim(),
  };

  submitButton.disabled = true;
  formNotice.textContent = "";
  delete formNotice.dataset.state;
  try {
    const created = await AnnouncementsService.create(announcement);
    if (!created) {
      throw new Error("The announcements API did not return the created announcement.");
    }
    announcements.unshift(created);
    activeCategory = "all";
    tabs.querySelectorAll("[data-filter]").forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.filter === "all");
    });
    searchInput.value = "";
    renderAnnouncements();
    announcementForm.reset();
    dialog.close();
    setNotice("Announcement published.", "success");
  } catch (error) {
    formNotice.textContent = error.message || "Unable to publish announcement.";
    formNotice.dataset.state = "error";
  } finally {
    submitButton.disabled = false;
  }
});

loadAnnouncements();
