// Client Messages store: the one place the client Messages page (and later the dashboard) reads chat data from.
//
// Two kinds of conversation (Development Plan §4.1 / §4.6):
//   project  one thread per project, with that project's assigned team. Every project the client can see
//            (ClientProjects.list) has a thread, even before the first message. Thread id: `project-<projectId>`.
//   support  General Support requests (account, portal, service). Ticket-like, with a status.
//
// Storage (localStorage):
//   curiose.messages.threads     [{ id, kind: "support", subject, ticket, status, createdAt, owner }]
//                                support threads the client started (the backend will own these later)
//   curiose.messages.<threadId>  [Message]   messages added on this device, for any thread
//   curiose.messages.read        { [threadId]: ISO time the client last read it }
//   curiose.messages.status      { [threadId]: "open" | "waiting" | "resolved" }   status changes
//
// Message: { id, threadId, from: "client" | "team", author: { name, role?, email? }, body, createdAt (ISO),
//            attachments?: [{ name, size (bytes), type }],          (metadata only: files are never uploaded here)
//            review?: { approvalId?, title, version? } }            (a deliverable waiting in Approval Station)
//
// A chat message is never an approval. `review` only points the client at Approval Station (§4.4 / §4.6).
//
// Preview data: if js/mock/client-messages.mock.js is loaded it sets window.CURIOSE_MOCK_THREADS
// ([{ id, kind, projectId?, title?, subject?, ticket?, status?, participants?, lastReadAt?, messages: [] }])
// and optionally window.CURIOSE_MOCK_REPLY(thread, message) for canned team replies. Mock threads and their
// messages stay in memory; only what the client does (sending, reading) is written to storage.
// Remove that one <script> tag to turn the preview off.
const ClientMessages = (() => {
  const THREADS_KEY = "curiose.messages.threads";
  const READ_KEY = "curiose.messages.read";
  const STATUS_KEY = "curiose.messages.status";
  const msgKey = (threadId) => `curiose.messages.${threadId}`;

  const STATUS = {
    open: { label: "Open", tone: "info" },
    waiting: { label: "Waiting on you", tone: "warning" },
    resolved: { label: "Resolved", tone: "success" },
  };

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
  const time = (value) => {
    const t = new Date(String(value ?? "")).getTime();
    return Number.isNaN(t) ? 0 : t;
  };
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  const mockThreads = () => asArray(window.CURIOSE_MOCK_THREADS).filter((t) => t && typeof t.id === "string");
  const projects = (user) => (window.ClientProjects ? window.ClientProjects.list(user) : []);

  const validMessage = (m) => m && typeof m.id === "string" && (typeof m.body === "string" || asArray(m.attachments).length) && time(m.createdAt);
  const cleanAttachments = (list) =>
    asArray(list)
      .filter((a) => a && typeof a.name === "string")
      .map((a) => ({ name: a.name, size: Number(a.size) || 0, type: String(a.type ?? "") }));

  function messagesFor(threadId, mock) {
    const stored = asArray(readJSON(msgKey(threadId), []));
    const seen = new Set();
    return [...asArray(mock?.messages).map((m) => ({ ...m, mock: true })), ...stored]
      .filter(validMessage)
      .filter((m) => (seen.has(m.id) ? false : seen.add(m.id)))
      .map((m) => ({ ...m, threadId, body: String(m.body ?? ""), attachments: cleanAttachments(m.attachments) }))
      .sort((a, b) => time(a.createdAt) - time(b.createdAt));
  }

  function build(base, { user, project, mock, reads, statuses }) {
    const messages = messagesFor(base.id, mock);
    const last = messages[messages.length - 1] ?? null;
    const readAt = time(reads[base.id] ?? mock?.lastReadAt ?? base.lastReadAt);
    const unread = messages.filter((m) => m.from !== "client" && time(m.createdAt) > readAt).length;
    const participants = project
      ? project.team
      : asArray(base.participants ?? mock?.participants).filter((p) => p && typeof p.name === "string");
    const status = base.kind === "support" ? (STATUS[statuses[base.id]] ? statuses[base.id] : STATUS[base.status] ? base.status : "open") : null;
    return {
      id: base.id,
      kind: base.kind,
      projectId: base.projectId ?? null,
      project: project ?? null,
      title: base.kind === "support" ? base.subject || "Support request" : project?.name ?? base.title ?? "Project chat",
      subject: base.subject ?? null,
      ticket: base.ticket ?? null,
      status,
      statusInfo: status ? STATUS[status] : null,
      participants,
      messages,
      last,
      unread,
      activity: last ? time(last.createdAt) : time(base.createdAt) || (project?.updated?.getTime?.() ?? 0),
      mock: Boolean(mock) && !base.owner,
      user,
    };
  }

  function threads(user) {
    if (!user) return [];
    const reads = readJSON(READ_KEY, {});
    const statuses = readJSON(STATUS_KEY, {});
    const mocks = new Map(mockThreads().map((t) => [t.id, t]));
    const out = [];

    // Project chats: one per project the client can see.
    const projectList = projects(user);
    for (const project of projectList) {
      const id = `project-${project.id}`;
      const mock = mocks.get(id);
      out.push(build({ id, kind: "project", projectId: project.id }, { user, project, mock, reads, statuses }));
      mocks.delete(id);
    }
    // Mock project chats whose project isn't loaded still render with their own title/team.
    for (const mock of mocks.values()) {
      if (mock.kind === "project") out.push(build({ ...mock, kind: "project" }, { user, project: null, mock, reads, statuses }));
    }
    // Support: preview requests + requests this client started.
    for (const mock of mocks.values()) {
      if (mock.kind === "support") out.push(build({ ...mock, kind: "support" }, { user, project: null, mock, reads, statuses }));
    }
    const mine = asArray(readJSON(THREADS_KEY, []))
      .filter((t) => t && typeof t.id === "string" && t.kind === "support" && norm(t.owner) === norm(user.email));
    for (const t of mine) {
      if (!out.some((o) => o.id === t.id)) out.push(build(t, { user, project: null, mock: null, reads, statuses }));
    }
    return out.sort((a, b) => b.activity - a.activity);
  }

  function setStatus(threadId, status) {
    if (!STATUS[status]) return false;
    const statuses = readJSON(STATUS_KEY, {});
    statuses[threadId] = status;
    return writeJSON(STATUS_KEY, statuses);
  }

  function append(threadId, message) {
    const key = msgKey(threadId);
    return writeJSON(key, [...asArray(readJSON(key, [])), message]) ? message : null;
  }

  return {
    STATUS,

    threads,

    get(user, threadId) {
      return threads(user).find((t) => t.id === threadId) ?? null;
    },

    forProject(user, projectId) {
      return this.get(user, `project-${projectId}`);
    },

    /** Unread messages from the team across every conversation (for the dashboard / sidebar). */
    unreadCount(user) {
      return threads(user).reduce((sum, t) => sum + t.unread, 0);
    },

    unreadThreads(user) {
      return threads(user).filter((t) => t.unread > 0).length;
    },

    usesPreviewData() {
      return mockThreads().length > 0;
    },

    markRead(threadId) {
      queueMicrotask(() => document.dispatchEvent(new Event("curiose:badges")));
      const reads = readJSON(READ_KEY, {});
      reads[threadId] = new Date().toISOString();
      return writeJSON(READ_KEY, reads);
    },

    setStatus,

    /** The client sends a message. Returns the stored message, or null if it couldn't be saved. */
    send(user, thread, { body = "", attachments = [] } = {}) {
      const text = String(body).trim();
      const files = cleanAttachments(attachments);
      if (!user || !thread || (!text && !files.length)) return null;
      const message = {
        id: uid("msg"),
        threadId: thread.id,
        from: "client",
        author: { name: user.name, email: user.email },
        body: text,
        attachments: files,
        createdAt: new Date().toISOString(),
      };
      if (!append(thread.id, message)) return null;
      this.markRead(thread.id);
      // Replying to a support request puts it back with the support team.
      if (thread.kind === "support" && thread.status !== "open") setStatus(thread.id, "open");
      return message;
    },

    /** A team / support reply arriving (the backend will push these; the preview uses CURIOSE_MOCK_REPLY). */
    receive(threadId, { author, body = "", attachments = [], review = null }) {
      queueMicrotask(() => document.dispatchEvent(new Event("curiose:badges")));
      return append(threadId, {
        id: uid("msg"),
        threadId,
        from: "team",
        author,
        body: String(body),
        attachments: cleanAttachments(attachments),
        ...(review ? { review } : {}),
        createdAt: new Date().toISOString(),
      });
    },

    /** Start a General Support request. Returns the new thread id, or null. */
    createSupport(user, { subject, body, attachments = [] }) {
      const title = String(subject ?? "").trim();
      if (!user || !title || !String(body ?? "").trim()) return null;
      const all = threads(user).filter((t) => t.kind === "support");
      const ticket = String(Math.max(1000, ...all.map((t) => Number(t.ticket) || 0)) + 1);
      const thread = { id: uid("support"), kind: "support", subject: title.slice(0, 120), ticket, status: "open", createdAt: new Date().toISOString(), owner: user.email };
      if (!writeJSON(THREADS_KEY, [...asArray(readJSON(THREADS_KEY, [])), thread])) return null;
      const sent = this.send(user, { ...thread, status: "open" }, { body, attachments });
      return sent ? thread.id : null;
    },

    /** Current Approval Station status for a review card, if the approval is known. */
    approval(approvalId) {
      if (!approvalId) return null;
      const all = [...asArray(readJSON("curiose.approvals", [])), ...asArray(window.CURIOSE_MOCK_APPROVALS)];
      const item = all.find((a) => a && a.id === approvalId);
      const info = item && window.ClientProjects?.APPROVAL?.[item.status];
      return info ? { ...item, statusInfo: info } : null;
    },
  };
})();

window.ClientMessages = ClientMessages;
