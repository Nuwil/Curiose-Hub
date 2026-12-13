// PREVIEW DATA ONLY: sample projects for designing and testing the client Projects pages.
// Kept in memory (never written to localStorage) and flagged `mock: true` by the store.
// Delete this file's <script> tag from my-projects.html and my-project.html to remove it.
// Dates are relative to today so the preview never goes stale.
(() => {
  const DAY = 86_400_000;
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  const d = (offset) => {
    const date = new Date(base.getTime() + offset * DAY);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };
  const at = (offset, hour = 10, minute = 0) => {
    const date = new Date(base.getTime() + offset * DAY);
    date.setHours(hour, minute);
    return date.toISOString();
  };
  const task = (name, status, start, end, assignee) => ({ name, status, startDate: d(start), endDate: d(end), assignee });

  const TEAM = {
    mara: { name: "Mara Santos", role: "Project Lead" },
    theo: { name: "Theo Reyes", role: "UI/UX Designer" },
    iris: { name: "Iris Tan", role: "Web Developer" },
    jonah: { name: "Jonah Cruz", role: "Creative Technologist" },
    priya: { name: "Priya Nair", role: "Brand Designer" },
  };

  window.CURIOSE_MOCK_PROJECTS = [
    {
      id: "mock-website-redesign",
      name: "Website Redesign",
      client: "Cleo Client",
      status: "in-progress",
      health: "on-track",
      summary: "A faster, friendlier marketing site with a new content system.",
      description:
        "We're rebuilding the company website around three goals: make it easier for visitors to understand what you offer, make pages load in under two seconds, and let your team update content without a developer.\n\nThe new site keeps your existing domain and URLs, so search rankings carry over.",
      stages: ["Discovery", "Planning", "Design & Development", "Client Review", "Revisions", "Final Approval", "Deployment"],
      stage: "Design & Development",
      startDate: d(-48),
      endDate: d(26),
      updatedAt: at(-1, 16, 20),
      lead: { ...TEAM.mara, responsibility: "Your main contact: scope, timeline and weekly updates" },
      team: [{ ...TEAM.theo, responsibility: "Visual design and page templates" }, { ...TEAM.iris, responsibility: "Front-end build and CMS setup" }, { ...TEAM.jonah, responsibility: "Animations, QA and accessibility" }],
      plan: {
        sections: [
          { id: "m1", name: "Discovery & sitemap", tasks: [
            task("Stakeholder interviews", "Done", -48, -44, "Mara Santos"),
            task("Content audit", "Done", -44, -40, "Theo Reyes"),
            task("Sitemap sign-off", "Done", -40, -37, "Mara Santos"),
          ] },
          { id: "m2", name: "Visual design", tasks: [
            task("Moodboard", "Done", -36, -32, "Theo Reyes"),
            task("Homepage design", "Done", -32, -24, "Theo Reyes"),
            task("Inner page templates", "Done", -24, -14, "Theo Reyes"),
          ] },
          { id: "m3", name: "Build", tasks: [
            task("Component library", "Done", -16, -8, "Iris Tan"),
            task("Homepage build", "In Progress", -8, 3, "Iris Tan"),
            task("About & Services pages", "In Progress", -4, 8, "Jonah Cruz"),
            task("CMS setup", "Upcoming", 4, 12, "Iris Tan"),
          ] },
          { id: "m4", name: "Review & launch", tasks: [
            task("Client review round", "Upcoming", 12, 17, "Mara Santos"),
            task("QA & accessibility pass", "Upcoming", 15, 21, "Jonah Cruz"),
            task("Go live", "Upcoming", 24, 26, "Iris Tan"),
          ] },
        ],
      },
      files: [
        { name: "Service Agreement.pdf", folder: "Agreements", type: "pdf", size: "412 KB", updatedAt: at(-50), version: "1", uploadedBy: "Mara Santos", note: "Signed by both parties" },
        { name: "Statement of Work.pdf", folder: "Agreements", type: "pdf", size: "286 KB", updatedAt: at(-49), version: "2", uploadedBy: "Mara Santos",
          versions: [
            { version: "2", updatedAt: at(-49), by: "Mara Santos", note: "Added CMS training session" },
            { version: "1", updatedAt: at(-52), by: "Mara Santos", note: "First draft for review" },
          ] },
        { name: "Homepage design.fig", folder: "Design assets", type: "design", size: "18.4 MB", updatedAt: at(-3, 14), version: "4", uploadedBy: "Theo Reyes",
          versions: [
            { version: "4", updatedAt: at(-3, 14), by: "Theo Reyes", note: "Hero section reworked from your feedback" },
            { version: "3", updatedAt: at(-12), by: "Theo Reyes", note: "Mobile layouts added" },
            { version: "2", updatedAt: at(-22), by: "Theo Reyes", note: "New navigation" },
            { version: "1", updatedAt: at(-30), by: "Theo Reyes", note: "First concept" },
          ] },
        { name: "Brand colours & type.pdf", folder: "Design assets", type: "pdf", size: "1.2 MB", updatedAt: at(-30), version: "1", uploadedBy: "Theo Reyes" },
        { name: "Component library export.zip", folder: "Development files", type: "archive", size: "6.3 MB", updatedAt: at(-8), version: "1", uploadedBy: "Iris Tan" },
        { name: "Services page copy.docx", folder: "Project documents", type: "doc", size: "48 KB", updatedAt: at(-5, 9), version: "1", uploadedBy: "Cleo Client" },
        { name: "Content audit.xlsx", folder: "References", type: "sheet", size: "96 KB", updatedAt: at(-41), version: "1", uploadedBy: "Theo Reyes" },
        { name: "Competitor screenshots.zip", folder: "References", type: "archive", size: "24.1 MB", updatedAt: at(-45), version: "1", uploadedBy: "Cleo Client" },
      ],
      updates: [
        { id: "u3", health: "on-track", author: "Mara Santos", createdAt: at(-1, 16, 20),
          body: "The homepage build is about 70% done and the About page is underway. We're still on track for the review round in two weeks. One thing we need from you: final copy for the Services page by Friday." },
        { id: "u2", health: "on-track", author: "Mara Santos", createdAt: at(-15, 11),
          body: "Inner page templates are approved. Development has started on the component library." },
        { id: "u1", health: "on-track", author: "Mara Santos", createdAt: at(-37, 9, 30),
          body: "Discovery is complete and the sitemap is signed off. Visual design starts Monday." },
      ],
      activity: [
        { at: at(-3, 14), kind: "file", actor: "Theo Reyes", text: "uploaded Homepage design v4" },
        { at: at(-2, 10, 24), kind: "submission", actor: "Theo Reyes", text: "submitted Hero section v3 for your review" },
        { at: at(-6, 15), kind: "approval", actor: "You", text: "approved Inner page templates" },
        { at: at(-8), kind: "milestone", actor: "Iris Tan", text: "started the Build milestone" },
      ],
    },
    {
      id: "mock-landing-page",
      name: "Spring Campaign Landing Page",
      client: "Cleo Client",
      status: "in-progress",
      health: "at-risk",
      summary: "A single campaign page with sign-up form and analytics.",
      description:
        "A focused landing page for the spring product launch, with an email sign-up form connected to your mailing list and conversion tracking.",
      stages: ["Planning", "Design & Development", "Client Review", "Revisions", "Deployment"],
      stage: "Client Review",
      startDate: d(-21),
      endDate: d(6),
      updatedAt: at(0, 9, 5),
      lead: { ...TEAM.jonah, responsibility: "Your main contact: launch plan, analytics and reviews" },
      team: [{ ...TEAM.theo, responsibility: "Page and form design" }, { ...TEAM.iris, responsibility: "Build and mailing-list integration" }],
      plan: {
        sections: [
          { id: "m1", name: "Design", tasks: [
            task("Wireframe", "Done", -21, -18, "Theo Reyes"),
            task("Visual design", "Done", -18, -12, "Theo Reyes"),
          ] },
          { id: "m2", name: "Build", tasks: [
            task("Page build", "Done", -12, -5, "Iris Tan"),
            task("Mailing list form", "Done", -6, -3, "Iris Tan"),
          ] },
          { id: "m3", name: "Review & launch", tasks: [
            task("Client review", "In Progress", -2, 2, "Jonah Cruz"),
            task("Revisions", "Upcoming", 2, 4, "Iris Tan"),
            task("Launch", "Upcoming", 5, 6, "Iris Tan"),
          ] },
        ],
      },
      files: [
        { name: "Campaign brief.pdf", folder: "Project documents", type: "pdf", size: "640 KB", updatedAt: at(-22), version: "1", uploadedBy: "Cleo Client" },
        { name: "Spring product photos.zip", folder: "References", type: "archive", size: "22.7 MB", updatedAt: at(-20), version: "1", uploadedBy: "Cleo Client" },
        { name: "Landing page design.fig", folder: "Design assets", type: "design", size: "9.8 MB", updatedAt: at(-12), version: "2", uploadedBy: "Theo Reyes",
          versions: [
            { version: "2", updatedAt: at(-12), by: "Theo Reyes", note: "Sign-up form moved above the fold" },
            { version: "1", updatedAt: at(-16), by: "Theo Reyes", note: "First design" },
          ] },
        { name: "Landing page preview.png", folder: "Design assets", type: "image", size: "2.1 MB", updatedAt: at(-2, 9), version: "2", uploadedBy: "Jonah Cruz" },
      ],
      updates: [
        { id: "u1", health: "at-risk", author: "Jonah Cruz", createdAt: at(0, 9, 5),
          body: "The page is ready for your review. Launch is in six days, so we need your decision on both items by Wednesday to keep that date. If it slips, we'll suggest a new launch date." },
      ],
      activity: [
        { at: at(-1, 17), kind: "submission", actor: "Jonah Cruz", text: "submitted Sign-up form v1 for your review" },
        { at: at(-2, 9), kind: "submission", actor: "Jonah Cruz", text: "submitted Full page v2 for your review" },
      ],
    },
    {
      id: "mock-brand-identity",
      name: "Brand Identity",
      client: "Cleo Client",
      status: "completed",
      health: "on-track",
      summary: "Logo, colour palette, typography and brand guidelines.",
      description: "A complete visual identity: primary and secondary logos, colour palette, type system and a 24-page brand guideline document.",
      stages: ["Discovery", "Design & Development", "Client Review", "Final Approval"],
      stage: "Final Approval",
      startDate: d(-120),
      endDate: d(-58),
      updatedAt: at(-58, 15),
      lead: { ...TEAM.priya, responsibility: "Logo, identity system and brand guidelines" },
      team: [{ ...TEAM.theo, responsibility: "Colour and typography exploration" }],
      plan: {
        sections: [
          { id: "m1", name: "Concepts", tasks: [task("Three logo concepts", "Done", -120, -100, "Priya Nair")] },
          { id: "m2", name: "Refinement", tasks: [task("Chosen concept refinement", "Done", -100, -80, "Priya Nair"), task("Colour & type", "Done", -90, -75, "Theo Reyes")] },
          { id: "m3", name: "Guidelines", tasks: [task("Brand guidelines", "Done", -75, -60, "Priya Nair")] },
        ],
      },
      files: [
        { name: "Brand guidelines.pdf", folder: "Final deliverables", type: "pdf", size: "8.6 MB", updatedAt: at(-58), version: "2", uploadedBy: "Priya Nair",
          versions: [
            { version: "2", updatedAt: at(-58), by: "Priya Nair", note: "Final, approved version" },
            { version: "1", updatedAt: at(-63), by: "Priya Nair", note: "For review" },
          ] },
        { name: "Logo pack.zip", folder: "Final deliverables", type: "archive", size: "14.2 MB", updatedAt: at(-58), version: "1", uploadedBy: "Priya Nair", note: "SVG, PNG and PDF in all colourways" },
        { name: "Service Agreement.pdf", folder: "Agreements", type: "pdf", size: "398 KB", updatedAt: at(-121), version: "1", uploadedBy: "Priya Nair" },
      ],
      updates: [
        { id: "u1", health: "on-track", author: "Priya Nair", createdAt: at(-58, 15),
          body: "Everything is delivered. You'll find the logo pack and guidelines under Final deliverables. Thank you for a great project!" },
      ],
      activity: [{ at: at(-58, 15), kind: "milestone", actor: "Priya Nair", text: "marked the project complete" }],
    },
    {
      id: "mock-mobile-app",
      name: "Customer Mobile App",
      client: "Cleo Client",
      status: "planning",
      health: "on-track",
      summary: "Discovery for an iOS and Android app for repeat customers.",
      description: "We're in discovery: mapping what your customers need from an app, which features make the first release, and a realistic timeline and budget.",
      stages: ["Discovery", "Proposal", "Agreement", "Planning", "Design & Development", "Internal QA", "Client Review", "Deployment"],
      stage: "Proposal",
      startDate: d(-9),
      endDate: d(110),
      updatedAt: at(-2, 13),
      lead: { ...TEAM.mara, responsibility: "Your main contact: discovery workshops and proposal" },
      team: [{ ...TEAM.jonah, responsibility: "Technical feasibility and prototypes" }],
      plan: {
        sections: [
          { id: "m1", name: "Discovery", tasks: [
            task("Customer interviews", "Done", -9, -4, "Mara Santos"),
            task("Feature priorities workshop", "In Progress", -3, 2, "Jonah Cruz"),
          ] },
          { id: "m2", name: "Proposal", tasks: [task("Scope & estimate", "Upcoming", 3, 10, "Mara Santos")] },
        ],
      },
      files: [
        { name: "Customer interview notes.pdf", folder: "Project documents", type: "pdf", size: "312 KB", updatedAt: at(-4, 16), version: "1", uploadedBy: "Mara Santos" },
        { name: "Apps we like.pdf", folder: "References", type: "pdf", size: "3.4 MB", updatedAt: at(-8), version: "1", uploadedBy: "Cleo Client" },
      ],
      updates: [],
      activity: [{ at: at(-9, 10), kind: "milestone", actor: "Mara Santos", text: "started Discovery" }],
    },
    {
      id: "mock-online-store",
      name: "Online Store",
      client: "Cleo Client",
      status: "on-hold",
      health: "off-track",
      summary: "Shop integration paused while product photography is reshot.",
      description: "Store build is paused at your request until the new product photography is ready. Nothing is lost; we'll pick up where we left off.",
      stages: ["Planning", "Design & Development", "Client Review", "Deployment"],
      stage: "Design & Development",
      startDate: d(-70),
      endDate: d(-4),
      updatedAt: at(-12, 11),
      lead: { ...TEAM.iris, responsibility: "Your main contact: store setup and payments" },
      team: [{ ...TEAM.theo, responsibility: "Product page design" }],
      plan: {
        sections: [
          { id: "m1", name: "Store setup", tasks: [task("Payment provider", "Done", -70, -60, "Iris Tan"), task("Catalogue import", "Done", -60, -45, "Iris Tan")] },
          { id: "m2", name: "Product pages", tasks: [task("Product template", "In Progress", -45, -10, "Theo Reyes"), task("Product photography", "Upcoming", -20, -8, "Client")] },
        ],
      },
      files: [
        { name: "Product catalogue.csv", folder: "Project documents", type: "sheet", size: "184 KB", updatedAt: at(-61), version: "3", uploadedBy: "Cleo Client" },
        { name: "Product page template.fig", folder: "Design assets", type: "design", size: "5.2 MB", updatedAt: at(-14), version: "1", uploadedBy: "Theo Reyes" },
      ],
      updates: [
        { id: "u1", health: "off-track", author: "Iris Tan", createdAt: at(-12, 11),
          body: "Paused while new product photos are shot. The original launch date has passed; we'll agree a new one with you when the photos are in." },
      ],
      activity: [{ at: at(-12, 11), kind: "status", actor: "Iris Tan", text: "put the project on hold" }],
    },
  ];

  // Wireframe page previews for the Approval Station (inline SVG, one tint per item).
  // width/height give it a real screenshot size (1600×1000), so it fills the details column
  // the way an uploaded image would. "Sign-up form" has no preview on purpose.
  const wire = (tint) =>
    "data:image/svg+xml," +
    encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#FFF9F0"/>
      <rect width="800" height="56" fill="#17231D"/>
      <circle cx="40" cy="28" r="12" fill="${tint}"/>
      <rect x="560" y="20" width="200" height="16" rx="8" fill="#FFFFFF" opacity=".5"/>
      <rect x="60" y="110" width="380" height="36" rx="10" fill="#17231D"/>
      <rect x="60" y="164" width="320" height="14" rx="7" fill="#5A655E"/>
      <rect x="60" y="188" width="280" height="14" rx="7" fill="#5A655E"/>
      <rect x="60" y="230" width="150" height="44" rx="12" fill="#087B52"/>
      <rect x="480" y="96" width="260" height="200" rx="24" fill="${tint}"/>
      <rect x="60" y="340" width="210" height="120" rx="16" fill="#FFFFFF" stroke="#DFE5DD"/>
      <rect x="295" y="340" width="210" height="120" rx="16" fill="#FFFFFF" stroke="#DFE5DD"/>
      <rect x="530" y="340" width="210" height="120" rx="16" fill="#FFFFFF" stroke="#DFE5DD"/>
    </svg>`);

  // Approval Station contract (see js/approvals.js). The dashboard and project pages use
  // id/title/project/version/status/dates; the Approval Station also uses area, previewUrl,
  // description, submittedBy and history.
  // Team profiles for My Team (§4.1): bio, skills, contact permissions and working hours.
  // `contact`: actions the client is allowed to use for this person.
  window.CURIOSE_MOCK_PEOPLE = [
    { name: "Mara Santos", role: "Project Lead", pronouns: "she/her", timezone: "Asia/Manila", hours: [9, 18],
      bio: "Mara keeps projects calm and on schedule. She's run digital projects for twelve years and is your go-to person for scope, timelines and anything that feels unclear.",
      skills: ["Project planning", "Discovery workshops", "Content strategy", "Client communication"],
      email: "mara@curiosecreative.com", contact: ["chat", "meeting", "email"] },
    { name: "Theo Reyes", role: "UI/UX Designer", pronouns: "he/him", timezone: "Asia/Manila", hours: [10, 19],
      bio: "Theo designs the screens you review in Approval Station. He loves turning messy content into clear, friendly layouts and always designs mobile-first.",
      skills: ["UI design", "UX research", "Figma", "Design systems", "Prototyping"],
      contact: ["chat", "meeting"] },
    { name: "Iris Tan", role: "Web Developer", pronouns: "she/her", timezone: "Asia/Manila", hours: [9, 18],
      bio: "Iris builds what Theo designs. She focuses on fast, accessible websites and sets up the tools your team will use to update content.",
      skills: ["Front-end development", "CMS setup", "E-commerce", "Performance", "Accessibility"],
      contact: ["chat", "meeting"] },
    { name: "Jonah Cruz", role: "Creative Technologist", pronouns: "he/him", timezone: "Asia/Singapore", hours: [10, 19],
      bio: "Jonah sits between design and code: motion, interactive details, analytics and launch checks. He also runs quality and accessibility reviews before anything goes live.",
      skills: ["Motion design", "Analytics", "QA & testing", "Prototyping", "Accessibility audits"],
      email: "jonah@curiosecreative.com", contact: ["chat", "meeting", "email"] },
    { name: "Priya Nair", role: "Brand Designer", pronouns: "she/her", timezone: "Asia/Kolkata", hours: [10, 19],
      bio: "Priya shapes how your brand looks and feels, from logos and colour to the guidelines that keep everything consistent.",
      skills: ["Brand identity", "Logo design", "Typography", "Brand guidelines"],
      contact: ["chat"],
      away: { from: d(-1), until: d(4), note: "On leave. Mara can help with anything brand-related while Priya is away." } },
    { name: "Ana Lim", role: "Client Support", pronouns: "she/her", timezone: "Asia/Manila", hours: [8, 20], support: true,
      bio: "Ana helps with your account, the portal, invoices and anything that isn't about a specific project.",
      skills: ["Account help", "Billing questions", "Portal access"],
      contact: ["support"] },
  ];

  window.CURIOSE_MOCK_APPROVALS = [
    {
      id: "mock-appr-1", title: "Hero section", project: "Website Redesign", version: "3", status: "pending-review",
      submittedAt: at(-2, 10, 24), submittedBy: "Theo Reyes", area: "Homepage · Hero section", previewUrl: wire("#D8F36A"),
      description: "Shorter headline, the photo from your team shoot, and the button now says “Book a call”.",
      history: [
        { type: "submitted", at: at(-12, 11), version: "1", by: "Theo Reyes" },
        { type: "changes-requested", at: at(-11, 15), version: "1", note: "The headline feels too long. Can we try something shorter and friendlier?" },
        { type: "resubmitted", at: at(-7, 10), version: "2", by: "Theo Reyes" },
        { type: "changes-requested", at: at(-6, 16), version: "2", note: "Much better! Please use the photo from our team shoot and change the button text to “Book a call”.", attachment: { name: "team-photo-shoot.jpg" } },
        { type: "resubmitted", at: at(-2, 10, 24), version: "3", by: "Theo Reyes" },
      ],
    },
    {
      id: "mock-appr-2", title: "Inner page templates", project: "Website Redesign", version: "2", status: "approved",
      submittedAt: at(-9), decidedAt: at(-6, 15), submittedBy: "Theo Reyes", area: "About, Services & Contact · Templates", previewUrl: wire("#B8A5FF"),
      description: "One template shared by the About, Services and Contact pages.",
      history: [
        { type: "submitted", at: at(-15), version: "1", by: "Theo Reyes" },
        { type: "changes-requested", at: at(-13, 14), version: "1", note: "Can the Services page show prices next to each service?" },
        { type: "resubmitted", at: at(-9), version: "2", by: "Theo Reyes" },
        { type: "approved", at: at(-6, 15), version: "2" },
      ],
    },
    {
      id: "mock-appr-3", title: "Homepage layout", project: "Website Redesign", version: "1", status: "changes-requested",
      submittedAt: at(-26), decidedAt: at(-24, 12), submittedBy: "Theo Reyes", area: "Homepage · Full layout", previewUrl: wire("#8DDDF2"),
      history: [
        { type: "submitted", at: at(-26), version: "1", by: "Theo Reyes" },
        { type: "changes-requested", at: at(-24, 12), version: "1", note: "Please move the testimonials above the services list and add our client logos.", attachment: { name: "client-logos.zip" } },
      ],
    },
    {
      id: "mock-appr-4", title: "Full page", project: "Spring Campaign Landing Page", version: "2", status: "pending-review",
      submittedAt: at(-2, 9), submittedBy: "Jonah Cruz", area: "Landing page · Full page", previewUrl: wire("#FF725E"),
      description: "Countdown timer added above the offer, and the page now loads the spring photography.",
      history: [
        { type: "submitted", at: at(-8, 14), version: "1", by: "Jonah Cruz" },
        { type: "changes-requested", at: at(-6, 10), version: "1", note: "Can we add a countdown to the end of the offer?" },
        { type: "resubmitted", at: at(-2, 9), version: "2", by: "Jonah Cruz" },
      ],
    },
    {
      // No preview image: shows the "No preview attached" state.
      id: "mock-appr-5", title: "Sign-up form", project: "Spring Campaign Landing Page", version: "1", status: "pending-review",
      submittedAt: at(-1, 17), submittedBy: "Jonah Cruz", area: "Landing page · Sign-up form",
      description: "Name and email only, as agreed. Submissions go straight to your mailing list.",
    },
    {
      id: "mock-appr-6", title: "Brand guidelines", project: "Brand Identity", version: "2", status: "approved",
      submittedAt: at(-62), decidedAt: at(-59, 10), submittedBy: "Priya Nair", area: "Brand · Guidelines", previewUrl: wire("#087B52"),
      history: [
        { type: "submitted", at: at(-70), version: "1", by: "Priya Nair" },
        { type: "changes-requested", at: at(-67, 11), version: "1", note: "Please add a section on how to use the logo on photos." },
        { type: "resubmitted", at: at(-62), version: "2", by: "Priya Nair" },
        { type: "approved", at: at(-59, 10), version: "2" },
      ],
    },
    {
      // Approval Station only: the one "resubmitted" item, so that status is visible.
      id: "mock-appr-7", title: "Key user flows", project: "Customer Mobile App", version: "2", status: "resubmitted",
      submittedAt: at(-1, 11), submittedBy: "Jonah Cruz", area: "Discovery · User flows", previewUrl: wire("#8DDDF2"),
      description: "Sign-up, reorder and order tracking, now with the guest checkout path you asked for.",
      history: [
        { type: "submitted", at: at(-5, 15), version: "1", by: "Jonah Cruz" },
        { type: "changes-requested", at: at(-4, 10), version: "1", note: "Customers should be able to reorder without signing in. Can we add a guest path?" },
        { type: "resubmitted", at: at(-1, 11), version: "2", by: "Jonah Cruz" },
      ],
    },
  ];
})();
