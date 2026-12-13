// Messages (client portal): support.html
// Project Chat (one conversation per project, with its assigned team) and General Support
// (ticket-like requests for account, portal or service help), per Development Plan §4.1 / §4.6.
// Two panes on desktop (conversation list + thread); one pane at a time at 1023px and below.
// Deep links: support.html?project=<projectId> or support.html?thread=<threadId>.
// A chat message is never an approval: deliverables link to Approval Station instead.
(() => {
  const user = Auth.user();
  const main = document.querySelector("main[data-messages]");
  if (!user || !main) return;

  const { esc, ICON } = ProjectUI;
  const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
  const I = {
    ...ICON,
    send: svg('<path d="M4.5 12 20 4.5 15.5 20l-3.2-6.3z"/><path d="m12.3 13.7 7.7-9.2"/>'),
    clip: svg('<path d="m20 11.5-7.8 7.8a5 5 0 0 1-7.1-7.1l8.2-8.2a3.3 3.3 0 0 1 4.7 4.7l-8.2 8.2a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/>'),
    support: svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/><path d="m6 6 3.5 3.5M18 6l-3.5 3.5M6 18l3.5-3.5M18 18l-3.5-3.5"/>'),
    inbox: svg('<path d="M3.5 13.5 6 5.5h12l2.5 8V18a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 13.5h5l1 2.5h5l1-2.5h5"/>'),
    info: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>'),
  };

  const mobileQuery = matchMedia("(max-width: 1023px)");
  const isMobile = () => mobileQuery.matches;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const MAX_FILE = 25 * 1024 * 1024;
  const GROUP_GAP = 5 * 60_000;

  const FILTERS = {
    all: { label: "All", test: () => true },
    unread: { label: "Unread", test: (t) => t.unread > 0 },
    project: { label: "Projects", test: (t) => t.kind === "project" },
    support: { label: "Support", test: (t) => t.kind === "support" },
  };

  // ---------- State ----------
  let threads = ClientMessages.threads(user);
  const state = {
    filter: "all",
    q: "",
    activeId: null,
    drafts: {},       // threadId -> unsent text
    files: {},        // threadId -> [{ name, size, type }] waiting to send
    typing: {},       // threadId -> name of the person "typing" (mock replies)
  };
  const find = (id) => threads.find((t) => t.id === id) ?? null;
  const active = () => find(state.activeId);
  const refresh = () => { threads = ClientMessages.threads(user); };

  // ---------- Formatting ----------
  const fmt = (date, options) => new Intl.DateTimeFormat(undefined, options).format(date);
  const clock = (date) => fmt(date, { hour: "numeric", minute: "2-digit" });
  const dayKey = (date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  function dayLabel(date) {
    const offset = ProjectUI.daysFromToday(date);
    if (offset === 0) return "Today";
    if (offset === -1) return "Yesterday";
    if (offset > -7) return fmt(date, { weekday: "long", month: "short", day: "numeric" });
    return ProjectUI.longDate(date);
  }
  function fileSize(bytes) {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
  }
  function fileIcon(file) {
    const type = `${file.type} ${file.name}`.toLowerCase();
    if (/image|\.(png|jpe?g|gif|webp|svg|heic)\b/.test(type)) return I.image;
    if (/zip|compressed|\.(zip|rar|7z)\b/.test(type)) return I.archive;
    if (/sheet|excel|csv|\.(xlsx?|csv|numbers)\b/.test(type)) return I.sheet;
    return I.file;
  }
  const firstName = (name) => String(name ?? "").split(" ")[0];
  const teamNames = (thread) => {
    const names = thread.participants.map((p) => firstName(p.name));
    if (names.length <= 3) return names.join(", ");
    return `${names.slice(0, 3).join(", ")} +${names.length - 3}`;
  };
  const ticketLabel = (thread) => (thread.ticket ? `Request #${thread.ticket}` : "Support request");
  const statusBadge = (thread) =>
    thread.statusInfo ? `<span class="badge badge--${thread.statusInfo.tone}">${esc(thread.statusInfo.label)}</span>` : "";

  function preview(thread) {
    const last = thread.last;
    if (!last) return thread.kind === "project" ? "No messages yet. Say hello to your team." : "No messages yet.";
    const who = last.from === "client" ? "You" : firstName(last.author?.name);
    const text = last.body || (last.attachments.length ? `Sent ${last.attachments.length === 1 ? last.attachments[0].name : `${last.attachments.length} files`}` : "");
    return `${who}: ${text}`;
  }

  const visual = (thread, size = "") =>
    thread.kind === "support"
      ? `<span class="msg-support-icon ${size ? `msg-support-icon--${size}` : ""}" aria-hidden="true">${I.support}</span>`
      : ProjectUI.thumb({ id: thread.projectId ?? thread.id, name: thread.title }, size);

  // ---------- Shell ----------
  const preview_ = ClientMessages.usesPreviewData() || ClientProjects.usesPreviewData();
  main.innerHTML = `
    <header class="page-header msg-header">
      <div class="page-header__copy">
        <h1>Messages ${preview_ ? ProjectUI.previewBadge() : ""}</h1>
        <p>Chat with the team on each project, or ask our support team for help with your account.</p>
      </div>
      <button type="button" class="btn btn--primary" data-new-support data-deeplink-new>${I.plus} Start a support request</button>
    </header>

    <section class="msg-shell card" data-pane="list" aria-label="Conversations and messages">
      <div class="msg-sidebar">
        <div class="msg-tools">
          <div class="msg-search">
            ${I.search}
            <label class="sr-only" for="msg-search">Search conversations</label>
            <input id="msg-search" type="search" placeholder="Search conversations" autocomplete="off" data-search>
          </div>
          <div class="msg-filters" role="group" aria-label="Show conversations">
            ${Object.entries(FILTERS).map(([key, f]) => `
              <button type="button" class="msg-filter" data-filter="${key}" aria-pressed="${key === state.filter}">${f.label}${key === "unread" ? ` <span class="msg-filter__count" data-unread-count></span>` : ""}</button>`).join("")}
          </div>
        </div>
        <p class="sr-only" role="status" data-list-status></p>
        <nav class="msg-list-wrap" aria-label="Conversations">
          <ul class="msg-list" data-list></ul>
        </nav>
      </div>
      <div class="msg-main" data-thread></div>
    </section>

    <dialog class="msg-dialog" aria-labelledby="msg-new-title" data-dialog>
      <form class="msg-dialog__form" data-new-form novalidate>
        <header class="msg-dialog__head">
          <span class="msg-support-icon" aria-hidden="true">${I.support}</span>
          <div>
            <h2 id="msg-new-title" class="msg-dialog__title">Start a support request</h2>
            <p class="msg-dialog__sub">For help with your account, the portal, billing or our services. For project work, message your project team instead.</p>
          </div>
          <button type="button" class="icon-btn" data-dialog-close aria-label="Close">${I.close}</button>
        </header>
        <div class="msg-field">
          <label for="msg-new-subject">Subject</label>
          <input id="msg-new-subject" name="subject" maxlength="120" required placeholder="For example: I can't download an invoice" autocomplete="off" aria-describedby="msg-new-subject-error">
          <p class="msg-field__error" id="msg-new-subject-error" hidden>Add a short subject.</p>
        </div>
        <div class="msg-field">
          <label for="msg-new-body">How can we help?</label>
          <textarea id="msg-new-body" name="body" rows="5" required placeholder="Tell us what's happening. Screenshots or steps help us sort it faster." aria-describedby="msg-new-body-error"></textarea>
          <p class="msg-field__error" id="msg-new-body-error" hidden>Tell us a little about what you need.</p>
        </div>
        <footer class="msg-dialog__foot">
          <button type="button" class="btn btn--ghost" data-dialog-close>Cancel</button>
          <button type="submit" class="btn btn--primary">${I.send} Send request</button>
        </footer>
      </form>
    </dialog>`;

  const shell = main.querySelector(".msg-shell");
  const listEl = main.querySelector("[data-list]");
  const listStatus = main.querySelector("[data-list-status]");
  const threadEl = main.querySelector("[data-thread]");
  const searchEl = main.querySelector("[data-search]");
  const dialog = main.querySelector("[data-dialog]");
  const newForm = main.querySelector("[data-new-form]");

  // ---------- Conversation list ----------
  const matchesQuery = (thread) => {
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    return [thread.title, thread.ticket && `#${thread.ticket}`, ...thread.participants.map((p) => p.name), ...thread.messages.map((m) => m.body), ...thread.messages.flatMap((m) => m.attachments.map((a) => a.name))]
      .some((text) => String(text ?? "").toLowerCase().includes(q));
  };
  const visibleThreads = () => threads.filter(FILTERS[state.filter].test).filter(matchesQuery);

  function convItem(thread) {
    const current = thread.id === state.activeId;
    const when = thread.last ? new Date(thread.last.createdAt) : null;
    const href = thread.kind === "project" && thread.projectId ? `?project=${encodeURIComponent(thread.projectId)}` : `?thread=${encodeURIComponent(thread.id)}`;
    return `
      <li>
        <a class="msg-conv ${thread.unread ? "is-unread" : ""} msg-conv--${thread.kind}" href="${href}" data-open="${esc(thread.id)}" ${current ? 'aria-current="true"' : ""}>
          ${visual(thread, "sm")}
          <span class="msg-conv__main">
            <span class="msg-conv__top">
              <span class="msg-conv__title">${esc(thread.title)}</span>
              ${when ? `<time class="msg-conv__time" datetime="${esc(thread.last.createdAt)}">${esc(ProjectUI.relativeTime(when))}</time>` : ""}
            </span>
            <span class="msg-conv__kind">${thread.kind === "support" ? `Support · ${esc(ticketLabel(thread))}` : "Project chat"}${thread.kind === "support" ? statusBadge(thread) : ""}</span>
            <span class="msg-conv__preview">${esc(preview(thread))}</span>
          </span>
          ${thread.unread ? `<span class="msg-conv__dot" aria-hidden="true"></span><span class="sr-only">, ${thread.unread} unread</span>` : ""}
        </a>
      </li>`;
  }

  function renderList() {
    const focusedId = document.activeElement?.closest?.("[data-open]")?.dataset.open;
    const list = visibleThreads();
    const unread = threads.reduce((sum, t) => sum + t.unread, 0);
    main.querySelector("[data-unread-count]").textContent = unread ? String(unread) : "";
    main.querySelectorAll("[data-filter]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.filter === state.filter)));

    if (!threads.length) {
      listEl.innerHTML = `<li class="msg-list-empty">
        <div class="empty-panel">
          <img src="../../assets/green-question.png" alt="" width="616" height="884">
          <h3>No conversations yet</h3>
          <p>When a project starts, its team chat appears here. You can also ask us anything with a support request.</p>
        </div></li>`;
    } else if (!list.length) {
      const searching = Boolean(state.q.trim());
      listEl.innerHTML = `<li class="msg-list-empty">
        <div class="empty-panel empty-panel--quiet">
          <span class="msg-empty-icon">${searching ? I.search : I.check}</span>
          <h3>${searching ? "No conversations match" : state.filter === "unread" ? "You're all caught up" : `No ${FILTERS[state.filter].label.toLowerCase()} conversations`}</h3>
          <p>${searching ? "Try a different word, or search all conversations." : state.filter === "unread" ? "New messages from your team will show up here." : "Switch to All to see every conversation."}</p>
          <button type="button" class="btn btn--secondary btn--sm" data-reset-list>${searching ? "Clear search" : "Show all"}</button>
        </div></li>`;
    } else {
      listEl.innerHTML = list.map(convItem).join("");
    }
    listStatus.textContent = state.q.trim() || state.filter !== "all"
      ? `${list.length} ${list.length === 1 ? "conversation" : "conversations"} shown`
      : "";
    if (focusedId) listEl.querySelector(`[data-open="${CSS.escape(focusedId)}"]`)?.focus();
  }

  // ---------- Thread ----------
  function reviewCard(review) {
    const approval = ClientMessages.approval(review.approvalId);
    const status = approval?.statusInfo;
    return `
      <a class="msg-review" href="approvals.html">
        <span class="msg-review__icon">${I.approvals}</span>
        <span class="msg-review__copy">
          <span class="msg-review__title">${esc(review.title)}${review.version ? ` <span class="msg-review__ver">v${esc(review.version)}</span>` : ""}</span>
          <span class="msg-review__sub">${status ? `${esc(status.label)} · ` : ""}Review and decide in Approval Station</span>
        </span>
        <span class="msg-review__go">${I.arrowRight}</span>
      </a>`;
  }

  function attachmentChips(files) {
    if (!files.length) return "";
    return `<ul class="msg-files" aria-label="Attachments">${files.map((f) => `
      <li class="msg-file" title="${esc(f.name)}">
        <span class="msg-file__icon">${fileIcon(f)}</span>
        <span class="msg-file__name">${esc(f.name)}</span>
        ${f.size ? `<span class="msg-file__size">${esc(fileSize(f.size))}</span>` : ""}
      </li>`).join("")}</ul>`;
  }

  const continues = (msg, prev) =>
    prev && prev.from === msg.from && (prev.author?.name ?? "") === (msg.author?.name ?? "") &&
    dayKey(new Date(prev.createdAt)) === dayKey(new Date(msg.createdAt)) &&
    new Date(msg.createdAt) - new Date(prev.createdAt) < GROUP_GAP;

  function messageRow(msg, prev, thread) {
    const mine = msg.from === "client";
    const cont = continues(msg, prev);
    const date = new Date(msg.createdAt);
    const author = msg.author ?? { name: "Curiose team" };
    const name = mine ? "You" : author.name;
    const role = mine ? "" : author.role ?? (thread.kind === "support" ? "Client Support" : "");
    return `
      <div class="msg-item ${mine ? "is-mine" : ""} ${cont ? "is-cont" : ""}" data-msg="${esc(msg.id)}">
        ${mine ? "" : cont ? `<span class="msg-item__gutter" aria-hidden="true"></span>` : ProjectUI.avatar(author, "sm")}
        <div class="msg-item__body">
          ${cont ? `<span class="sr-only">${esc(name)}, ${esc(clock(date))}:</span>` : `
          <p class="msg-item__meta">
            <span class="msg-item__name">${esc(name)}</span>
            ${role ? `<span class="msg-item__role">${esc(role)}</span>` : ""}
            <time datetime="${esc(msg.createdAt)}">${esc(clock(date))}</time>
          </p>`}
          ${msg.body ? `<div class="msg-bubble" title="${esc(clock(date))}">${esc(msg.body)}</div>` : ""}
          ${attachmentChips(msg.attachments)}
          ${msg.review ? reviewCard(msg.review) : ""}
        </div>
      </div>`;
  }

  const dayDivider = (date) =>
    `<div class="msg-day" role="separator"><span>${esc(dayLabel(date))}</span></div>`;

  function logHtml(thread, firstUnreadId) {
    let html = "";
    let prev = null;
    for (const msg of thread.messages) {
      const date = new Date(msg.createdAt);
      const newDay = !prev || dayKey(new Date(prev.createdAt)) !== dayKey(date);
      if (newDay) html += dayDivider(date);
      if (msg.id === firstUnreadId) {
        html += `<div class="msg-new" role="separator"><span>New</span></div>`;
        prev = null;
      }
      html += messageRow(msg, newDay ? null : prev, thread);
      prev = msg;
    }
    return html;
  }

  function emptyThread(thread) {
    return thread.kind === "project"
      ? `<div class="empty-panel msg-thread-empty">
          <img src="../../assets/purple-laptop.png" alt="" width="680" height="788">
          <h3>Start the conversation</h3>
          <p>Ask a question or share an idea. ${esc(teamNames(thread) || "Your team")} will see it here.</p>
        </div>`
      : `<div class="empty-panel msg-thread-empty">
          <img src="../../assets/pink-clipboard.png" alt="" width="656" height="852">
          <h3>No messages yet</h3>
          <p>Describe what you need and our support team will reply here.</p>
        </div>`;
  }

  function composer(thread) {
    const resolved = thread.status === "resolved";
    return `
      <form class="msg-composer" data-composer novalidate>
        ${resolved ? `<p class="msg-composer__notice">${I.info}<span>This request is resolved. Sending a reply will reopen it.</span></p>` : ""}
        <div class="msg-composer__box">
          <ul class="msg-chips" data-chips aria-label="Files to send" hidden></ul>
          <label class="sr-only" for="msg-input">${thread.kind === "support" ? "Reply to Curiose Support" : `Message the ${esc(thread.title)} team`}</label>
          <textarea id="msg-input" rows="1" placeholder="${thread.kind === "support" ? "Write a reply…" : `Message ${esc(teamNames(thread) || "your team")}…`}" data-input aria-describedby="msg-composer-hint"></textarea>
          <div class="msg-composer__bar">
            <input type="file" class="msg-file-input" id="msg-file" multiple tabindex="-1" aria-hidden="true" data-file>
            <button type="button" class="icon-btn msg-attach" data-attach aria-label="Attach files">${I.clip}</button>
            <span class="msg-composer__hint" id="msg-composer-hint">Enter to send, Shift + Enter for a new line</span>
            <button type="submit" class="btn btn--primary btn--sm msg-send" data-send disabled>${I.send}<span>Send</span></button>
          </div>
        </div>
        ${thread.kind === "project"
          ? `<p class="msg-composer__note">${I.approvals}<span>Messages are not approvals. To approve a deliverable or request changes, use <a href="approvals.html">Approval Station</a>.</span></p>`
          : `<p class="msg-composer__note">${I.info}<span>Our support team usually replies within one business day.</span></p>`}
      </form>`;
  }

  function threadHead(thread) {
    const projectLink = thread.kind === "project" && thread.project
      ? `<a class="btn btn--secondary btn--sm msg-head__project" href="my-project.html?id=${encodeURIComponent(thread.projectId)}">${I.layers}<span>Open project</span></a>`
      : "";
    const supportAction = thread.kind === "support"
      ? `<button type="button" class="btn btn--secondary btn--sm" data-toggle-status>${thread.status === "resolved" ? "Reopen request" : `${I.check}<span>Mark resolved</span>`}</button>`
      : "";
    return `
      <header class="msg-head">
        <button type="button" class="icon-btn msg-back" data-back aria-label="Back to conversations">${I.chevronLeft}</button>
        ${visual(thread)}
        <div class="msg-head__titles">
          <h2 class="msg-head__title" id="msg-thread-title" tabindex="-1">${esc(thread.title)}</h2>
          <p class="msg-head__sub">${thread.kind === "support"
            ? `General Support · ${esc(ticketLabel(thread))} ${statusBadge(thread)}`
            : `Project chat${thread.project ? ` · ${esc(thread.project.statusInfo.label)}` : ""}${thread.participants.length ? ` · ${esc(teamNames(thread))}` : ""}`}</p>
        </div>
        <div class="msg-head__actions">
          ${thread.participants.length ? ProjectUI.avatarStack(thread.participants, 4) : ""}
          ${projectLink}${supportAction}
        </div>
      </header>`;
  }

  function renderThread({ focus = false } = {}) {
    const thread = active();
    if (!thread) {
      threadEl.innerHTML = threads.length
        ? `<div class="empty-panel msg-thread-empty msg-thread-empty--none">
            <img src="../../assets/mascots-portal.png" alt="" width="1152" height="588">
            <h3>Pick a conversation</h3>
            <p>Choose a project chat or support request on the left to read and reply.</p>
          </div>`
        : `<div class="empty-panel msg-thread-empty msg-thread-empty--none">
            <img src="../../assets/mascots-portal.png" alt="" width="1152" height="588">
            <h3>We're here to help</h3>
            <p>Questions about your account, the portal or our services? Start a support request and we'll reply here.</p>
            <button type="button" class="btn btn--primary" data-new-support>Start a support request</button>
          </div>`;
      return;
    }

    const firstUnread = thread.unread ? thread.messages.filter((m) => m.from !== "client").slice(-thread.unread)[0]?.id : null;
    threadEl.innerHTML = `
      <div class="msg-thread msg-thread--${thread.kind}">
        ${threadHead(thread)}
        <div class="msg-log" role="log" aria-live="polite" aria-relevant="additions" aria-labelledby="msg-thread-title" tabindex="0" data-log>
          ${thread.messages.length ? logHtml(thread, firstUnread) : emptyThread(thread)}
        </div>
        <div class="msg-typing" data-typing hidden><span class="msg-typing__dots" aria-hidden="true"><i></i><i></i><i></i></span><span data-typing-text></span></div>
        ${composer(thread)}
      </div>`;

    // Restore this thread's draft and pending files.
    const input = threadEl.querySelector("[data-input]");
    input.value = state.drafts[thread.id] ?? "";
    grow(input);
    renderChips();
    updateSend();
    renderTyping();

    const log = threadEl.querySelector("[data-log]");
    const marker = log.querySelector(".msg-new");
    log.scrollTop = marker ? Math.max(0, marker.offsetTop - log.offsetTop - 24) : log.scrollHeight;

    if (thread.unread) {
      ClientMessages.markRead(thread.id);
      refresh();
      renderList();
    }
    if (focus) threadEl.querySelector("#msg-thread-title")?.focus({ preventScroll: true });
  }

  // Append one message to the open thread without re-rendering (keeps the live region polite).
  function appendMessage(thread, msg) {
    const log = threadEl.querySelector("[data-log]");
    if (!log) return;
    log.querySelector(".msg-thread-empty")?.remove();
    const index = thread.messages.findIndex((m) => m.id === msg.id);
    const prev = index > 0 ? thread.messages[index - 1] : null;
    const newDay = !prev || dayKey(new Date(prev.createdAt)) !== dayKey(new Date(msg.createdAt));
    const template = document.createElement("template");
    template.innerHTML = (newDay ? dayDivider(new Date(msg.createdAt)) : "") + messageRow(msg, newDay ? null : prev, thread);
    log.append(template.content);
    log.scrollTo({ top: log.scrollHeight, behavior: reduceMotion.matches ? "auto" : "smooth" });
  }

  function renderTyping() {
    const el = threadEl.querySelector("[data-typing]");
    if (!el) return;
    const name = state.typing[state.activeId];
    el.hidden = !name;
    if (name) el.querySelector("[data-typing-text]").textContent = `${name} is typing…`;
  }

  // ---------- Composer ----------
  function grow(input) {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 200)}px`;
  }

  function updateSend() {
    const btn = threadEl.querySelector("[data-send]");
    const input = threadEl.querySelector("[data-input]");
    if (!btn || !input) return;
    btn.disabled = !input.value.trim() && !(state.files[state.activeId] ?? []).length;
  }

  function renderChips() {
    const chips = threadEl.querySelector("[data-chips]");
    if (!chips) return;
    const files = state.files[state.activeId] ?? [];
    chips.hidden = !files.length;
    chips.innerHTML = files.map((f, i) => `
      <li class="msg-chip">
        <span class="msg-file__icon">${fileIcon(f)}</span>
        <span class="msg-file__name">${esc(f.name)}</span>
        <span class="msg-file__size">${esc(fileSize(f.size))}</span>
        <button type="button" class="msg-chip__remove" data-remove-file="${i}" aria-label="Remove ${esc(f.name)}">${I.close}</button>
      </li>`).join("");
  }

  function scheduleReply(threadId, sent) {
    if (typeof window.CURIOSE_MOCK_REPLY !== "function") return;
    const thread = find(threadId);
    if (!thread) return;
    const reply = window.CURIOSE_MOCK_REPLY(thread, sent);
    if (!reply?.author) return;
    setTimeout(() => {
      state.typing[threadId] = firstName(reply.author.name);
      if (state.activeId === threadId) renderTyping();
    }, 700);
    setTimeout(() => {
      delete state.typing[threadId];
      const msg = ClientMessages.receive(threadId, reply);
      refresh();
      if (!msg) return;
      if (state.activeId === threadId && document.contains(threadEl.querySelector("[data-log]"))) {
        renderTyping();
        appendMessage(find(threadId), msg);
        ClientMessages.markRead(threadId);
        refresh();
      } else {
        ProjectUI.toast(`New message from ${firstName(reply.author.name)} in ${find(threadId)?.title ?? "Messages"}`);
      }
      renderList();
    }, 2600);
  }

  function send() {
    const thread = active();
    const input = threadEl.querySelector("[data-input]");
    if (!thread || !input) return;
    const body = input.value;
    const files = state.files[thread.id] ?? [];
    if (!body.trim() && !files.length) return;
    const msg = ClientMessages.send(user, thread, { body, attachments: files });
    if (!msg) {
      ProjectUI.toast("We couldn't send that. Check your browser storage and try again.");
      return;
    }
    const reopened = thread.kind === "support" && thread.status !== "open";
    state.drafts[thread.id] = "";
    state.files[thread.id] = [];
    input.value = "";
    grow(input);
    renderChips();
    updateSend();
    refresh();
    if (reopened) {
      // Status changed: re-render the header/composer, keep focus in the composer.
      renderThread();
      threadEl.querySelector("[data-input]")?.focus();
      ProjectUI.toast("Request reopened. Our support team will take another look.");
    } else {
      appendMessage(find(thread.id), msg);
    }
    renderList();
    scheduleReply(thread.id, msg);
  }

  // ---------- Navigation ----------
  function syncUrl(thread) {
    const params = new URLSearchParams();
    if (thread) {
      if (thread.kind === "project" && thread.projectId) params.set("project", thread.projectId);
      else params.set("thread", thread.id);
    }
    const query = params.toString();
    history.replaceState(null, "", `${location.pathname}${query ? `?${query}` : ""}`);
  }

  // `user`: opened by a click/keypress (moves focus into the thread on phones); false on page load.
  function open(id, { focus = false, user: byUser = true } = {}) {
    const thread = find(id);
    if (!thread) return;
    // Keep the draft of the thread we're leaving.
    const input = threadEl.querySelector("[data-input]");
    if (input && state.activeId) state.drafts[state.activeId] = input.value;
    state.activeId = id;
    shell.dataset.pane = "thread";
    main.dataset.pane = "thread";
    syncUrl(thread);
    renderList();
    renderThread({ focus: focus || (byUser && isMobile()) });
  }

  function back() {
    const input = threadEl.querySelector("[data-input]");
    if (input && state.activeId) state.drafts[state.activeId] = input.value;
    shell.dataset.pane = "list";
    main.dataset.pane = "list";
    syncUrl(null);
    const target = listEl.querySelector(`[data-open="${CSS.escape(state.activeId ?? "")}"]`) ?? searchEl;
    target.focus();
  }

  // ---------- New support request ----------
  let dialogReturn = null;
  function openDialog() {
    dialogReturn = document.activeElement;
    newForm.reset();
    newForm.querySelectorAll(".msg-field__error").forEach((el) => { el.hidden = true; });
    newForm.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    newForm.subject.focus();
  }
  function closeDialog() {
    if (dialog.open) dialog.close();
    dialogReturn?.focus?.();
  }

  newForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const subject = newForm.subject.value.trim();
    const body = newForm.body.value.trim();
    const fields = [[newForm.subject, subject], [newForm.body, body]];
    let firstInvalid = null;
    for (const [field, value] of fields) {
      const error = newForm.querySelector(`#${field.id}-error`);
      error.hidden = Boolean(value);
      if (value) field.removeAttribute("aria-invalid");
      else {
        field.setAttribute("aria-invalid", "true");
        firstInvalid ??= field;
      }
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    const id = ClientMessages.createSupport(user, { subject, body });
    if (!id) {
      ProjectUI.toast("We couldn't create your request. Please try again.");
      return;
    }
    dialogReturn = null;
    dialog.close();
    refresh();
    state.filter = state.filter === "project" || state.filter === "unread" ? "all" : state.filter;
    state.q = "";
    searchEl.value = "";
    open(id, { focus: true });
    const thread = find(id);
    ProjectUI.toast(`${ticketLabel(thread)} sent. We'll reply here.`);
    scheduleReply(id, thread.last);
  });

  newForm.addEventListener("input", (event) => {
    const field = event.target;
    if (field.getAttribute("aria-invalid") === "true" && field.value.trim()) {
      field.removeAttribute("aria-invalid");
      newForm.querySelector(`#${field.id}-error`).hidden = true;
    }
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-dialog-close]")) closeDialog();
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeDialog();
  });

  // ---------- Events ----------
  main.addEventListener("click", (event) => {
    const openLink = event.target.closest("[data-open]");
    if (openLink) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;
      event.preventDefault();
      open(openLink.dataset.open);
      return;
    }
    if (event.target.closest("[data-new-support]")) return openDialog();
    if (event.target.closest("[data-back]")) return back();
    const filter = event.target.closest("[data-filter]");
    if (filter) {
      state.filter = filter.dataset.filter;
      renderList();
      return;
    }
    if (event.target.closest("[data-reset-list]")) {
      state.filter = "all";
      state.q = "";
      searchEl.value = "";
      renderList();
      searchEl.focus();
      return;
    }
    if (event.target.closest("[data-attach]")) {
      threadEl.querySelector("[data-file]")?.click();
      return;
    }
    const remove = event.target.closest("[data-remove-file]");
    if (remove) {
      const files = state.files[state.activeId] ?? [];
      const name = files[Number(remove.dataset.removeFile)]?.name;
      files.splice(Number(remove.dataset.removeFile), 1);
      renderChips();
      updateSend();
      threadEl.querySelector("[data-chips] .msg-chip__remove") ? threadEl.querySelector("[data-chips] .msg-chip__remove").focus() : threadEl.querySelector("[data-attach]").focus();
      if (name) ProjectUI.toast(`Removed ${name}`);
      return;
    }
    if (event.target.closest("[data-toggle-status]")) {
      const thread = active();
      if (!thread) return;
      const next = thread.status === "resolved" ? "open" : "resolved";
      if (!ClientMessages.setStatus(thread.id, next)) return ProjectUI.toast("We couldn't update that request. Please try again.");
      refresh();
      renderList();
      renderThread();
      threadEl.querySelector("[data-toggle-status]")?.focus();
      ProjectUI.toast(next === "resolved" ? "Marked as resolved. Reply anytime to reopen it." : "Request reopened.");
    }
  });

  main.addEventListener("input", (event) => {
    if (event.target.matches("[data-search]")) {
      state.q = event.target.value;
      renderList();
    } else if (event.target.matches("[data-input]")) {
      state.drafts[state.activeId] = event.target.value;
      grow(event.target);
      updateSend();
    }
  });

  main.addEventListener("keydown", (event) => {
    if (event.target.matches("[data-input]") && event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      send();
    } else if (event.target.matches("[data-search]") && event.key === "Escape" && event.target.value) {
      event.preventDefault();
      event.target.value = "";
      state.q = "";
      renderList();
    }
  });

  main.addEventListener("submit", (event) => {
    if (event.target.matches("[data-composer]")) {
      event.preventDefault();
      send();
    }
  });

  main.addEventListener("change", (event) => {
    if (!event.target.matches("[data-file]")) return;
    const files = (state.files[state.activeId] ??= []);
    const tooBig = [];
    for (const file of event.target.files) {
      if (file.size > MAX_FILE) tooBig.push(file.name);
      else files.push({ name: file.name, size: file.size, type: file.type });
    }
    event.target.value = "";
    renderChips();
    updateSend();
    threadEl.querySelector("[data-input]")?.focus();
    if (tooBig.length) ProjectUI.toast(`${tooBig.join(", ")} ${tooBig.length === 1 ? "is" : "are"} over 25 MB. Share large files in Shared Files.`);
  });

  // Moving between layouts: make sure the visible pane makes sense.
  mobileQuery.addEventListener("change", () => {
    if (!isMobile() && !state.activeId && threads.length) open(visibleThreads()[0]?.id ?? threads[0].id, { user: false });
  });

  // Keep relative times fresh.
  setInterval(renderList, 60_000);

  // ---------- Start ----------
  // support.html#new opens "Start a support request" (linked from My Team). Read it before syncUrl drops the hash.
  const wantsNew = location.hash === "#new";
  const params = new URLSearchParams(location.search);
  const wantedProject = params.get("project");
  const wantedThread = params.get("thread");
  let initial = null;
  if (wantedProject) initial = find(`project-${wantedProject}`);
  else if (wantedThread) initial = find(wantedThread);

  renderList();
  if (initial) {
    open(initial.id, { user: false });
  } else {
    if (wantedProject || wantedThread) {
      syncUrl(null);
      ProjectUI.toast("We couldn't find that conversation. Here are all your messages.");
    }
    if (!isMobile() && threads.length) open(threads[0].id, { user: false });
    else renderThread();
  }
  if (wantsNew) openDialog();
})();
