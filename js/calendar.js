(() => {
  const monthGrid = document.querySelector("[data-month-grid]");
  const monthLabel = document.querySelector("[data-month-label]");
  const weekdaysRow = document.querySelector("[data-weekdays]");
  const agendaWeekday = document.querySelector("[data-agenda-weekday]");
  const agendaTitle = document.querySelector("[data-agenda-title]");
  const agendaBody = document.querySelector("[data-agenda-body]");
  const zohoDot = document.querySelector("[data-zoho-dot]");
  const eventDestination = document.querySelector("[data-event-destination]");
  const dialog = document.querySelector("[data-event-dialog]");
  const form = document.querySelector("[data-event-form]");
  const calendarApp = document.querySelector(".calendar-app");
  const zohoStatus = document.querySelector("[data-zoho-status]");
  const zohoCalendarSelect = document.querySelector("[data-zoho-calendar]");
  const calendarSelectWrap = document.querySelector("[data-calendar-select-wrap]");
  const connectButton = document.querySelector("[data-zoho-connect]");
  const disconnectButton = document.querySelector("[data-zoho-disconnect]");
  if (
    !monthGrid || !monthLabel || !weekdaysRow || !agendaWeekday || !agendaTitle ||
    !agendaBody || !dialog || !form ||
    !calendarApp || !zohoStatus || !zohoCalendarSelect || !calendarSelectWrap ||
    !connectButton || !disconnectButton
  ) return;

  const apiBase = new URL(calendarApp.dataset.apiBase || window.location.origin);
  const localEventsStorageKey = "curiose.calendar.local-events";
  const eventRefreshInterval = 30_000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const savedSession = window.CURIOSE_ZOHO_SESSION?.read() || {};
  const savedDate = (value, fallback) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(fallback);
    }
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime()) ? new Date(fallback) : date;
  };
  let selectedDate = savedDate(savedSession.selectedDate, today);
  let visibleMonth = savedDate(
    savedSession.visibleMonth,
    new Date(today.getFullYear(), today.getMonth(), 1),
  );
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const readLocalEvents = () => {
    try {
      const savedEvents = JSON.parse(localStorage.getItem(localEventsStorageKey) || "[]");
      if (!Array.isArray(savedEvents)) return [];

      return savedEvents.filter(
        (event) =>
          event &&
          typeof event.date === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(event.date) &&
          typeof event.time === "string" &&
          typeof event.title === "string",
      );
    } catch {
      localStorage.removeItem(localEventsStorageKey);
      return [];
    }
  };
  let customEvents = readLocalEvents();
  let zohoEvents = [];
  let zohoConnected = savedSession.connected === true;
  let eventRefreshTimer;
  let eventRequestId = 0;
  let eventFetchController;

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
  const minutesFromClock = (value) => {
    const match = /^(\d{2}):(\d{2})$/.exec(String(value));
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  // Local events store "HH:MM"; show them in the viewer's locale like Zoho events.
  const displayTime = (event) => {
    const minutes = minutesFromClock(event.time);
    if (minutes === null) return event.time;
    const date = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
    return formatMonth(date, { hour: "numeric", minute: "2-digit" });
  };
  const sortKey = (event) =>
    event.time === "All day" ? -1 : event.sortKey ?? minutesFromClock(event.time) ?? 0;
  const eventsFor = (date) =>
    [
      ...customEvents.map((event) => ({ ...event, source: "local" })),
      ...zohoEvents.map((event) => ({ ...event, source: "zoho" })),
    ]
      .filter((event) => event.date === dateKey(date))
      .sort((left, right) => sortKey(left) - sortKey(right));
  const friendlyError = (error) =>
    error instanceof TypeError
      ? "Can't reach Zoho right now. Events you add are saved on this device."
      : error.message;
  const MAX_EVENTS_PER_DAY = 3;

  async function apiRequest(path, options = {}) {
    const response = await fetch(new URL(path, `${apiBase.href.replace(/\/$/, "")}/`), {
      credentials: "include",
      ...options,
    });
    const result = await response.json();

    if (!response.ok || !result.success) {
      const detail = result.details?.message || result.details?.error;
      const error = new Error(
        detail || result.message || `Calendar request failed (${response.status})`,
      );
      error.status = response.status;
      throw error;
    }

    return result;
  }

  function setZohoStatus(message, state = zohoConnected ? "connected" : "disconnected") {
    zohoStatus.textContent = message;
    if (zohoDot) zohoDot.dataset.state = state;
  }

  function reconnectZoho(force = false) {
    return typeof window.CURIOSE_RECONNECT_ZOHO === "function" &&
      window.CURIOSE_RECONNECT_ZOHO(force);
  }

  function clearReconnectAttempt() {
    window.CURIOSE_ZOHO_CONNECTED?.();
  }

  function updateSession(updates) {
    window.CURIOSE_ZOHO_SESSION?.update(updates);
  }

  function saveCalendarView() {
    updateSession({
      selectedDate: dateKey(selectedDate),
      visibleMonth: dateKey(visibleMonth),
    });
  }

  function saveLocalEvents() {
    try {
      localStorage.setItem(localEventsStorageKey, JSON.stringify(customEvents));
      return true;
    } catch {
      setZohoStatus("This event is visible now, but browser storage is unavailable.");
      return false;
    }
  }

  function eventCacheKey(calendarUid) {
    const start = dateKey(
      new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1),
    ).replace(/-/g, "");
    const end = dateKey(
      new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0),
    ).replace(/-/g, "");
    return `${calendarUid}:${start}:${end}`;
  }

  function setConnected(connected) {
    zohoConnected = connected;
    connectButton.hidden = connected;
    disconnectButton.hidden = !connected;
    calendarSelectWrap.hidden = !connected;
    if (connected) {
      updateSession({ connected: true });
    } else {
      updateSession({
        connected: false,
        calendars: [],
        selectedCalendarUid: null,
        events: {},
      });
    }
    if (!connected) {
      clearTimeout(eventRefreshTimer);
      eventRequestId += 1;
      eventFetchController?.abort();
      eventFetchController = undefined;
    }
  }

  const longDate = (date) =>
    formatMonth(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  function renderWeekdays() {
    const sunday = new Date(2023, 0, 1);
    weekdaysRow.innerHTML = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(sunday);
      day.setDate(sunday.getDate() + index);
      return `<span><span class="weekday-long">${formatMonth(day, { weekday: "short" })}</span><span class="weekday-short">${formatMonth(day, { weekday: "narrow" })}</span></span>`;
    }).join("");
  }

  function eventChip(event) {
    const time = escapeHtml(displayTime(event));
    const title = escapeHtml(event.title);
    return `<li class="calendar-event calendar-event--${event.source}" title="${time} · ${title}"><time>${time}</time><span>${title}</span></li>`;
  }

  function renderMonth() {
    monthLabel.textContent = formatMonth(visibleMonth);
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    const rowCount = Math.ceil((first.getDay() + new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate()) / 7);
    monthGrid.style.setProperty("--rows", rowCount);

    const cells = [];
    for (let index = 0; index < rowCount * 7; index += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const classes = ["calendar-day"];
      const isToday = sameDate(date, today);
      const isSelected = sameDate(date, selectedDate);
      if (date.getMonth() !== visibleMonth.getMonth()) classes.push("is-outside");
      if (isToday) classes.push("is-today");
      if (isSelected) classes.push("is-selected");
      const events = eventsFor(date);
      const shown = events.slice(0, MAX_EVENTS_PER_DAY);
      const overflow = events.length - shown.length;
      const countLabel = events.length
        ? `, ${events.length} ${events.length === 1 ? "event" : "events"}`
        : "";

      cells.push(
        `<div class="${classes.join(" ")}" data-date="${dateKey(date)}">` +
          `<button class="calendar-day__number" type="button" tabindex="${isSelected ? 0 : -1}" aria-pressed="${isSelected}"${isToday ? ' aria-current="date"' : ""} aria-label="${longDate(date)}${isToday ? ", today" : ""}${countLabel}">${date.getDate()}</button>` +
          (events.length
            ? `<ul class="calendar-day__events">${shown.map(eventChip).join("")}${overflow > 0 ? `<li class="calendar-day__more">+${overflow} more</li>` : ""}</ul>` +
              `<span class="calendar-day__dots" aria-hidden="true">${events.slice(0, 3).map((event) => `<i class="is-${event.source}"></i>`).join("")}</span>`
            : "") +
        `</div>`,
      );
    }
    monthGrid.innerHTML = cells.join("");
  }

  function renderAgenda() {
    agendaWeekday.textContent = sameDate(selectedDate, today)
      ? `Today · ${formatMonth(selectedDate, { weekday: "long" })}`
      : formatMonth(selectedDate, { weekday: "long" });
    agendaTitle.textContent = formatMonth(selectedDate, { month: "long", day: "numeric" });
    const events = eventsFor(selectedDate);

    if (!events.length) {
      agendaBody.innerHTML = `
        <div class="empty-panel empty-panel--compact">
          <img src="../../assets/mascot-lavender-sm.png" alt="" width="96" height="88" loading="lazy">
          <h3>Nothing scheduled</h3>
          <p>Your day is open. Add a meeting, review or deadline.</p>
          <button class="btn btn--secondary btn--sm" type="button" data-create>Add Event</button>
        </div>`;
      return;
    }

    agendaBody.innerHTML = `<ol class="agenda__list">${events
      .map(
        (event) => `
          <li class="agenda__item agenda__item--${event.source}">
            <time class="agenda__time">${escapeHtml(displayTime(event))}</time>
            <div class="agenda__details">
              <p class="agenda__event-title">${escapeHtml(event.title)}</p>
              <p class="agenda__source">${event.source === "zoho" ? "Zoho Calendar" : "Saved on this device"}</p>
            </div>
          </li>`,
      )
      .join("")}</ol>`;
  }

  function render() {
    renderMonth();
    renderAgenda();
  }

  function parseZohoDate(value) {
    const match = String(value).match(
      /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?([+-]\d{4}|Z)?)?$/,
    );
    if (!match) return null;

    const [, year, month, day, hours, minutes, seconds, rawOffset] = match;
    if (!hours) {
      return { date: `${year}-${month}-${day}`, time: "All day" };
    }

    const offset = rawOffset === "Z"
      ? "Z"
      : rawOffset
        ? `${rawOffset.slice(0, 3)}:${rawOffset.slice(3)}`
        : "";
    const date = new Date(
      `${year}-${month}-${day}T${hours}:${minutes}:${seconds || "00"}${offset}`,
    );
    if (Number.isNaN(date.getTime())) return null;

    return {
      date: dateKey(date),
      time: formatMonth(date, { hour: "numeric", minute: "2-digit" }),
      sortKey: date.getHours() * 60 + date.getMinutes(),
    };
  }

  function normalizeZohoEvents(payload) {
    if (!Array.isArray(payload.data?.events)) {
      throw new Error("Zoho returned an unexpected events response.");
    }

    return payload.data.events.map((event) => {
      const dateTime = event.dateandtime || {};
      const parsed = parseZohoDate(
        dateTime.start || event.start || "",
      );
      if (!parsed || typeof event.title !== "string") {
        throw new Error("Zoho returned an event with an unsupported format.");
      }

      return {
        date: parsed.date,
        time: event.isallday ? "All day" : parsed.time,
        sortKey: event.isallday ? -1 : parsed.sortKey,
        title: event.title,
      };
    });
  }

  async function loadEventsForVisibleMonth(force = false) {
    if (!zohoConnected || !zohoCalendarSelect.value) return;

    eventFetchController?.abort();
    eventFetchController = undefined;
    const requestId = ++eventRequestId;
    const start = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const end = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0);
    const rangeStart = dateKey(start).replace(/-/g, "");
    const rangeEnd = dateKey(end).replace(/-/g, "");
    const calendarUid = zohoCalendarSelect.value;
    const cacheKey = eventCacheKey(calendarUid);
    const session = window.CURIOSE_ZOHO_SESSION?.read() || {};
    const cachedEvents = session.events?.[cacheKey]?.events;
    if (!force && Array.isArray(cachedEvents)) {
      zohoEvents = cachedEvents;
      render();
      setZohoStatus("Synced with Zoho · updates every 30 seconds");
      return;
    }

    const controller = new AbortController();
    eventFetchController = controller;
    const query = new URLSearchParams({
      calendarUid,
      start: rangeStart,
      end: rangeEnd,
    });

    try {
      const result = await apiRequest(`/api/calendar/events?${query}`, {
        signal: controller.signal,
      });
      if (requestId !== eventRequestId) return;
      zohoEvents = normalizeZohoEvents(result);
      const existingEvents = Object.entries(
        window.CURIOSE_ZOHO_SESSION?.read()?.events || {},
      )
        .filter(([key]) => key !== cacheKey)
        .sort(
          ([, left], [, right]) =>
            Number(right.fetchedAt || 0) - Number(left.fetchedAt || 0),
        )
        .slice(0, 11);
      updateSession({
        events: Object.fromEntries([
          ...existingEvents,
          [cacheKey, { events: zohoEvents, fetchedAt: Date.now() }],
        ]),
      });
      render();
      setZohoStatus("Synced with Zoho · updates every 30 seconds");
    } catch (error) {
      if (error.name === "AbortError" || requestId !== eventRequestId) return;
      if (error.status === 401) {
        setConnected(false);
        zohoEvents = [];
        render();
        if (reconnectZoho()) return;
        setZohoStatus("Zoho needs attention. Click Connect Zoho to continue syncing.");
        return;
      }
      setZohoStatus(friendlyError(error), "error");
    } finally {
      if (eventFetchController === controller) {
        eventFetchController = undefined;
      }
    }
  }

  function scheduleEventRefresh() {
    clearTimeout(eventRefreshTimer);
    if (!zohoConnected || document.hidden) return;

    eventRefreshTimer = setTimeout(async () => {
      await loadEventsForVisibleMonth(true);
      scheduleEventRefresh();
    }, eventRefreshInterval);
  }

  async function loadCalendars() {
    const result = await apiRequest("/api/calendar/list");
    clearReconnectAttempt();
    const calendars = result.data?.calendars;
    if (!Array.isArray(calendars)) {
      throw new Error("Zoho returned an unexpected calendars response.");
    }

    const validCalendars = calendars.filter(
      (calendar) =>
        typeof calendar.uid === "string" && typeof calendar.name === "string",
    );
    const previousSelection =
      window.CURIOSE_ZOHO_SESSION?.read()?.selectedCalendarUid;
    zohoCalendarSelect.replaceChildren();
    for (const calendar of validCalendars) {
      const option = document.createElement("option");
      option.value = calendar.uid;
      option.textContent = calendar.name;
      option.dataset.timezone = calendar.timezone || "";
      option.selected = Boolean(calendar.isdefault);
      zohoCalendarSelect.append(option);
    }

    if (!zohoCalendarSelect.options.length) {
      setZohoStatus("No Zoho calendars are available for this account.");
      setConnected(false);
      return;
    }

    if (previousSelection && validCalendars.some(({ uid }) => uid === previousSelection)) {
      zohoCalendarSelect.value = previousSelection;
    }

    setConnected(true);
    updateSession({
      calendars: validCalendars,
      selectedCalendarUid: zohoCalendarSelect.value,
    });
    await loadEventsForVisibleMonth();
    scheduleEventRefresh();
  }

  function restoreCalendars(calendars, selectedCalendarUid) {
    if (!Array.isArray(calendars)) return false;
    const validCalendars = calendars.filter(
      (calendar) =>
        calendar &&
        typeof calendar.uid === "string" &&
        typeof calendar.name === "string",
    );
    if (!validCalendars.length) return false;

    zohoCalendarSelect.replaceChildren();
    for (const calendar of validCalendars) {
      const option = document.createElement("option");
      option.value = calendar.uid;
      option.textContent = calendar.name;
      option.dataset.timezone = calendar.timezone || "";
      option.selected = Boolean(calendar.isdefault);
      zohoCalendarSelect.append(option);
    }
    if (
      typeof selectedCalendarUid === "string" &&
      validCalendars.some(({ uid }) => uid === selectedCalendarUid)
    ) {
      zohoCalendarSelect.value = selectedCalendarUid;
    }
    if (!zohoCalendarSelect.value) zohoCalendarSelect.selectedIndex = 0;
    return true;
  }

  async function checkZohoConnection() {
    if (
      savedSession.connected === true &&
      restoreCalendars(savedSession.calendars, savedSession.selectedCalendarUid)
    ) {
      setConnected(true);
      const cacheKey = eventCacheKey(zohoCalendarSelect.value);
      const cachedEvents = savedSession.events?.[cacheKey]?.events;
      if (Array.isArray(cachedEvents)) {
        zohoEvents = cachedEvents;
        render();
        setZohoStatus("Synced with Zoho · updates every 30 seconds");
      }
      if (!Array.isArray(cachedEvents)) {
        await loadEventsForVisibleMonth();
      }
      scheduleEventRefresh();
      return;
    }

    try {
      const result = await apiRequest("/auth/status");
      if (!result.connected) {
        setConnected(false);
        zohoEvents = [];
        render();
        if (reconnectZoho()) return;
        setZohoStatus("Zoho needs attention. Click Connect Zoho to sync events.");
        return;
      }

      await loadCalendars();
    } catch (error) {
      setConnected(false);
      if (error.status === 401 || error.status === 502) {
        if (reconnectZoho()) return;
        setZohoStatus("Zoho needs attention. Click Connect Zoho to continue syncing.");
      } else {
        setZohoStatus(friendlyError(error), "error");
      }
    }
  }

  function shiftMonth(amount) {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + amount, 1);
    selectedDate = new Date(visibleMonth);
    saveCalendarView();
    render();
    loadEventsForVisibleMonth();
  }

  function openDialog() {
    form.reset();
    if (eventDestination) {
      const calendarName = zohoCalendarSelect.selectedOptions[0]?.textContent;
      eventDestination.textContent = zohoConnected && calendarName
        ? `Saves to your Zoho calendar “${calendarName}”.`
        : "Saves on this device. Connect Zoho to sync it everywhere.";
    }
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
  // Delegated: the agenda's empty state renders its own "Add Event" button.
  document.addEventListener("click", (event) => {
    if (event.target.closest("[data-create]")) openDialog();
  });
  document.querySelectorAll("[data-close-dialog]").forEach((button) =>
    button.addEventListener("click", () => dialog.close()),
  );
  document.querySelector("[data-today]").addEventListener("click", () => {
    selectedDate = new Date(today);
    visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    saveCalendarView();
    render();
    loadEventsForVisibleMonth();
  });
  function selectDate(date, { focus = false } = {}) {
    const monthChanged =
      date.getMonth() !== visibleMonth.getMonth() ||
      date.getFullYear() !== visibleMonth.getFullYear();
    selectedDate = date;
    if (monthChanged) visibleMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    saveCalendarView();
    render();
    if (monthChanged) loadEventsForVisibleMonth();
    if (focus) monthGrid.querySelector('[aria-pressed="true"]')?.focus();
  }

  monthGrid.addEventListener("click", (event) => {
    const day = event.target.closest("[data-date]");
    if (!day) return;
    selectDate(new Date(`${day.dataset.date}T00:00:00`), {
      focus: Boolean(event.target.closest("button")),
    });
  });

  // Keyboard: arrows move a day/week, Home/End jump within the week, PageUp/PageDown change month.
  monthGrid.addEventListener("keydown", (event) => {
    if (!event.target.closest(".calendar-day__number")) return;
    const next = new Date(selectedDate);
    switch (event.key) {
      case "ArrowLeft": next.setDate(next.getDate() - 1); break;
      case "ArrowRight": next.setDate(next.getDate() + 1); break;
      case "ArrowUp": next.setDate(next.getDate() - 7); break;
      case "ArrowDown": next.setDate(next.getDate() + 7); break;
      case "Home": next.setDate(next.getDate() - next.getDay()); break;
      case "End": next.setDate(next.getDate() + (6 - next.getDay())); break;
      case "PageUp": next.setMonth(next.getMonth() - 1); break;
      case "PageDown": next.setMonth(next.getMonth() + 1); break;
      default: return;
    }
    event.preventDefault();
    selectDate(next, { focus: true });
  });
  zohoCalendarSelect.addEventListener("change", () => {
    updateSession({ selectedCalendarUid: zohoCalendarSelect.value });
    loadEventsForVisibleMonth();
  });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(eventRefreshTimer);
    if (!document.hidden && zohoConnected) {
      loadEventsForVisibleMonth(true).then(scheduleEventRefresh);
    }
  });

  connectButton.addEventListener("click", () => {
    if (reconnectZoho(true)) return;
    const returnTo = new URL(window.location.href);
    returnTo.searchParams.delete("zoho");
    const query = new URLSearchParams({ returnTo: returnTo.toString() });
    window.location.href = new URL(`/auth/zoho?${query}`, apiBase).toString();
  });

  disconnectButton.addEventListener("click", async () => {
    try {
      await apiRequest("/auth/logout");
      setConnected(false);
      zohoEvents = [];
      render();
      setZohoStatus("Zoho account disconnected.");
    } catch (error) {
      setZohoStatus(friendlyError(error), "error");
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = new FormData(form);
    const title = String(formData.get("title")).trim();
    const date = String(formData.get("date"));
    const time = String(formData.get("time"));

    if (zohoConnected && zohoCalendarSelect.value) {
      const start = new Date(`${date}T${time}:00`);
      if (Number.isNaN(start.getTime())) {
        setZohoStatus("Enter a valid event date and time.");
        return;
      }

      const saveButton = form.querySelector('[type="submit"]');
      saveButton.disabled = true;
      try {
        await apiRequest("/api/calendar/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            calendarUid: zohoCalendarSelect.value,
            title,
            start: start.toISOString(),
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          }),
        });
        dialog.close();
        await loadEventsForVisibleMonth(true);
      } catch (error) {
        if (error.status === 401) {
          setConnected(false);
          if (reconnectZoho()) return;
          setZohoStatus("Zoho needs attention. Click Connect Zoho to continue.");
        } else {
          setZohoStatus(friendlyError(error), "error");
        }
      } finally {
        saveButton.disabled = false;
      }
      return;
    }

    customEvents.push({ date, time, title });
    saveLocalEvents();
    selectedDate = new Date(`${date}T00:00:00`);
    visibleMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
    dialog.close();
    render();
  });

  const pageUrl = new URL(window.location.href);
  if (pageUrl.searchParams.get("zoho") === "connected") {
    window.CURIOSE_ZOHO_SESSION?.clear();
    pageUrl.searchParams.delete("zoho");
    window.history.replaceState(null, "", pageUrl);
  }

  renderWeekdays();
  saveCalendarView();
  render();
  checkZohoConnection();
})();
