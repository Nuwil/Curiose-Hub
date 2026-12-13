// Client Team store: the Curiose people assigned to this client's projects (Development Plan §4.1 "My Team").
//
// Built from ClientProjects.list(user): every member of every project the client can see, merged once per
// person, with what they do on each project. Profile details come from people records:
//   { name, role, pronouns?, photo?, bio, skills[], timezone (IANA), hours: [startHour, endHour],
//     email?, contact: ["chat" | "meeting" | "email" | "support"], support?: true,
//     away?: { from: "YYYY-MM-DD", until: "YYYY-MM-DD", note } }
// Preview data: js/mock/client-projects.mock.js sets window.CURIOSE_MOCK_PEOPLE. The backend will supply
// the same shape. Only people assigned to the client's projects are listed (plus support staff),
// so a client never sees the rest of the company directory.
const ClientTeam = (() => {
  const asArray = (value) => (Array.isArray(value) ? value : []);
  const norm = (value) => String(value ?? "").trim().toLowerCase();
  const slug = (name) => norm(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const isDone = (task) => ["done", "complete", "completed"].includes(norm(task?.status));
  const isActive = (task) => /progress|active/i.test(String(task?.status ?? ""));

  const profiles = () => new Map(asArray(window.CURIOSE_MOCK_PEOPLE).filter((p) => p && typeof p.name === "string").map((p) => [norm(p.name), p]));

  // Working status in the person's own time zone: honest about evenings, weekends and leave.
  function availability(person, now = new Date()) {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const from = ClientProjects.parseDay(person.away?.from);
    const until = ClientProjects.parseDay(person.away?.until);
    if (from && until && today >= from && today <= until) {
      const back = new Date(until.getTime() + 86_400_000);
      return { state: "away", label: `Away · back ${ProjectUI.shortDate(back)}`, note: person.away.note ?? "" };
    }
    if (!person.timezone || !Array.isArray(person.hours)) return null;
    try {
      const parts = Object.fromEntries(
        new Intl.DateTimeFormat("en-US", { timeZone: person.timezone, hour: "numeric", hourCycle: "h23", weekday: "short" })
          .formatToParts(now)
          .map((part) => [part.type, part.value]),
      );
      const hour = Number(parts.hour);
      const weekend = ["Sat", "Sun"].includes(parts.weekday);
      const [start, end] = person.hours;
      const clock = (h) => new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(2000, 0, 1, h));
      const local = new Intl.DateTimeFormat(undefined, { timeZone: person.timezone, hour: "numeric", minute: "2-digit" }).format(now);
      const city = person.timezone.split("/").pop().replace(/_/g, " ");
      const online = !weekend && hour >= start && hour < end;
      return {
        state: online ? "online" : "offline",
        label: online ? "Available now" : weekend ? "Off for the weekend" : hour < start ? `Starts at ${clock(start)}` : "Finished for the day",
        local: `${local} in ${city}`,
        hours: `${clock(start)} – ${clock(end)}, Mon–Fri`,
      };
    } catch {
      return null;
    }
  }

  function people(user) {
    const projects = ClientProjects.list(user);
    const byName = profiles();
    const map = new Map();

    for (const project of projects) {
      for (const member of project.team) {
        const key = norm(member.name);
        if (!map.has(key)) map.set(key, { name: member.name.trim(), role: member.role, projects: [] });
        map.get(key).projects.push({
          project,
          role: member.role,
          responsibility: member.responsibility ?? null,
          lead: norm(project.lead?.name) === key,
        });
      }
    }

    return [...map.entries()]
      .map(([key, person]) => {
        const profile = byName.get(key) ?? {};
        const tasks = person.projects.flatMap(({ project }) =>
          project.milestones.flatMap((m) =>
            m.tasks
              .filter((task) => norm(task.assignee) === key && !isDone(task))
              .map((task) => ({ ...task, project, milestone: m.name, end: ClientProjects.parseDay(task.endDate) })),
          ),
        );
        const sortByEnd = (a, b) => (a.end ?? Infinity) - (b.end ?? Infinity);
        const files = person.projects
          .flatMap(({ project }) => project.files.filter((f) => norm(f.uploadedBy) === key))
          .sort((a, b) => (b.updated ?? 0) - (a.updated ?? 0));
        const activeProjects = person.projects.filter(({ project }) => project.status !== "completed");
        const merged = { ...profile, ...person, role: profile.role ?? person.role };
        return {
          ...merged,
          id: slug(person.name),
          skills: asArray(profile.skills),
          contact: asArray(profile.contact).length ? profile.contact : ["chat"],
          availability: availability(merged),
          isLead: activeProjects.some((p) => p.lead),
          activeProjects,
          working: tasks.filter(isActive).sort(sortByEnd),
          upcoming: tasks.filter((t) => !isActive(t)).sort(sortByEnd),
          files,
        };
      })
      .sort((a, b) => b.isLead - a.isLead || b.activeProjects.length - a.activeProjects.length || a.name.localeCompare(b.name));
  }

  // Support staff are shown to every client, separately from project teams.
  function support() {
    return [...profiles().values()]
      .filter((p) => p.support)
      .map((p) => ({ ...p, id: slug(p.name), skills: asArray(p.skills), projects: [], availability: availability(p) }));
  }

  return { people, support, slug, availability, url: (name, projectId) => `team.html?person=${slug(name)}${projectId ? `&project=${encodeURIComponent(projectId)}` : ""}` };
})();

window.ClientTeam = ClientTeam;
