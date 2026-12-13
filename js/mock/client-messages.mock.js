// PREVIEW DATA ONLY: sample conversations for designing and testing the client Messages page.
// Kept in memory (never written to localStorage). What the client sends or reads is stored by the store as usual.
// Delete this file's <script> tag from support.html to remove it (canned replies go with it).
// Projects, people and approvals match js/mock/client-projects.mock.js.
// Dates are relative to today so the preview never goes stale.
(() => {
  const DAY = 86_400_000;
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  const at = (offset, hour = 10, minute = 0) => {
    const date = new Date(base.getTime() + offset * DAY);
    date.setHours(hour, minute);
    // Keep "today" messages in the past even early in the morning.
    return new Date(Math.min(date.getTime(), Date.now() - 5 * 60_000)).toISOString();
  };

  const TEAM = {
    mara: { name: "Mara Santos", role: "Project Lead" },
    theo: { name: "Theo Reyes", role: "UI/UX Designer" },
    iris: { name: "Iris Tan", role: "Web Developer" },
    jonah: { name: "Jonah Cruz", role: "Creative Technologist" },
    priya: { name: "Priya Nair", role: "Brand Designer" },
    ana: { name: "Ana Lim", role: "Client Support" },
  };
  const CLIENT = { name: "Cleo Client", email: "client@curious.com" };
  const KB = 1024;
  const MB = 1024 * 1024;

  let n = 0;
  const team = (who, when, body, extra = {}) => ({ id: `mock-msg-${++n}`, from: "team", author: who, createdAt: when, body, ...extra });
  const me = (when, body, extra = {}) => ({ id: `mock-msg-${++n}`, from: "client", author: CLIENT, createdAt: when, body, ...extra });

  window.CURIOSE_MOCK_THREADS = [
    {
      id: "project-mock-website-redesign",
      kind: "project",
      projectId: "mock-website-redesign",
      title: "Website Redesign",
      participants: [TEAM.mara, TEAM.theo, TEAM.iris, TEAM.jonah],
      lastReadAt: at(-2, 11),
      messages: [
        team(TEAM.mara, at(-6, 15, 10), "Hi Cleo! Quick note to say the inner page templates are approved and logged. Thanks for turning that around so fast."),
        me(at(-6, 15, 42), "Great, thanks Mara. Excited to see the build come together."),
        team(TEAM.theo, at(-3, 14, 5), "I've added the latest homepage design (v4) to the project files. The main change: the hero image is now full width on phones, and the menu is simpler.", {
          attachments: [{ name: "Homepage design v4.pdf", size: 2.4 * MB, type: "application/pdf" }],
        }),
        team(TEAM.theo, at(-2, 10, 26), "The hero section (v3) is ready for you in Approval Station. Take your time, and tell us there if anything should change.", {
          review: { approvalId: "mock-appr-1", title: "Hero section", version: "3" },
        }),
        team(TEAM.mara, at(-1, 16, 22), "Weekly update: the homepage build is about 70% done and the About page is underway. We're on track.\n\nOne thing we need from you: the final copy for the Services page by Friday. A Google Doc or Word file is perfect, just drop it in here."),
        team(TEAM.iris, at(0, 9, 12), "Morning! I've set up a private preview link so you can click around the homepage as it comes together. I'll send the password in a separate message."),
      ],
    },
    {
      id: "project-mock-landing-page",
      kind: "project",
      projectId: "mock-landing-page",
      title: "Spring Campaign Landing Page",
      participants: [TEAM.jonah, TEAM.theo, TEAM.iris],
      lastReadAt: at(-2, 8),
      messages: [
        team(TEAM.jonah, at(-5, 11), "Good news: the sign-up form is connected to your mailing list. Test sign-ups are landing in your \"Spring launch\" audience."),
        me(at(-5, 11, 34), "Perfect. Could the button say \"Get early access\" instead of \"Subscribe\"?"),
        team(TEAM.iris, at(-4, 9, 50), "Done! It's updated on the preview page."),
        team(TEAM.jonah, at(-2, 9, 2), "The full page (v2) is ready for your review.", {
          review: { approvalId: "mock-appr-4", title: "Full page", version: "2" },
        }),
        team(TEAM.jonah, at(-1, 17, 1), "And the sign-up form (v1) is in Approval Station too.", {
          review: { approvalId: "mock-appr-5", title: "Sign-up form", version: "1" },
        }),
        team(TEAM.jonah, at(0, 9, 6), "A friendly nudge: launch is in six days. To keep that date we need your decision on both items by Wednesday. If it helps, I'm happy to walk you through them on a quick call."),
      ],
    },
    {
      id: "project-mock-mobile-app",
      kind: "project",
      projectId: "mock-mobile-app",
      title: "Customer Mobile App",
      participants: [TEAM.mara, TEAM.jonah],
      lastReadAt: at(-4, 12),
      messages: [
        team(TEAM.mara, at(-9, 10, 15), "Welcome to discovery! Over the next two weeks we'll talk to some of your customers and work out what the first version of the app should do. Jonah and I will be your main contacts."),
        team(TEAM.jonah, at(-4, 11, 30), "Thanks for joining the customer interviews. I've attached a short summary of what we heard.", {
          attachments: [{ name: "Customer interview notes.pdf", size: 380 * KB, type: "application/pdf" }],
        }),
        team(TEAM.mara, at(-2, 13, 4), "Before the priorities workshop, could you jot down your top three must-have features for the first release? Rough notes are fine."),
      ],
    },
    {
      id: "project-mock-online-store",
      kind: "project",
      projectId: "mock-online-store",
      title: "Online Store",
      participants: [TEAM.iris, TEAM.theo],
      lastReadAt: at(-11, 9),
      messages: [
        me(at(-13, 16, 40), "Our photographer had to reschedule. Can we pause the store until the new photos are ready?"),
        team(TEAM.iris, at(-12, 10, 55), "Of course. We've put the project on hold, and nothing is lost. When the photos are in, share them here or in Shared Files and we'll agree a new launch date together."),
        team(TEAM.iris, at(-12, 11, 2), "Here are the photo specs to pass on to your photographer. Square images on a plain white background work best.", {
          attachments: [{ name: "Product photo specs.pdf", size: 220 * KB, type: "application/pdf" }],
        }),
        me(at(-12, 11, 30), "Thanks, I'll send these over today."),
      ],
    },
    {
      id: "project-mock-brand-identity",
      kind: "project",
      projectId: "mock-brand-identity",
      title: "Brand Identity",
      participants: [TEAM.priya, TEAM.theo],
      lastReadAt: at(-57, 18),
      messages: [
        team(TEAM.priya, at(-58, 15), "Everything is delivered! You'll find the logo pack and the brand guidelines in Final deliverables, and here as well.", {
          attachments: [
            { name: "Logo pack.zip", size: 14.2 * MB, type: "application/zip" },
            { name: "Brand guidelines.pdf", size: 8.6 * MB, type: "application/pdf" },
          ],
        }),
        me(at(-57, 9, 20), "These look fantastic. Thank you both!"),
        team(TEAM.theo, at(-57, 10, 5), "Our pleasure, Cleo. Message us here anytime you need new assets."),
      ],
    },
    {
      id: "support-mock-1057",
      kind: "support",
      subject: "Keep getting signed out on my phone",
      ticket: "1057",
      status: "waiting",
      participants: [TEAM.ana],
      lastReadAt: at(-1, 12),
      messages: [
        me(at(-1, 11, 20), "Hi! Every time I open the portal on my phone I have to sign in again. Is there a way to stay signed in?"),
        team(TEAM.ana, at(-1, 15, 40), "Sorry about that, Cleo! To find the cause, could you tell me which phone and browser you're using? And does it happen on Wi-Fi, mobile data, or both?"),
      ],
    },
    {
      id: "support-mock-1042",
      kind: "support",
      subject: "Question about invoice INV-2026-014",
      ticket: "1042",
      status: "resolved",
      participants: [TEAM.ana],
      lastReadAt: at(-18, 12),
      messages: [
        me(at(-20, 10, 5), "Hello, my latest invoice lists \"Hosting setup\" twice. Is that right?", {
          attachments: [{ name: "INV-2026-014.pdf", size: 96 * KB, type: "application/pdf" }],
        }),
        team(TEAM.ana, at(-20, 13, 30), "Thanks for flagging this. You're right, it was added twice by mistake. I've asked our billing team to correct it."),
        team(TEAM.ana, at(-18, 9, 45), "All fixed: a corrected invoice is now in Billing, and the duplicate line has been removed. I'll mark this request as resolved, but just reply if anything still looks off."),
        me(at(-18, 10, 2), "Got it, thank you Ana!"),
      ],
    },
  ];

  // Canned replies so sending a message feels real in the preview.
  const firstName = (person) => person.name.split(" ")[0];
  window.CURIOSE_MOCK_REPLY = (thread, message) => {
    const text = message.body.toLowerCase();
    if (thread.kind === "support") {
      const agent = thread.participants[0] ?? TEAM.ana;
      return {
        author: agent,
        body: message.attachments.length
          ? "Thanks, that's really helpful. I'm looking into it now and will update this request as soon as I know more."
          : `Thanks for the details, ${firstName(CLIENT)}. I'm looking into this now and will update this request shortly.`,
      };
    }
    const lead = thread.participants[0] ?? TEAM.mara;
    if (/\b(approve|approved|looks good|sign off|lgtm)\b/.test(text)) {
      return {
        author: lead,
        body: "Great to hear! So it's recorded properly, could you also give your decision in Approval Station? Messages here don't count as approval.",
      };
    }
    if (message.attachments.length) {
      return { author: lead, body: `Got the file, thank you! I'll share it with the team and come back to you if we have questions.` };
    }
    if (text.includes("?")) {
      return { author: lead, body: `Good question. Let me check with the team and get back to you today.` };
    }
    return { author: lead, body: `Thanks, ${firstName(CLIENT)}! Noted. I'll pass this on to the team.` };
  };
})();
