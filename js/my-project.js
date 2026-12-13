// Project workspace (client portal): my-project.html?id=<projectId>
// Tabs follow Development Plan §4.3: Overview, Milestones, Deliverables, Files, Activity,
// with project properties and the assigned team in a side panel (Linear-style).
(() => {
  const user = Auth.user();
  const main = document.querySelector("main[data-my-project]");
  if (!user || !main) return;

  const { esc, ICON } = ProjectUI;
  const { APPROVAL } = ClientProjects;
  const id = new URLSearchParams(location.search).get("id") ?? "";
  let project = ClientProjects.get(user, id);

  if (!project) {
    document.title = "Project not found | Curiose";
    main.innerHTML = `
      <nav class="cp-crumbs" aria-label="Breadcrumb"><a href="my-projects.html">${ICON.chevronLeft}My Projects</a></nav>
      <section class="card empty-panel cp-notfound">
        <img src="../../assets/green-question.png" alt="" width="616" height="884">
        <h1 class="cp-notfound__title">We couldn't find that project</h1>
        <p>It may have been archived, or the link is incomplete. Your projects are all listed on My Projects.</p>
        <a class="btn btn--primary" href="my-projects.html">Back to My Projects</a>
      </section>`;
    return;
  }

  document.title = `${project.name} | Curiose`;

  const TABS = [
    { key: "overview", label: "Overview" },
    { key: "milestones", label: "Milestones", count: (p) => p.milestones.length },
    { key: "deliverables", label: "Deliverables", count: (p) => p.approvals.length, alert: (p) => p.needsReview },
    { key: "files", label: "Files", count: (p) => p.files.length },
    { key: "activity", label: "Activity" },
  ];
  const initialTab = TABS.some((t) => t.key === location.hash.slice(1)) ? location.hash.slice(1) : "overview";

  // ---------- Shell ----------
  function renderShell() {
    const due = ProjectUI.due(project);
    main.innerHTML = `
      <nav class="cp-crumbs" aria-label="Breadcrumb">
        <a href="my-projects.html">My Projects</a>${ICON.chevronRight}<span aria-current="page">${esc(project.name)}</span>
      </nav>

      <header class="cp-project-head">
        ${ProjectUI.thumb(project, "lg")}
        <div class="cp-project-head__copy">
          <h1>${esc(project.name)} ${project.mock ? ProjectUI.previewBadge() : ""}</h1>
          ${project.summary ? `<p>${esc(project.summary)}</p>` : ""}
          <div class="cp-project-head__meta">
            ${ProjectUI.statusBadge(project)}
            ${ProjectUI.healthPill(project.healthInfo)}
            <span class="cp-due--${due.tone}">${ICON.calendar}${esc(due.text)}</span>
          </div>
        </div>
        <div class="cp-project-head__actions">
          <button type="button" class="btn btn--secondary btn--sm" aria-pressed="${project.following}" data-follow></button>
          <button type="button" class="icon-btn cp-icon-btn" aria-label="Copy link to this project" title="Copy link" data-copy-link>${ICON.link}</button>
          <a class="btn btn--primary btn--sm" href="support.html?project=${encodeURIComponent(project.id)}">${ICON.chat} Message the team</a>
        </div>
      </header>

      ${project.needsReview ? `
      <aside class="cp-attention" aria-label="Waiting for you">
        <span class="cp-attention__icon">${ICON.approvals}</span>
        <p><strong>${project.needsReview} ${project.needsReview === 1 ? "deliverable needs" : "deliverables need"} your review</strong>
          <span>Approve it or request changes so the team can keep moving.</span></p>
        <button type="button" class="btn btn--primary btn--sm" data-goto-tab="deliverables">See deliverables ${ICON.arrowRight}</button>
      </aside>` : ""}

      <div class="cp-workspace">
        <div class="cp-workspace__main">
          <div class="cp-tabs" role="tablist" aria-label="Project sections">${TABS.map((tab) => {
            const count = tab.count?.(project);
            const alert = tab.alert?.(project);
            return `<button type="button" role="tab" class="cp-tab" id="tab-${tab.key}" aria-controls="panel-${tab.key}" aria-selected="false" tabindex="-1" data-tab="${tab.key}">
              ${esc(tab.label)}${alert ? `<span class="cp-tab__alert" aria-label="${alert} need review">${alert}</span>` : count ? `<span class="cp-tab__count">${count}</span>` : ""}</button>`;
          }).join("")}</div>
          ${TABS.map((tab) => `<section class="cp-panel" role="tabpanel" id="panel-${tab.key}" aria-labelledby="tab-${tab.key}" tabindex="0" hidden></section>`).join("")}
        </div>
        <aside class="cp-workspace__side" aria-label="Project details" data-side></aside>
      </div>`;
    renderFollow();
    renderSide();
  }

  // ---------- Header actions ----------
  function renderFollow() {
    const button = main.querySelector("[data-follow]");
    button.setAttribute("aria-pressed", String(project.following));
    button.innerHTML = project.following ? `${ICON.bell}<span>Following</span>` : `${ICON.bellOff}<span>Follow</span>`;
    button.title = project.following ? "You'll be notified about updates to this project" : "Get notified about updates to this project";
  }

  main.addEventListener("click", async (event) => {
    if (event.target.closest("[data-follow]")) {
      const next = !project.following;
      if (!ClientProjects.setFollowing(project.id, next)) return ProjectUI.toast("Couldn't save. Storage is blocked in this browser.");
      project.following = next;
      renderFollow();
      ProjectUI.toast(next ? "You'll be notified about updates to this project." : "You've stopped following this project.");
    } else if (event.target.closest("[data-copy-link]")) {
      try {
        await navigator.clipboard.writeText(location.href);
        ProjectUI.toast("Link copied.");
      } catch {
        ProjectUI.toast("Couldn't copy. Copy the address from your browser instead.");
      }
    } else if (event.target.closest("[data-goto-tab]")) {
      selectTab(event.target.closest("[data-goto-tab]").dataset.gotoTab, { focus: true, scroll: true });
    } else if (event.target.closest("[data-download]")) {
      const name = event.target.closest("[data-download]").dataset.download;
      ProjectUI.toast(`"${name}" will download once Shared Files is connected.`);
    }
  });

  // ---------- Tabs (WAI-ARIA tabs, automatic activation) ----------
  const rendered = new Set();
  function selectTab(key, { focus = false, scroll = false } = {}) {
    main.querySelectorAll("[role=tab]").forEach((tab) => {
      const selected = tab.dataset.tab === key;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    });
    main.querySelectorAll("[role=tabpanel]").forEach((panel) => {
      panel.hidden = panel.id !== `panel-${key}`;
    });
    if (!rendered.has(key)) {
      PANELS[key](main.querySelector(`#panel-${key}`));
      rendered.add(key);
    }
    history.replaceState(null, "", key === "overview" ? `${location.pathname}${location.search}` : `#${key}`);
    if (scroll) main.querySelector(".cp-tabs").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }

  function wireTabs() {
    const tablist = main.querySelector("[role=tablist]");
    tablist.addEventListener("click", (event) => {
      const tab = event.target.closest("[role=tab]");
      if (tab) selectTab(tab.dataset.tab);
    });
    tablist.addEventListener("keydown", (event) => {
      const tabs = [...tablist.querySelectorAll("[role=tab]")];
      const index = tabs.indexOf(document.activeElement);
      const moves = { ArrowRight: 1, ArrowLeft: -1, Home: -index, End: tabs.length - 1 - index };
      if (index === -1 || !(event.key in moves)) return;
      event.preventDefault();
      selectTab(tabs[(index + moves[event.key] + tabs.length) % tabs.length].dataset.tab, { focus: true });
    });
  }

  // ---------- Panels ----------
  const quiet = (icon, title, body, action = "") => `
    <div class="empty-panel empty-panel--quiet"><span class="empty-panel__icon">${icon}</span><h3>${title}</h3><p>${body}</p>${action}</div>`;

  const paragraphs = (text) =>
    String(text).split(/\n{2,}/).map((para) => `<p>${esc(para)}</p>`).join("");

  const PANELS = {
    overview(panel) {
      const current = project.stages && project.stage ? project.stages.indexOf(project.stage) : -1;
      const next = project.milestones.find((m) => m.state !== "done");
      const upNext = project.milestones
        .flatMap((m) => m.tasks.map((task) => ({ ...task, milestone: m.name, end: ClientProjects.parseDay(task.endDate) })))
        .filter((task) => !["done", "complete", "completed"].includes(String(task.status).toLowerCase()))
        .sort((a, b) => (a.end ?? Infinity) - (b.end ?? Infinity))
        .slice(0, 3);
      const latest = project.updates[0];

      panel.innerHTML = `
        ${project.stages ? `
        <section class="cp-block cp-stage-block" aria-labelledby="stage-title">
          <header class="cp-block__head">
            <h2 class="cp-block__title" id="stage-title">Where we are</h2>
            <p class="cp-stages__caption">${project.status === "completed"
              ? "All stages complete"
              : current >= 0
                ? `Step ${current + 1} of ${project.stages.length}${project.stages[current + 1] ? ` · Next: ${esc(project.stages[current + 1])}` : ""}`
                : ""}</p>
          </header>
          <ol class="cp-stages" style="--steps:${project.stages.length}">${project.stages
            .map((stage, i) => {
              const state = project.status === "completed" || i < current ? "done" : i === current ? "current" : "upcoming";
              return `<li class="cp-stage cp-stage--${state}" ${state === "current" ? 'aria-current="step"' : ""}>
                <span class="cp-stage__dot" aria-hidden="true">${state === "done" ? ICON.check : ""}</span>
                <span class="cp-stage__label">${esc(stage)}${state === "current" ? `<span class="cp-stage__now" aria-hidden="true">Now</span>` : ""}</span>
                <span class="sr-only">${state === "done" ? "(complete)" : state === "current" ? "(current stage)" : "(upcoming)"}</span>
              </li>`;
            })
            .join("")}</ol>
        </section>` : ""}

        <div class="cp-overview-grid">
          <section class="cp-block cp-update" aria-labelledby="update-title">
            <header class="cp-block__head">
              <h2 class="cp-block__title" id="update-title">Latest update</h2>
              ${project.updates.length > 1 ? `<button type="button" class="cp-link" data-goto-tab="activity">All updates</button>` : ""}
            </header>
            ${latest ? `
              <div class="cp-update__meta">
                ${ProjectUI.healthPill(ClientProjects.HEALTH[latest.health])}
                <span>${ProjectUI.avatar({ name: latest.author }, "xs")}${esc(latest.author)}</span>
                <time datetime="${esc(latest.createdAt)}">${esc(ProjectUI.relativeTime(new Date(latest.createdAt)))}</time>
              </div>
              <div class="cp-prose">${paragraphs(latest.body)}</div>`
              : quiet(ICON.pulse, "No updates yet", "Your project lead will post progress updates here.")}
          </section>

          <section class="cp-block cp-progress-block" aria-labelledby="progress-title">
            <h2 class="cp-block__title" id="progress-title">Progress</h2>
            ${project.progress === null
              ? `<p class="cp-muted">The timeline hasn't been set up yet.</p>`
              : `<p class="cp-progress-block__value"><strong>${project.progress}%</strong> <span>${project.tasksDone} of ${project.tasksTotal} tasks done</span></p>
                 ${ProjectUI.bar(project.progress, "Overall progress")}`}
            ${next ? `
              <div class="cp-next">
                <span class="cp-next__label">Current milestone</span>
                <button type="button" class="cp-next__name" data-goto-tab="milestones">${esc(next.name)}${ICON.chevronRight}</button>
                <span class="cp-muted">${next.done} of ${next.total} done${next.end ? ` · ends ${esc(ProjectUI.shortDate(next.end))}` : ""}</span>
              </div>` : ""}
          </section>
        </div>

        ${upNext.length ? `
        <section class="cp-block" aria-labelledby="next-title">
          <h2 class="cp-block__title" id="next-title">Coming up</h2>
          <ul class="cp-upnext" role="list">${upNext
            .map((task) => `
              <li>
                <span class="cp-task-state cp-task-state--${/progress/i.test(task.status) ? "active" : "upcoming"}" aria-hidden="true"></span>
                <span class="cp-upnext__name">${esc(task.name)}<span class="cp-muted">${esc(task.milestone)}</span></span>
                <span class="cp-muted">${task.end ? esc(ProjectUI.shortDate(task.end)) : ""}</span>
              </li>`)
            .join("")}</ul>
        </section>` : ""}

        ${project.description ? `
        <section class="cp-block" aria-labelledby="about-title">
          <h2 class="cp-block__title" id="about-title">About this project</h2>
          <div class="cp-prose">${paragraphs(project.description)}</div>
        </section>` : ""}`;
    },

    milestones(panel) {
      if (!project.milestones.length) {
        panel.innerHTML = quiet(ICON.flag, "No milestones yet", "Once the project plan is ready, its milestones and dates will appear here.");
        return;
      }
      const STATE = { done: "Complete", active: "In progress", upcoming: "Upcoming" };
      // Done share in green, in-progress share hatched in violet, so active work is visible before anything is done.
      const milestoneBar = (m) => {
        const active = m.tasks.filter((t) => /progress/i.test(String(t.status ?? ""))).length;
        const donePct = m.total ? (m.done / m.total) * 100 : 0;
        const activePct = m.total ? (active / m.total) * 100 : 0;
        return `<div class="progress cp-mbar" role="progressbar" aria-label="${esc(m.name)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(donePct)}"
          aria-valuetext="${m.done} of ${m.total} tasks done${active ? `, ${active} in progress` : ""}">
          <span style="width:${donePct}%"></span>${active ? `<span class="cp-mbar__active" style="width:${activePct}%"></span>` : ""}</div>`;
      };
      panel.innerHTML = `<ol class="cp-milestones" role="list">${project.milestones
        .map((m, index) => `
          <li class="cp-milestone cp-milestone--${m.state}">
            <span class="cp-milestone__marker" aria-hidden="true">${m.state === "done" ? ICON.check : index + 1}</span>
            <details class="cp-milestone__body" ${m.state === "active" ? "open" : ""}>
              <summary>
                <span class="cp-milestone__title">
                  <span class="cp-milestone__name">${esc(m.name)}</span>
                  <span class="cp-muted">${m.start && m.end ? `${esc(ProjectUI.shortDate(m.start))} – ${esc(ProjectUI.shortDate(m.end))}` : "Dates to be confirmed"}</span>
                </span>
                <span class="cp-milestone__stat">
                  <span class="badge badge--${m.state === "done" ? "success" : m.state === "active" ? "info" : "plain"}">${STATE[m.state]}</span>
                  <span class="cp-milestone__bar">${milestoneBar(m)}<span>${m.done}/${m.total}</span></span>
                </span>
                ${ICON.chevronDown}
              </summary>
              <ul class="cp-tasks" role="list">${m.tasks
                .map((task) => {
                  const raw = String(task.status || "Upcoming");
                  const tone = /done|complete/i.test(raw) ? "done" : /progress/i.test(raw) ? "active" : "upcoming";
                  const s = { done: "Done", active: "In progress", upcoming: "Upcoming" }[tone];
                  const end = ClientProjects.parseDay(task.endDate);
                  return `<li class="cp-task">
                    <span class="cp-task-state cp-task-state--${tone}" aria-hidden="true">${tone === "done" ? ICON.check : ""}</span>
                    <span class="cp-task__name">${esc(task.name)}</span>
                    <span class="cp-task__status">${esc(s)}</span>
                    <span class="cp-muted">${end ? esc(ProjectUI.shortDate(end)) : ""}</span>
                  </li>`;
                })
                .join("")}</ul>
            </details>
          </li>`)
        .join("")}</ol>`;
    },

    deliverables(panel) {
      const FILTERS = {
        all: { label: "All", test: () => true },
        review: { label: "Needs your review", test: (a) => APPROVAL[a.status].needsClient },
        changes: { label: "Changes requested", test: (a) => a.status === "changes-requested" },
        approved: { label: "Approved", test: (a) => a.status === "approved" },
      };
      let filter = project.needsReview ? "review" : "all";

      const render = () => {
        const items = project.approvals.filter(FILTERS[filter].test);
        panel.innerHTML = `
          <div class="cp-panel-bar">
            <div class="cp-views cp-views--sm" role="group" aria-label="Show deliverables">${Object.entries(FILTERS)
              .map(([key, f]) => `<button type="button" class="cp-view" aria-pressed="${filter === key}" data-deliv="${key}">${esc(f.label)}<span class="cp-view__count">${project.approvals.filter(f.test).length}</span></button>`)
              .join("")}</div>
            <a class="cp-link" href="approvals.html?project=${encodeURIComponent(project.id)}">Open Approval Station ${ICON.arrowRight}</a>
          </div>
          <p class="cp-note">${ICON.approvals}Approving a deliverable approves only that item. Final project sign-off is a separate step.</p>
          ${items.length
            ? `<ul class="cp-deliverables" role="list">${items
                .map((item) => {
                  const info = APPROVAL[item.status];
                  const submitted = ClientProjects.parseStamp(item.submittedAt);
                  const decided = ClientProjects.parseStamp(item.decidedAt);
                  return `<li class="cp-deliverable">
                    <span class="cp-deliverable__icon">${ICON.image}</span>
                    <span class="cp-deliverable__main">
                      <span class="cp-deliverable__title">${esc(item.title)}${item.version ? `<span class="cp-version">v${esc(String(item.version).replace(/^v/i, ""))}</span>` : ""}</span>
                      <span class="cp-muted">${decided ? `Decided ${esc(ProjectUI.relativeDay(decided).toLowerCase())}` : submitted ? `Submitted ${esc(ProjectUI.relativeDay(submitted).toLowerCase())}` : ""}</span>
                    </span>
                    <span class="badge badge--${info.tone}">${esc(info.label)}</span>
                    <a class="btn ${info.needsClient ? "btn--primary" : "btn--ghost"} btn--sm" href="approvals.html?project=${encodeURIComponent(project.id)}#${encodeURIComponent(item.id ?? "")}">${info.needsClient ? "Review" : "View"}<span class="sr-only"> ${esc(item.title)}</span></a>
                  </li>`;
                })
                .join("")}</ul>`
            : quiet(ICON.check, filter === "review" ? "You're all caught up" : "Nothing here yet", filter === "review" ? "When the team submits work for your review, it will appear here." : "Deliverables submitted for this project will appear here.")}`;
      };
      panel.addEventListener("click", (event) => {
        const button = event.target.closest("[data-deliv]");
        if (!button) return;
        filter = button.dataset.deliv;
        render();
        panel.querySelector(`[data-deliv="${filter}"]`).focus();
      });
      render();
    },

    files(panel) {
      const base = `files.html?project=${encodeURIComponent(project.id)}`;
      const upload = `<a class="btn btn--secondary btn--sm" href="${base}#upload">${ICON.upload} Upload files</a>`;
      if (!project.files.length) {
        panel.innerHTML = quiet(ICON.files, "No files shared yet", "Agreements, design assets and final deliverables for this project will appear here.", upload);
        return;
      }
      const TYPE_ICON = { pdf: ICON.file, design: ICON.image, image: ICON.image, sheet: ICON.sheet, archive: ICON.archive, doc: ICON.file };
      // Folder order follows Shared Files; recent files first inside each folder.
      const folders = ClientProjects.FOLDERS.map((f) => f.name).filter((name) => project.files.some((f) => f.folder === name));
      panel.innerHTML = `
        <div class="cp-panel-bar"><span class="cp-muted">${project.files.length} files in ${folders.length} ${folders.length === 1 ? "folder" : "folders"}</span>
          <span class="cp-panel-bar__actions">${upload}<a class="cp-link" href="${base}">Open in Files ${ICON.arrowRight}</a></span></div>
        ${folders
          .map((folder) => `
          <section class="cp-folder" aria-label="${esc(folder)}">
            <h3 class="cp-folder__title"><a href="${base}&folder=${encodeURIComponent(folder)}">${ICON.files}${esc(folder)}</a></h3>
            <ul class="cp-files" role="list">${project.files
              .filter((f) => f.folder === folder)
              .map((file) => `<li class="cp-file">
                  <span class="cp-file__icon cp-file__icon--${esc(file.type)}">${TYPE_ICON[file.type] ?? ICON.file}</span>
                  <span class="cp-file__main"><a class="cp-file__name" href="${base}&folder=${encodeURIComponent(folder)}&file=${encodeURIComponent(file.id)}">${esc(file.name)}</a>
                    <span class="cp-muted">${[file.version ? `v${file.version}` : "", file.size, file.updated ? `Updated ${ProjectUI.relativeDay(file.updated).toLowerCase()}` : "", file.uploaded || file.uploadedBy === user.name ? "Shared by you" : ""].filter(Boolean).map(esc).join(" · ")}</span></span>
                  <button type="button" class="icon-btn cp-icon-btn" data-download="${esc(file.name)}" aria-label="Download ${esc(file.name)}">${ICON.download}</button>
                </li>`)
              .join("")}</ul>
          </section>`)
          .join("")}`;
    },

    activity(panel) {
      const ACT_ICON = { file: ICON.upload, submission: ICON.approvals, approval: ICON.check, milestone: ICON.flag, status: ICON.pause };
      const render = () => {
        const events = [
          ...project.updates.map((u) => ({ at: new Date(u.createdAt), type: "update", u })),
          ...project.activity.map((a) => ({ at: new Date(a.at), type: "event", a })),
          ...project.comments.map((c) => ({ at: new Date(c.createdAt), type: "comment", c })),
          ...project.files
            .filter((f) => f.uploaded && f.updated)
            .map((f) => ({ at: f.updated, type: "event", a: { kind: "file", actor: "You", text: `shared ${f.name} in ${f.folder}` } })),
        ]
          .filter((e) => !Number.isNaN(e.at.getTime()))
          .sort((a, b) => b.at - a.at);

        panel.innerHTML = `
          <form class="cp-composer" data-composer novalidate>
            ${ProjectUI.avatar({ name: user.name || "You" })}
            <div class="cp-composer__body">
              <label class="sr-only" for="cp-comment">Write a comment for the project team</label>
              <textarea id="cp-comment" name="comment" rows="2" maxlength="2000" placeholder="Ask a question or leave a note for the team…" required></textarea>
              <div class="cp-composer__foot">
                <span class="cp-muted">Comments aren't approvals. Use <a href="approvals.html">Approval Station</a> to approve work.</span>
                <button type="submit" class="btn btn--primary btn--sm">Comment</button>
              </div>
            </div>
          </form>
          ${events.length
            ? `<ol class="cp-feed" role="list">${events
                .map((e) => {
                  const when = `<time datetime="${e.at.toISOString()}" title="${esc(ProjectUI.longDate(e.at))}">${esc(ProjectUI.relativeTime(e.at))}</time>`;
                  if (e.type === "update") {
                    return `<li class="cp-feed__item cp-feed__item--card">
                      <div class="cp-feed__card">
                        <div class="cp-update__meta">${ProjectUI.avatar({ name: e.u.author }, "xs")}<strong>${esc(e.u.author)}</strong> posted an update ${ProjectUI.healthPill(ClientProjects.HEALTH[e.u.health])} ${when}</div>
                        <div class="cp-prose">${paragraphs(e.u.body)}</div>
                      </div></li>`;
                  }
                  if (e.type === "comment") {
                    return `<li class="cp-feed__item cp-feed__item--card">
                      <div class="cp-feed__card cp-feed__card--comment">
                        <div class="cp-update__meta">${ProjectUI.avatar({ name: e.c.author }, "xs")}<strong>${esc(e.c.author)}</strong> commented ${when}</div>
                        <div class="cp-prose">${paragraphs(e.c.body)}</div>
                      </div></li>`;
                  }
                  return `<li class="cp-feed__item">
                    <span class="cp-feed__icon">${ACT_ICON[e.a.kind] ?? ICON.bolt}</span>
                    <p><strong>${esc(e.a.actor ?? "Curiose team")}</strong> ${esc(e.a.text)} · ${when}</p></li>`;
                })
                .join("")}</ol>`
            : quiet(ICON.bolt, "No activity yet", "Updates, submissions and comments on this project will show up here.")}`;
      };

      panel.addEventListener("submit", (event) => {
        event.preventDefault();
        const field = panel.querySelector("#cp-comment");
        const body = field.value.trim();
        if (!body) {
          field.focus();
          return ProjectUI.toast("Write a comment first.");
        }
        const comment = { id: crypto.randomUUID?.() ?? String(Date.now()), body, author: user.name || "You", createdAt: new Date().toISOString() };
        const saved = ClientProjects.addComment(project.id, comment);
        if (!saved) return ProjectUI.toast("Couldn't post. Storage is blocked in this browser.");
        project.comments = saved;
        render();
        panel.querySelector("#cp-comment").focus();
        ProjectUI.toast("Comment posted. Your project team will see it.");
      });
      panel.addEventListener("keydown", (event) => {
        if (event.target.id === "cp-comment" && event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          panel.querySelector("[data-composer]").requestSubmit();
        }
      });
      render();
    },
  };

  // ---------- Side panel ----------
  function renderSide() {
    const side = main.querySelector("[data-side]");
    const prop = (icon, label, value) => `<div class="cp-prop"><dt>${icon}${esc(label)}</dt><dd>${value}</dd></div>`;
    const due = ProjectUI.due(project);
    side.innerHTML = `
      <section class="cp-side-card" aria-labelledby="props-title">
        <h2 class="cp-side-card__title" id="props-title">Details</h2>
        <dl class="cp-props">
          ${prop(ICON.layers, "Status", ProjectUI.statusBadge(project))}
          ${prop(ICON.pulse, "Health", ProjectUI.healthPill(project.healthInfo))}
          ${project.stage ? prop(ICON.flag, "Stage", esc(project.stage)) : ""}
          ${prop(ICON.check, "Progress", project.progress === null ? `<span class="cp-muted">No tasks yet</span>` : `${ProjectUI.ring(project.progress, "Overall")}`)}
          ${prop(ICON.calendar, "Started", project.start ? esc(ProjectUI.longDate(project.start)) : `<span class="cp-muted">Not set</span>`)}
          ${prop(ICON.calendar, "Target date", project.end ? `${esc(ProjectUI.longDate(project.end))}<span class="cp-due--${due.tone} cp-prop__hint">${esc(project.status === "completed" ? "Delivered" : ProjectUI.relativeDay(project.end))}</span>` : `<span class="cp-muted">Not set</span>`)}
        </dl>
      </section>

      <section class="cp-side-card" aria-labelledby="team-title">
        <h2 class="cp-side-card__title" id="team-title">Your team</h2>
        ${project.team.length
          ? `<ul class="cp-team" role="list">${project.team
              .map((m) => `<li>${ProjectUI.avatar(m)}<span><a class="cp-team__name" href="${ProjectUI.personUrl(m.name, project.id)}">${esc(m.name)}</a>${m.role ? `<span class="cp-muted">${esc(m.role)}${project.lead && m.name === project.lead.name ? " · Lead" : ""}</span>` : ""}</span></li>`)
              .join("")}</ul>
            <a class="cp-link" href="team.html?project=${encodeURIComponent(project.id)}">Meet the team ${ICON.arrowRight}</a>`
          : `<p class="cp-muted">Your team will appear here once they're assigned.</p>`}
      </section>

      <section class="cp-side-card" aria-labelledby="links-title">
        <h2 class="cp-side-card__title" id="links-title">Shortcuts</h2>
        <ul class="cp-shortcuts" role="list">
          <li><a href="support.html?project=${encodeURIComponent(project.id)}">${ICON.chat}Project chat</a></li>
          <li><a href="files.html?project=${encodeURIComponent(project.id)}">${ICON.files}Project files</a></li>
          <li><a href="calendar.html">${ICON.calendar}Book a meeting</a></li>
          <li><a href="documents.html">${ICON.file}Agreements</a></li>
          <li><a href="billing.html">${ICON.sheet}Invoices</a></li>
        </ul>
      </section>`;
  }

  renderShell();
  wireTabs();
  selectTab(initialTab);
})();
