/**
 * Support tickets.
 * Configure window.TICKETS_API_BASE_URL before this script loads; GET {base}/tickets
 * must return an array of tickets:
 *   { id, title, description, customerName, product, status, priority, assignee, date }
 * Without a backend the page shows an empty state. It never shows sample data.
 */
(() => {
  const list = document.getElementById("ticket-list");
  const empty = document.getElementById("ticket-empty");
  const filterForm = document.getElementById("ticket-filters");
  if (!list || !empty || !filterForm) return;

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const number = new Intl.NumberFormat();
  const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  const initials = (name) =>
    String(name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase();
  const toneFor = (value, tones) => tones[String(value || "").toLowerCase()] || "plain";
  const STATUS_TONES = { open: "info", waiting: "warning", "in progress": "success", closed: "sky", resolved: "sky" };
  const PRIORITY_TONES = { critical: "danger", high: "danger", medium: "warning", low: "plain" };

  let tickets = [];

  async function loadTickets() {
    const base = window.TICKETS_API_BASE_URL?.replace(/\/+$/, "");
    if (!base) return [];
    const response = await fetch(`${base}/tickets`, { credentials: "include" });
    if (!response.ok) throw new Error(`Tickets couldn't load (${response.status}). Refresh to try again.`);
    const result = await response.json();
    return Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
  }

  function ago(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const days = Math.round((date - Date.now()) / 86_400_000);
    return relative.format(days, "day");
  }

  function row(ticket) {
    const created = new Date(ticket.date);
    const validDate = !Number.isNaN(created.getTime());
    return `
      <article class="ticket-row" data-status="${esc(ticket.status)}" data-priority="${esc(ticket.priority)}"
               data-product="${esc(ticket.product)}" data-assignee="${esc(ticket.assignee)}"
               data-date="${validDate ? created.toISOString().slice(0, 10) : ""}">
        <div class="ticket-title">
          <span class="ticket-avatar" aria-hidden="true">${esc(initials(ticket.customerName))}</span>
          <div>
            <h2>${esc(ticket.title)} <span>#${esc(ticket.id)}</span></h2>
            <p>${esc(ticket.description)}</p>
            <div class="ticket-tags"><span>${esc(ticket.customerName)}</span>${ticket.product ? `<span>${esc(ticket.product)}</span>` : ""}</div>
          </div>
        </div>
        <span class="badge badge--${toneFor(ticket.status, STATUS_TONES)}">${esc(ticket.status)}</span>
        <span class="badge badge--${toneFor(ticket.priority, PRIORITY_TONES)}">${esc(ticket.priority)}</span>
        <span class="ticket-assignee"><span class="mini-avatar" aria-hidden="true">${esc(initials(ticket.assignee))}</span><span>${esc(ticket.assignee || "Unassigned")}</span></span>
        <time class="ticket-age" datetime="${validDate ? created.toISOString() : ""}">${esc(ago(ticket.updatedAt || ticket.date))}</time>
        <time class="ticket-date" datetime="${validDate ? created.toISOString() : ""}">${validDate ? esc(dateFormat.format(created)) : ""}</time>
      </article>`;
  }

  function fillOptions(select, values) {
    const current = select.value;
    select.innerHTML = `<option value="all">All</option>` +
      [...new Set(values.filter(Boolean))].sort().map((value) => `<option value="${esc(value)}">${esc(value)}</option>`).join("");
    if ([...select.options].some((option) => option.value === current)) select.value = current;
  }

  function renderStats() {
    const count = (...statuses) =>
      tickets.filter((ticket) => statuses.includes(String(ticket.status || "").toLowerCase())).length;
    document.getElementById("stat-open").textContent = number.format(count("open"));
    document.getElementById("stat-waiting").textContent = number.format(count("waiting"));
    document.getElementById("stat-active").textContent = number.format(count("in progress"));
    document.getElementById("stat-resolved").textContent = number.format(count("closed", "resolved"));
  }

  function applyFilters() {
    const value = (name) => filterForm.elements[name].value;
    let visible = 0;
    list.querySelectorAll(".ticket-row").forEach((ticketRow) => {
      const matches =
        (value("status") === "all" || ticketRow.dataset.status === value("status")) &&
        (value("priority") === "all" || ticketRow.dataset.priority === value("priority")) &&
        (value("product") === "all" || ticketRow.dataset.product === value("product")) &&
        (value("assignee") === "all" || ticketRow.dataset.assignee === value("assignee")) &&
        (!value("date") || ticketRow.dataset.date === value("date"));
      ticketRow.hidden = !matches;
      if (matches) visible += 1;
    });
    empty.hidden = visible !== 0;
    empty.querySelector("h3").textContent = tickets.length ? "No tickets match these filters" : "No tickets yet";
    empty.querySelector("p").textContent = tickets.length
      ? "Try clearing a filter or choosing a different date."
      : "When clients send support requests, they'll appear here.";
  }

  function render() {
    list.innerHTML = tickets.map(row).join("");
    fillOptions(filterForm.elements.product, tickets.map((ticket) => ticket.product));
    fillOptions(filterForm.elements.assignee, tickets.map((ticket) => ticket.assignee));
    renderStats();
    applyFilters();
  }

  filterForm.addEventListener("change", applyFilters);
  filterForm.addEventListener("reset", () => requestAnimationFrame(applyFilters));

  render();
  loadTickets()
    .then((loaded) => {
      tickets = loaded;
      render();
    })
    .catch((error) => {
      empty.hidden = false;
      empty.querySelector("h3").textContent = "Tickets couldn't load";
      empty.querySelector("p").textContent = error.message;
    });
})();
