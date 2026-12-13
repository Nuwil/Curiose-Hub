// Planned pages: sections from the Development Plan v1.1 that are in the navigation
// but not built yet. Each renders an honest "in progress" state that lists what the
// page will do, taken from the plan. No sample records are ever shown.
// To build a page for real, replace its <main data-planned> with the feature markup.
(() => {
  const main = document.querySelector("main[data-planned]");
  if (!main || !Auth.user()) return;

  const PAGES = {
    "my-projects": {
      title: "My Projects",
      intro: "Every project you have with Curiose: active, completed and on hold.",
      phase: "P2 · Projects & files",
      mascot: "green-question",
      plan: [
        "Project cards with status, progress and due date",
        "A workspace per project: overview, milestones, deliverables and team",
        "Activity history so you can see what changed and when",
      ],
    },
    approvals: {
      title: "Approval Station",
      intro: "Review each deliverable, then approve it or request changes.",
      phase: "P3 · Approval Station",
      mascot: "pink-clipboard",
      plan: [
        "Pending review, changes requested, approved and all submissions",
        "A preview of each item with its project, page or component, and version",
        "Approve, or request changes with required page-specific feedback",
        "Full revision and decision history for every item",
      ],
    },
    files: {
      title: "Shared Files",
      intro: "Project folders for design assets, references and final deliverables.",
      phase: "P2 · Projects & files",
      mascot: "purple-laptop",
      plan: [
        "Folders organised by project, not one long upload list",
        "File type, date and version details on every file",
        "Upload and download limited to you and your project team",
      ],
    },
    documents: {
      title: "Agreements",
      intro: "Your service agreement, statements of work and approved change orders.",
      phase: "P5 · Agreements & billing",
      mascot: "mascots-portal",
      plan: [
        "The current agreement and SOW, easy to find",
        "Approved change orders and onboarding documents",
        "View, download and signature status",
      ],
    },
    support: {
      title: "Messages",
      intro: "Talk with your project team, or get help with your account.",
      phase: "P4 · Communication",
      mascot: "purple-laptop",
      plan: [
        "Project chat with the team assigned to that project",
        "A separate support conversation for account and portal help",
        "Attachments, history and notifications",
        "Approvals stay in Approval Station. A chat message is never an approval.",
      ],
    },
    team: {
      title: "My Team",
      intro: "The Curiose people working on your projects.",
      phase: "P2 · Projects & files",
      mascot: "green-question",
      plan: [
        "Name, role and photo for each assigned team member",
        "Short bio, skills and what they handle on your project",
        "How to reach them",
      ],
    },
    billing: {
      title: "Invoices",
      intro: "Invoices, payment status and payment history.",
      phase: "P5 · Agreements & billing",
      mascot: "pink-clipboard",
      plan: [
        "Invoices with amount, currency, issue date and due date",
        "Paid, unpaid, partially paid and overdue status",
        "Payment history, and paying through PayPal once it's connected",
      ],
    },
    notifications: {
      title: "Notifications",
      intro: "Approval requests, messages, meetings and invoice updates in one feed.",
      phase: "P4 · Communication",
      mascot: "mascots-portal",
      plan: [
        "Alerts for approvals, new messages and project updates",
        "Meeting confirmations and reminders",
        "Read and unread states",
      ],
    },
    tasks: {
      title: "Internal Tasks",
      intro: "Follow-ups, handoffs and QA work that clients don't see.",
      phase: "P6 · Admin operations",
      mascot: "green-question",
      plan: [
        "Owner, due date, priority and status on every task",
        "Links to the related client or project",
        "Kept separate from client-visible milestones",
      ],
    },
    reports: {
      title: "Reports",
      intro: "Workload, delivery and support trends for the team.",
      phase: "P6 · Admin operations",
      mascot: "purple-laptop",
      plan: [
        "Project status, upcoming deadlines and overdue deliverables",
        "Approval turnaround and ticket volume",
        "Invoice and payment summaries, for roles allowed to see them",
      ],
    },
    contacts: {
      title: "Contacts",
      intro: "Everyone you work with at each client, in one directory.",
      phase: "P6 · Admin operations",
      mascot: "pink-clipboard",
      plan: [
        "Primary and additional contacts for each client company",
        "Role, email, phone and preferred contact method",
        "Linked projects and notification permissions, with no duplicate records",
      ],
    },
    "leave-requests": {
      title: "Leave Requests",
      intro: "Team time off and how it affects availability.",
      phase: "P6 · Admin operations",
      mascot: "mascots-portal",
      plan: [
        "Submit a request with dates, category and an optional note",
        "Review, approve or decline, and notify the requester",
        "Leave history and coverage impact",
      ],
    },
  };

  const key = location.pathname.split("/").pop().replace(/\.html$/, "");
  const page = PAGES[key];
  if (!page) return;

  const esc = (value) =>
    String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // Intrinsic sizes of the mascot art (sized by height in CSS)
  const MASCOT_SIZE = { "pink-clipboard": [656, 852], "purple-laptop": [680, 788], "green-question": [616, 884], "mascots-portal": [1152, 588] };

  document.title = `${page.title} | Curiose`;
  main.innerHTML = `
    <header class="page-header">
      <div class="page-header__copy">
        <h1>${esc(page.title)}</h1>
        <p>${esc(page.intro)}</p>
      </div>
    </header>
    <section class="card planned" aria-labelledby="planned-title">
      <img class="planned__art" src="../../assets/${page.mascot}.png" alt="" width="${MASCOT_SIZE[page.mascot][0]}" height="${MASCOT_SIZE[page.mascot][1]}">
      <div class="planned__copy">
        <span class="badge badge--info">In development · ${esc(page.phase)}</span>
        <h2 id="planned-title">This page is being built</h2>
        <p>Here's what it will do when it's ready:</p>
        <ul class="planned__list">
          ${page.plan.map((item) => `<li>${esc(item)}</li>`).join("")}
        </ul>
        <a class="btn btn--secondary" href="dashboard.html">Back to Dashboard</a>
      </div>
    </section>`;
})();
