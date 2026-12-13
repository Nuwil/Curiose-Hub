// Shared Files (client portal), Development Plan §4.5.
// Files are organised by project → folder, never as one long upload list. Clients can download
// everything shared with them and upload into the folders marked `clientUpload` (store.FOLDERS).
// URL state: ?project=<id>&folder=<name>&scope=recent|mine&q=&type=&file=<fileId>
(() => {
  const user = Auth.user();
  const main = document.querySelector("main[data-files]");
  if (!user || !main) return;

  const { esc, ICON } = ProjectUI;
  const { FOLDERS } = ClientProjects;

  let projects = [];
  let files = [];
  const load = () => {
    projects = ClientProjects.list(user);
    files = ClientProjects.files(user);
  };
  load();

  const TYPES = {
    "": "All types",
    pdf: "PDFs",
    design: "Design files",
    image: "Images",
    doc: "Documents",
    sheet: "Spreadsheets",
    archive: "Archives",
  };
  const TYPE_ICON = { pdf: ICON.file, design: ICON.image, image: ICON.image, sheet: ICON.sheet, archive: ICON.archive, doc: ICON.file };
  const SORTS = {
    newest: { label: "Newest first", compare: (a, b) => (b.updated ?? 0) - (a.updated ?? 0) },
    name: { label: "Name", compare: (a, b) => a.name.localeCompare(b.name) },
    project: { label: "Project", compare: (a, b) => a.projectName.localeCompare(b.projectName) || (b.updated ?? 0) - (a.updated ?? 0) },
  };
  const LAYOUT_KEY = "curiose.files.layout";

  const wantsUpload = location.hash === "#upload";
  const params = new URLSearchParams(location.search);
  const state = {
    project: projects.some((p) => p.id === params.get("project")) ? params.get("project") : "",
    folder: FOLDERS.some((f) => f.name === params.get("folder")) ? params.get("folder") : "",
    scope: ["recent", "mine"].includes(params.get("scope")) ? params.get("scope") : "",
    q: params.get("q") ?? "",
    type: TYPES[params.get("type")] ? params.get("type") : "",
    sort: "newest",
    layout: (() => {
      try { return localStorage.getItem(LAYOUT_KEY) === "grid" ? "grid" : "list"; } catch { return "list"; }
    })(),
    file: params.get("file") ?? "",
  };
  if (!state.project) state.folder = "";

  function syncUrl() {
    const next = new URLSearchParams();
    for (const key of ["project", "folder", "scope", "q", "type", "file"]) if (state[key]) next.set(key, state[key]);
    const query = next.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  }

  const isMine = (file) => String(file.uploadedBy).trim().toLowerCase() === String(user.name ?? "").trim().toLowerCase();
  const isRecent = (file) => file.updated && ProjectUI.daysFromToday(file.updated) >= -14;
  const isNew = (file) => file.updated && ProjectUI.daysFromToday(file.updated) >= -3;
  const projectById = (id) => projects.find((p) => p.id === id);
  const fileUrl = (file) => `files.html?project=${encodeURIComponent(file.projectId)}&folder=${encodeURIComponent(file.folder)}&file=${encodeURIComponent(file.id)}`;

  function visible() {
    const q = state.q.trim().toLowerCase();
    return files
      .filter((f) => !state.project || f.projectId === state.project)
      .filter((f) => !state.folder || f.folder === state.folder)
      .filter((f) => state.scope !== "recent" || isRecent(f))
      .filter((f) => state.scope !== "mine" || isMine(f))
      .filter((f) => !state.type || f.type === state.type)
      .filter((f) => !q || [f.name, f.folder, f.projectName, f.uploadedBy].some((t) => String(t).toLowerCase().includes(q)))
      .sort(SORTS[state.sort].compare);
  }

  // ---------- Shell ----------
  main.innerHTML = `
    <header class="page-header cp-header">
      <div class="page-header__copy">
        <h1>Files ${ClientProjects.usesPreviewData() ? ProjectUI.previewBadge() : ""}</h1>
        <p>Everything shared between you and your project teams, organised by project and folder.</p>
      </div>
      ${projects.length ? `<button type="button" class="btn btn--primary" data-upload-open data-deeplink-new>${ICON.upload} Upload files</button>` : ""}
    </header>

    <div class="fl-layout">
      <nav class="fl-nav card" aria-label="File locations" data-nav></nav>
      <section class="fl-main card" aria-labelledby="fl-location" data-drop>
        <div class="fl-bar">
          <nav class="fl-crumbs" aria-label="Breadcrumb" data-crumbs></nav>
          <div class="fl-tools">
            <label class="cp-search">
              <span class="sr-only">Search files</span>${ICON.search}
              <input type="search" placeholder="Search files" autocomplete="off" spellcheck="false" data-search value="${esc(state.q)}">
              <kbd aria-hidden="true">/</kbd>
            </label>
            <label class="fl-select"><span class="sr-only">File type</span>
              <select data-type>${Object.entries(TYPES).map(([k, v]) => `<option value="${k}" ${k === state.type ? "selected" : ""}>${v}</option>`).join("")}</select>
            </label>
            <label class="fl-select"><span class="sr-only">Sort by</span>
              <select data-sort>${Object.entries(SORTS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join("")}</select>
            </label>
            <div class="fl-layout-toggle" role="group" aria-label="Layout">
              <button type="button" class="icon-btn" aria-pressed="${state.layout === "list"}" data-layout="list" aria-label="List view" title="List view">${ICON.list}</button>
              <button type="button" class="icon-btn" aria-pressed="${state.layout === "grid"}" data-layout="grid" aria-label="Grid view" title="Grid view">${ICON.board}</button>
            </div>
          </div>
        </div>
        <p class="sr-only" role="status" aria-live="polite" data-live></p>
        <div class="fl-content" data-content></div>
        <div class="fl-dropzone" aria-hidden="true" hidden data-dropzone>${ICON.upload}<strong data-drop-label>Drop files to upload</strong></div>
      </section>
    </div>

    <aside class="fl-drawer" role="dialog" aria-modal="false" aria-labelledby="fl-drawer-title" hidden data-drawer></aside>

    <dialog class="fl-dialog" aria-labelledby="fl-upload-title" data-upload-dialog>
      <form method="dialog" class="fl-dialog__form" data-upload-form novalidate>
        <header class="fl-dialog__head">
          <h2 id="fl-upload-title">Upload files</h2>
          <button type="button" class="icon-btn" aria-label="Close" data-upload-close>${ICON.close}</button>
        </header>
        <div class="fl-dialog__body">
          <div class="fl-dialog__row">
            <label class="field"><span class="field__label">Project</span>
              <select name="project" required data-up-project>${projects.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select>
            </label>
            <label class="field"><span class="field__label">Folder</span>
              <select name="folder" required data-up-folder>${FOLDERS.filter((f) => f.clientUpload).map((f) => `<option>${esc(f.name)}</option>`).join("")}</select>
            </label>
          </div>
          <p class="fl-hint">${ICON.lock ?? ""}You can add files to <strong>Project documents</strong> and <strong>References</strong>. Other folders are managed by your project team.</p>
          <label class="fl-picker" data-picker>
            <input type="file" multiple class="sr-only" data-up-input>
            ${ICON.upload}
            <span><strong>Choose files</strong> or drag them here</span>
            <span class="cp-muted">PDF, Office, images, design files or ZIP · up to ${ClientProjects.formatBytes(ClientProjects.UPLOAD_LIMIT)} each</span>
          </label>
          <ul class="fl-queue" role="list" data-up-queue></ul>
          <label class="field"><span class="field__label">Note for the team <span class="cp-muted">(optional)</span></span>
            <textarea name="note" rows="2" maxlength="500" placeholder="What are these files for?"></textarea>
          </label>
          <p class="fl-error" role="alert" data-up-error></p>
        </div>
        <footer class="fl-dialog__foot">
          <button type="button" class="btn btn--secondary" data-upload-close>Cancel</button>
          <button type="submit" class="btn btn--primary" data-up-submit disabled>Upload</button>
        </footer>
      </form>
    </dialog>`;

  const $ = (s) => main.querySelector(s);
  const navEl = $("[data-nav]");
  const crumbsEl = $("[data-crumbs]");
  const contentEl = $("[data-content]");
  const drawer = $("[data-drawer]");
  const liveEl = $("[data-live]");

  // ---------- Navigation (locations) ----------
  function renderNav() {
    const count = (fn) => files.filter(fn).length;
    const loc = (attrs, label, n, current, icon) =>
      `<li><button type="button" class="fl-loc" ${attrs} ${current ? 'aria-current="true"' : ""}>${icon}<span>${esc(label)}</span><span class="fl-loc__count">${n}</span></button></li>`;
    navEl.innerHTML = `
      <ul class="fl-locs" role="list">
        ${loc('data-scope=""', "All files", files.length, !state.project && !state.scope, ICON.files)}
        ${loc('data-scope="recent"', "Recent", count(isRecent), !state.project && state.scope === "recent", ICON.calendar)}
        ${loc('data-scope="mine"', "Shared by you", count(isMine), !state.project && state.scope === "mine", ICON.upload)}
      </ul>
      <h2 class="fl-nav__title">Projects</h2>
      ${projects.length ? `<ul class="fl-locs" role="list">${projects
        .map((p) => {
          const open = state.project === p.id;
          const folders = FOLDERS.filter((f) => p.files.some((file) => file.folder === f.name));
          return `<li class="fl-proj ${open ? "is-open" : ""}">
            <button type="button" class="fl-loc" data-project="${esc(p.id)}" ${open && !state.folder ? 'aria-current="true"' : ""} aria-expanded="${open}">
              ${ProjectUI.thumb(p, "xs")}<span>${esc(p.name)}</span><span class="fl-loc__count">${p.files.length}</span></button>
            ${open && folders.length ? `<ul class="fl-locs fl-locs--folders" role="list">${folders
              .map((f) => loc(`data-project="${esc(p.id)}" data-folder="${esc(f.name)}"`, f.name, p.files.filter((file) => file.folder === f.name).length, state.folder === f.name, f.clientUpload ? ICON.files : ICON.lock))
              .join("")}</ul>` : ""}
          </li>`;
        })
        .join("")}</ul>` : `<p class="cp-muted fl-nav__empty">No projects yet.</p>`}`;
  }

  navEl.addEventListener("click", (event) => {
    const btn = event.target.closest(".fl-loc");
    if (!btn) return;
    if (btn.hasAttribute("data-scope")) {
      Object.assign(state, { project: "", folder: "", scope: btn.dataset.scope });
    } else {
      Object.assign(state, { project: btn.dataset.project, folder: btn.dataset.folder ?? "", scope: "" });
    }
    closeDrawer(false);
    render();
    navEl.querySelector('[aria-current="true"]')?.focus();
  });

  // ---------- Breadcrumbs ----------
  function locationLabel() {
    if (state.project) return state.folder || projectById(state.project)?.name;
    return state.scope === "recent" ? "Recent" : state.scope === "mine" ? "Shared by you" : "All files";
  }
  function renderCrumbs() {
    const parts = [];
    if (state.project) {
      parts.push(`<button type="button" class="fl-crumb" data-crumb="root">All files</button>`);
      const p = projectById(state.project);
      parts.push(state.folder ? `<button type="button" class="fl-crumb" data-crumb="project">${esc(p.name)}</button>` : "");
    }
    crumbsEl.innerHTML = `${parts.filter(Boolean).map((part) => `${part}${ICON.chevronRight}`).join("")}<h2 id="fl-location" class="fl-crumbs__current">${esc(locationLabel())}</h2>
      ${state.project ? `<a class="cp-link fl-crumbs__open" href="my-project.html?id=${encodeURIComponent(state.project)}#files">Open project ${ICON.arrowRight}</a>` : ""}`;
  }
  crumbsEl.addEventListener("click", (event) => {
    const crumb = event.target.closest("[data-crumb]");
    if (!crumb) return;
    if (crumb.dataset.crumb === "root") Object.assign(state, { project: "", folder: "", scope: "" });
    else state.folder = "";
    render();
    $("#fl-location").focus?.();
  });

  // ---------- Content ----------
  function folderCards(p) {
    return `<ul class="fl-folders" role="list">${FOLDERS.map((f) => {
      const n = p.files.filter((file) => file.folder === f.name).length;
      return `<li><button type="button" class="fl-folder" data-open-folder="${esc(f.name)}">
        <span class="fl-folder__icon ${f.clientUpload ? "" : "is-locked"}">${ICON.files}</span>
        <span class="fl-folder__name">${esc(f.name)}</span>
        <span class="fl-folder__meta">${n} ${n === 1 ? "file" : "files"}${f.clientUpload ? "" : ` · <span class="fl-lock">${ICON.lock}Team only</span>`}</span>
        <span class="fl-folder__hint">${esc(f.hint)}</span>
      </button></li>`;
    }).join("")}</ul>`;
  }

  const meta = (file) => [file.version ? `v${file.version}` : "", file.size].filter(Boolean).map(esc).join(" · ");

  function row(file) {
    return `<li class="fl-row ${state.file === file.id ? "is-selected" : ""}">
      <span class="cp-file__icon cp-file__icon--${esc(file.type)}">${TYPE_ICON[file.type] ?? ICON.file}</span>
      <span class="fl-row__main">
        <button type="button" class="fl-row__name" data-open-file="${esc(file.id)}">${esc(file.name)}</button>
        ${isNew(file) ? `<span class="badge badge--success fl-new">New</span>` : ""}
        <span class="cp-muted fl-row__where">${state.project ? meta(file) : `${esc(file.projectName)} · ${esc(file.folder)}`}</span>
      </span>
      <span class="fl-row__by">${ProjectUI.avatar({ name: file.uploadedBy }, "xs")}<span>${esc(isMine(file) ? "You" : file.uploadedBy)}</span></span>
      <span class="fl-row__date cp-muted">${file.updated ? `<time datetime="${file.updated.toISOString()}" title="${esc(ProjectUI.longDate(file.updated))}">${esc(ProjectUI.relativeDay(file.updated))}</time>` : ""}</span>
      <span class="fl-row__size cp-muted">${state.project ? "" : meta(file)}</span>
      <button type="button" class="icon-btn cp-icon-btn" data-download="${esc(file.id)}" aria-label="Download ${esc(file.name)}" title="Download">${ICON.download}</button>
    </li>`;
  }

  function tile(file) {
    return `<li><button type="button" class="fl-tile ${state.file === file.id ? "is-selected" : ""}" data-open-file="${esc(file.id)}">
      <span class="fl-tile__preview fl-tile__preview--${esc(file.type)}">${TYPE_ICON[file.type] ?? ICON.file}<span class="fl-tile__ext">${esc(file.name.split(".").pop().toUpperCase())}</span></span>
      <span class="fl-tile__name">${esc(file.name)}</span>
      <span class="cp-muted">${esc(file.updated ? ProjectUI.relativeDay(file.updated) : "")} · ${meta(file)}</span>
    </button></li>`;
  }

  function renderContent() {
    const list = visible();
    liveEl.textContent = `${list.length} ${list.length === 1 ? "file" : "files"} in ${locationLabel()}`;
    const project = projectById(state.project);
    const folder = FOLDERS.find((f) => f.name === state.folder);
    const filtered = state.q.trim() || state.type;

    const head = project && !state.folder && !filtered ? `<h3 class="fl-section-title">Folders</h3>${folderCards(project)}<h3 class="fl-section-title">All files in this project</h3>` : "";
    const folderNote = folder
      ? `<p class="fl-folder-note">${folder.clientUpload ? ICON.upload : ICON.lock}<span>${esc(folder.hint)}.${folder.clientUpload ? " You can add files here." : " Your project team adds files here; you can view and download them."}</span>
          ${folder.clientUpload ? `<button type="button" class="btn btn--secondary btn--sm" data-upload-open>Upload here</button>` : ""}</p>`
      : "";

    if (!files.length) {
      contentEl.innerHTML = `<div class="empty-panel"><img src="../../assets/mascot-lavender-sm.png" alt="" width="96" height="88">
        <h3>No files yet</h3><p>Agreements, designs and deliverables from your projects will appear here.${projects.length ? " You can also share files with your team." : ""}</p>
        ${projects.length ? `<button type="button" class="btn btn--primary" data-upload-open>${ICON.upload} Upload files</button>` : ""}</div>`;
      return;
    }
    if (!list.length) {
      contentEl.innerHTML = `${head}${folderNote}<div class="empty-panel empty-panel--quiet"><span class="empty-panel__icon">${filtered ? ICON.search : ICON.files}</span>
        <h3>${filtered ? "No files match" : state.scope === "mine" ? "You haven't shared any files yet" : "This folder is empty"}</h3>
        <p>${filtered ? "Try another search or file type." : folder?.clientUpload || state.scope === "mine" ? "Upload files to share them with your project team." : "Files will appear here when your team adds them."}</p>
        ${filtered ? `<button type="button" class="btn btn--secondary" data-clear>Clear search</button>` : folder?.clientUpload || state.scope === "mine" ? `<button type="button" class="btn btn--secondary" data-upload-open>Upload files</button>` : ""}</div>`;
      return;
    }
    contentEl.innerHTML = `${head}${folderNote}${
      state.layout === "grid"
        ? `<ul class="fl-grid" role="list">${list.map(tile).join("")}</ul>`
        : `<div class="fl-list-head ${state.project ? "is-project" : ""}" aria-hidden="true"><span>Name</span><span>Shared by</span><span>Updated</span><span>${state.project ? "" : "Size"}</span><span></span></div>
           <ul class="fl-rows ${state.project ? "is-project" : ""}" role="list">${list.map(row).join("")}</ul>`
    }`;
  }

  contentEl.addEventListener("click", (event) => {
    const openFolder = event.target.closest("[data-open-folder]");
    const openFile = event.target.closest("[data-open-file]");
    if (openFolder) {
      state.folder = openFolder.dataset.openFolder;
      render();
      $("#fl-location").focus?.();
    } else if (openFile) {
      openDrawer(openFile.dataset.openFile, openFile);
    } else if (event.target.closest("[data-clear]")) {
      state.q = "";
      state.type = "";
      $("[data-search]").value = "";
      $("[data-type]").value = "";
      render();
    }
  });

  // ---------- Detail drawer ----------
  let drawerReturn = null;
  function openDrawer(id, from) {
    const file = files.find((f) => f.id === id);
    if (!file) return;
    state.file = id;
    drawerReturn = from ?? null;
    drawer.innerHTML = `
      <header class="fl-drawer__head">
        <h2 id="fl-drawer-title">${esc(file.name)}</h2>
        <button type="button" class="icon-btn" aria-label="Close file details" data-drawer-close>${ICON.close}</button>
      </header>
      <div class="fl-drawer__body">
        <div class="fl-preview fl-tile__preview--${esc(file.type)}">${TYPE_ICON[file.type] ?? ICON.file}<span class="fl-tile__ext">${esc(file.name.split(".").pop().toUpperCase())}</span></div>
        <div class="fl-drawer__actions">
          <button type="button" class="btn btn--primary btn--sm" data-download="${esc(file.id)}">${ICON.download} Download</button>
          <button type="button" class="btn btn--secondary btn--sm" data-copy="${esc(file.id)}">${ICON.link} Copy link</button>
        </div>
        ${file.note ? `<p class="fl-note">${esc(file.note)}</p>` : ""}
        <dl class="cp-props">
          <div class="cp-prop"><dt>${ICON.layers}Project</dt><dd><a class="cp-link" href="my-project.html?id=${encodeURIComponent(file.projectId)}#files">${esc(file.projectName)}</a></dd></div>
          <div class="cp-prop"><dt>${ICON.files}Folder</dt><dd>${esc(file.folder)}</dd></div>
          <div class="cp-prop"><dt>${ICON.user}Shared by</dt><dd>${
            !isMine(file) && projectById(file.projectId)?.team.some((m) => m.name === file.uploadedBy)
              ? `<a class="cp-link" href="${ProjectUI.personUrl(file.uploadedBy, file.projectId)}">${esc(file.uploadedBy)}</a>`
              : esc(isMine(file) ? "You" : file.uploadedBy)
          }</dd></div>
          <div class="cp-prop"><dt>${ICON.calendar}Updated</dt><dd>${file.updated ? esc(ProjectUI.longDate(file.updated)) : "—"}</dd></div>
          <div class="cp-prop"><dt>${ICON.file}Size</dt><dd>${esc(file.size || "—")}</dd></div>
        </dl>
        <section aria-labelledby="fl-versions-title">
          <h3 class="cp-side-card__title" id="fl-versions-title">Version history</h3>
          <ol class="fl-versions" role="list">${file.versions
            .map((v, i) => `<li>
              <span class="cp-version">v${esc(v.version)}</span>
              <span class="fl-versions__main"><span>${esc(v.note || (i === file.versions.length - 1 ? "First version" : "Updated"))}</span>
                <span class="cp-muted">${esc(v.by ?? file.uploadedBy)}${v.at ? ` · ${esc(ProjectUI.shortDate(v.at))}` : ""}</span></span>
              ${i === 0 ? `<span class="badge badge--success">Current</span>` : `<button type="button" class="icon-btn" data-download="${esc(file.id)}" data-version="${esc(v.version)}" aria-label="Download version ${esc(v.version)}">${ICON.download}</button>`}
            </li>`)
            .join("")}</ol>
        </section>
        <a class="btn btn--secondary fl-discuss" href="support.html?project=${encodeURIComponent(file.projectId)}">${ICON.chat} Ask the team about this file</a>
      </div>`;
    drawer.hidden = false;
    main.classList.add("has-drawer");
    contentEl.querySelectorAll(".is-selected").forEach((el) => el.classList.remove("is-selected"));
    contentEl.querySelector(`[data-open-file="${CSS.escape(id)}"]`)?.closest(".fl-row, .fl-tile")?.classList.add("is-selected");
    syncUrl();
    drawer.querySelector("[data-drawer-close]").focus();
  }

  function closeDrawer(restore = true) {
    if (drawer.hidden) return;
    drawer.hidden = true;
    main.classList.remove("has-drawer");
    state.file = "";
    contentEl.querySelectorAll(".is-selected").forEach((el) => el.classList.remove("is-selected"));
    syncUrl();
    if (restore) (drawerReturn?.isConnected ? drawerReturn : $("[data-search]")).focus();
  }

  // Download / copy (mock: real downloads arrive with file storage)
  main.addEventListener("click", async (event) => {
    const dl = event.target.closest("[data-download]");
    const copy = event.target.closest("[data-copy]");
    if (event.target.closest("[data-drawer-close]")) closeDrawer();
    else if (dl) {
      const file = files.find((f) => f.id === dl.dataset.download);
      const v = dl.dataset.version ? ` (v${dl.dataset.version})` : "";
      ProjectUI.toast(`"${file?.name}"${v} will download once file storage is connected.`);
    } else if (copy) {
      const file = files.find((f) => f.id === copy.dataset.copy);
      try {
        await navigator.clipboard.writeText(new URL(fileUrl(file), location.href).href);
        ProjectUI.toast("Link copied. Only people on this project can open it.");
      } catch {
        ProjectUI.toast("Couldn't copy. Copy the address from your browser instead.");
      }
    } else if (event.target.closest("[data-upload-open]")) {
      openUpload();
    }
  });

  // ---------- Toolbar ----------
  let searchTimer;
  $("[data-search]").addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.q = event.target.value;
      render();
    }, 120);
  });
  $("[data-search]").addEventListener("keydown", (event) => {
    if (event.key === "Escape" && event.target.value) {
      event.stopPropagation();
      event.target.value = "";
      state.q = "";
      render();
    }
  });
  $("[data-type]").addEventListener("change", (event) => {
    state.type = event.target.value;
    render();
  });
  $("[data-sort]").addEventListener("change", (event) => {
    state.sort = event.target.value;
    render();
  });
  main.querySelector(".fl-layout-toggle").addEventListener("click", (event) => {
    const btn = event.target.closest("[data-layout]");
    if (!btn) return;
    state.layout = btn.dataset.layout;
    try { localStorage.setItem(LAYOUT_KEY, state.layout); } catch {}
    main.querySelectorAll("[data-layout]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
    renderContent();
  });
  document.addEventListener("keydown", (event) => {
    const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !dialog.open) {
      event.preventDefault();
      $("[data-search]").focus();
    } else if (event.key === "Escape" && !drawer.hidden && !dialog.open) {
      closeDrawer();
    }
  });

  // ---------- Upload ----------
  const dialog = $("[data-upload-dialog]");
  const form = $("[data-upload-form]");
  const queueEl = $("[data-up-queue]");
  const errorEl = $("[data-up-error]");
  const submitBtn = $("[data-up-submit]");
  let queue = [];

  function renderQueue() {
    const folder = form.elements.folder.value;
    queue = queue.map((item) => ({ ...item, error: ClientProjects.validateUpload(item.file, folder) }));
    queueEl.innerHTML = queue
      .map((item, i) => `<li class="fl-queue__item ${item.error ? "is-invalid" : ""}">
        <span class="cp-file__icon cp-file__icon--${esc(item.type)}">${TYPE_ICON[item.type] ?? ICON.file}</span>
        <span class="fl-queue__main"><span>${esc(item.file.name)}</span><span class="${item.error ? "fl-queue__error" : "cp-muted"}">${esc(item.error ?? ClientProjects.formatBytes(item.file.size))}</span></span>
        <button type="button" class="icon-btn" data-unqueue="${i}" aria-label="Remove ${esc(item.file.name)}">${ICON.close}</button>
      </li>`)
      .join("");
    const valid = queue.filter((item) => !item.error).length;
    submitBtn.disabled = !valid;
    submitBtn.textContent = valid ? `Upload ${valid} ${valid === 1 ? "file" : "files"}` : "Upload";
    errorEl.textContent = "";
  }

  const typeOf = (name) => {
    const ext = name.split(".").pop().toLowerCase();
    if (ext === "pdf") return "pdf";
    if (["fig", "sketch", "ai", "psd"].includes(ext)) return "design";
    if (["png", "jpg", "jpeg", "gif", "webp", "svg"].includes(ext)) return "image";
    if (["xls", "xlsx", "csv"].includes(ext)) return "sheet";
    if (ext === "zip") return "archive";
    return "doc";
  };
  function addToQueue(fileList) {
    for (const file of fileList) {
      if (!queue.some((item) => item.file.name === file.name && item.file.size === file.size)) queue.push({ file, type: typeOf(file.name) });
    }
    renderQueue();
  }

  function openUpload(preset = {}) {
    queue = [];
    form.reset();
    const uploadable = FOLDERS.filter((f) => f.clientUpload).map((f) => f.name);
    form.elements.project.value = preset.project ?? state.project ?? projects[0]?.id ?? "";
    if (!form.elements.project.value) form.elements.project.selectedIndex = 0;
    form.elements.folder.value = uploadable.includes(preset.folder ?? state.folder) ? preset.folder ?? state.folder : uploadable[0];
    renderQueue();
    dialog.showModal();
    form.querySelector("[data-picker]").focus?.();
    if (preset.files) addToQueue(preset.files);
  }

  form.querySelector("[data-up-input]").addEventListener("change", (event) => {
    addToQueue(event.target.files);
    event.target.value = "";
  });
  form.elements.folder.addEventListener("change", renderQueue);
  queueEl.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-unqueue]");
    if (!btn) return;
    queue.splice(Number(btn.dataset.unqueue), 1);
    renderQueue();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target.closest("[data-upload-close]") || event.target === dialog) dialog.close();
  });
  const picker = form.querySelector("[data-picker]");
  picker.tabIndex = 0;
  picker.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      picker.querySelector("input").click();
    }
  });
  ["dragover", "dragenter"].forEach((type) =>
    picker.addEventListener(type, (event) => {
      event.preventDefault();
      picker.classList.add("is-dragging");
    }),
  );
  ["dragleave", "drop"].forEach((type) => picker.addEventListener(type, () => picker.classList.remove("is-dragging")));
  picker.addEventListener("drop", (event) => {
    event.preventDefault();
    addToQueue(event.dataTransfer.files);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const valid = queue.filter((item) => !item.error);
    if (!valid.length) {
      errorEl.textContent = "Choose at least one file you're allowed to upload.";
      return;
    }
    const projectId = form.elements.project.value;
    const folder = form.elements.folder.value;
    const note = form.elements.note.value.trim();
    const now = new Date().toISOString();
    const records = valid.map((item) => ({
      id: `upload-${crypto.randomUUID?.() ?? Date.now() + Math.random()}`,
      projectId,
      folder,
      name: item.file.name,
      type: item.type,
      bytes: item.file.size,
      mime: item.file.type,
      version: "1",
      uploadedBy: user.name || "You",
      updatedAt: now,
      note: note || undefined,
      uploaded: true,
    }));
    if (!ClientProjects.addUploads(records)) {
      errorEl.textContent = "Couldn't save. Storage is blocked in this browser.";
      return;
    }
    dialog.close();
    load();
    Object.assign(state, { project: projectId, folder, scope: "", q: "", type: "" });
    $("[data-search]").value = "";
    $("[data-type]").value = "";
    render();
    ProjectUI.toast(`${records.length} ${records.length === 1 ? "file" : "files"} shared with your ${projectById(projectId)?.name ?? ""} team.`);
  });

  // Drag files anywhere onto the file area: opens the upload dialog pre-filled for this location.
  const dropArea = $("[data-drop]");
  const dropzone = $("[data-dropzone]");
  let dragDepth = 0;
  const hasFiles = (event) => [...(event.dataTransfer?.types ?? [])].includes("Files");
  dropArea.addEventListener("dragenter", (event) => {
    if (!hasFiles(event) || !projects.length) return;
    dragDepth += 1;
    dropzone.hidden = false;
    $("[data-drop-label]").textContent = state.project
      ? `Drop to upload to ${projectById(state.project)?.name}${state.folder ? ` › ${state.folder}` : ""}`
      : "Drop files to upload";
  });
  dropArea.addEventListener("dragover", (event) => hasFiles(event) && event.preventDefault());
  dropArea.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropzone.hidden = true;
  });
  dropArea.addEventListener("drop", (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    dropzone.hidden = true;
    openUpload({ files: event.dataTransfer.files });
  });

  // ---------- Render ----------
  function render() {
    syncUrl();
    renderNav();
    renderCrumbs();
    renderContent();
  }

  render();
  if (state.file && files.some((f) => f.id === state.file)) openDrawer(state.file);
  else state.file = "";
  if (wantsUpload && projects.length) openUpload();
})();
