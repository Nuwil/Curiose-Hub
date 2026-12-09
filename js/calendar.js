(() => {
  const monthGrid = document.querySelector("[data-month-grid]");
  const miniGrid = document.querySelector("[data-mini-grid]");
  const monthLabel = document.querySelector("[data-month-label]");
  const miniLabel = document.querySelector("[data-mini-label]");
  const dialog = document.querySelector("[data-event-dialog]");
  const form = document.querySelector("[data-event-form]");
  if (!monthGrid || !miniGrid || !monthLabel || !miniLabel || !dialog || !form) return;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let selectedDate = new Date(today);
  let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  let customEvents = [];

  const dateKey = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const sameDate = (left, right) => dateKey(left) === dateKey(right);
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character]);
  const formatMonth = (date, options = { month: "long", year: "numeric" }) =>
    new Intl.DateTimeFormat(undefined, options).format(date);
  const eventsFor = (date) =>
    customEvents.filter((event) => event.date === dateKey(date));

  function renderMiniCalendar() {
    miniLabel.textContent = formatMonth(visibleMonth, { month: "long", year: "numeric" });
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    const weekdays = ["S", "M", "T", "W", "T", "F", "S"];
    miniGrid.innerHTML = weekdays
      .map((day) => `<span class="mini-calendar__weekday">${day}</span>`)
      .join("");

    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const classes = ["mini-calendar__day"];
      if (date.getMonth() !== visibleMonth.getMonth()) classes.push("is-outside");
      if (sameDate(date, today)) classes.push("is-today");
      if (sameDate(date, selectedDate)) classes.push("is-selected");
      miniGrid.insertAdjacentHTML(
        "beforeend",
        `<button class="${classes.join(" ")}" type="button" data-date="${dateKey(date)}" aria-label="${formatMonth(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}">${date.getDate()}</button>`,
      );
    }
  }

  function renderMonth() {
    monthLabel.textContent = formatMonth(visibleMonth);
    monthGrid.innerHTML = "";
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    const rowCount = Math.ceil((first.getDay() + new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate()) / 7);
    monthGrid.style.gridTemplateRows = `repeat(${rowCount}, minmax(105px, 1fr))`;
    monthGrid.setAttribute("aria-rowcount", String(rowCount));

    for (let index = 0; index < rowCount * 7; index += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const classes = ["calendar-day"];
      if (date.getMonth() !== visibleMonth.getMonth()) classes.push("is-outside");
      if (sameDate(date, today)) classes.push("is-today");
      if (sameDate(date, selectedDate)) classes.push("is-selected");
      const events = eventsFor(date);
      const eventMarkup = events
        .map((event) => `<div class="calendar-event" title="${escapeHtml(event.time)} · ${escapeHtml(event.title)}"><time>${escapeHtml(event.time)}</time> ${escapeHtml(event.title)}</div>`)
        .join("");

      monthGrid.insertAdjacentHTML(
        "beforeend",
        `<div class="${classes.join(" ")}" role="gridcell" aria-label="${formatMonth(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}"><span class="calendar-day__number">${date.getDate()}</span>${eventMarkup}</div>`,
      );
    }
  }

  function render() {
    renderMiniCalendar();
    renderMonth();
  }

  function shiftMonth(amount) {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + amount, 1);
    selectedDate = new Date(visibleMonth);
    render();
  }

  function openDialog() {
    form.reset();
    form.elements.date.value = dateKey(selectedDate);
    form.elements.time.value = "10:00";
    dialog.showModal();
    form.elements.title.focus();
  }

  document.querySelectorAll("[data-previous]").forEach((button) =>
    button.addEventListener("click", () => shiftMonth(-1)),
  );
  document.querySelectorAll("[data-next]").forEach((button) =>
    button.addEventListener("click", () => shiftMonth(1)),
  );
  document.querySelectorAll("[data-create]").forEach((button) =>
    button.addEventListener("click", openDialog),
  );
  document.querySelectorAll("[data-close-dialog]").forEach((button) =>
    button.addEventListener("click", () => dialog.close()),
  );
  document.querySelector("[data-today]").addEventListener("click", () => {
    selectedDate = new Date(today);
    visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    render();
  });
  miniGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-date]");
    if (!button) return;
    selectedDate = new Date(`${button.dataset.date}T00:00:00`);
    visibleMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    render();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const formData = new FormData(form);
    customEvents.push({
      date: String(formData.get("date")),
      time: String(formData.get("time")),
      title: String(formData.get("title")).trim(),
    });
    selectedDate = new Date(`${String(formData.get("date"))}T00:00:00`);
    visibleMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    dialog.close();
    render();
  });

  render();
})();
