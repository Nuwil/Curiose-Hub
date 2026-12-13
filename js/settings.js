function getInitials(name) {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase() || "U"
  );
}

// Offset of a time zone in minutes, e.g. Asia/Manila -> 480.
function getTimeZoneOffset(timeZone, date) {
  const part = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
  })
    .formatToParts(date)
    .find((item) => item.type === "timeZoneName")?.value ?? "GMT";
  const match = part.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
}

function formatOffset(minutes) {
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hours = String(Math.floor(absolute / 60)).padStart(2, "0");
  const rest = String(absolute % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${rest}`;
}

function fillTimeZones(select) {
  if (!(select instanceof HTMLSelectElement)) return;

  const now = new Date();
  const current = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [current];
  if (!zones.includes("UTC")) zones.push("UTC");
  if (current && !zones.includes(current)) zones.push(current);

  zones
    .map((zone) => {
      const offset = getTimeZoneOffset(zone, now);
      const place = zone.includes("/")
        ? zone.split("/").slice(1).join(" / ").replace(/_/g, " ")
        : zone;
      return { zone, offset, label: `(${formatOffset(offset)}) ${place}` };
    })
    .sort((a, b) => a.offset - b.offset || a.label.localeCompare(b.label))
    .forEach(({ zone, label }) => {
      select.add(new Option(label, zone, false, zone === current));
    });
}

function fillDateFormats(select) {
  if (!(select instanceof HTMLSelectElement)) return;

  const today = new Date();
  const day = String(today.getDate()).padStart(2, "0");
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const year = today.getFullYear();
  const formats = [
    {
      value: "medium",
      label: new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(today),
    },
    { value: "mdy", label: `${month}/${day}/${year} (MM/DD/YYYY)` },
    { value: "dmy", label: `${day}/${month}/${year} (DD/MM/YYYY)` },
    { value: "iso", label: `${year}-${month}-${day} (YYYY-MM-DD)` },
  ];

  formats.forEach(({ value, label }, index) => {
    select.add(new Option(label, value, index === 0, index === 0));
  });
}

function initSettings() {
  const user = Auth.user();

  if (!user) {
    Auth.guard();
    return;
  }

  const name =
    typeof user.name === "string" && user.name.trim() ? user.name.trim() : "User";
  const email = typeof user.email === "string" ? user.email : "";

  const nameInput = document.getElementById("settings-name");
  if (nameInput instanceof HTMLInputElement) nameInput.value = name;

  const emailInput = document.getElementById("settings-email");
  if (emailInput instanceof HTMLInputElement) emailInput.value = email;

  const initialElements = document.getElementById("getInitials");
  if (initialElements) initialElements.textContent = getInitials(name);

  const themeStatus = document.getElementById("theme-status");
  const updateThemeStatus = () => {
    if (!themeStatus) return;
    const choice = Theme.get();
    const label = (value) => value.charAt(0).toUpperCase() + value.slice(1);
    themeStatus.textContent =
      choice === "system"
        ? `Matching your device (${label(Theme.resolved())})`
        : `${label(choice)} is on`;
  };
  updateThemeStatus();
  Theme.media.addEventListener("change", updateThemeStatus);

  const themeInputs = document.querySelectorAll('input[name="theme"]');
  themeInputs.forEach((input) => {
    input.checked = input.value === Theme.get();
    input.addEventListener("change", () => {
      if (input.checked) {
        Theme.set(input.value);
        updateThemeStatus();
        const notice = document.getElementById("notice");
        if (notice) notice.textContent = "Theme preference updated.";
      }
    });
  });

  fillTimeZones(document.getElementById("settings-time-zone"));
  fillDateFormats(document.getElementById("settings-date-format"));

  const phoneInput = document.getElementById("settings-phone");
  try {
    if (phoneInput instanceof HTMLInputElement) {
      phoneInput.value = localStorage.getItem(`curious.phone.${user.email}`) ?? "";
    }
  } catch {}

  const twoFactorInput = document.getElementById("settings-two-factor");
  const loginAlertsInput = document.getElementById("settings-login-alerts");
  try {
    const preferences = JSON.parse(localStorage.getItem(`curious.preferences.${user.email}`)) ?? {};
    if (twoFactorInput instanceof HTMLInputElement && typeof preferences.twoFactor === "boolean") {
      twoFactorInput.checked = preferences.twoFactor;
    }
    if (loginAlertsInput instanceof HTMLInputElement && typeof preferences.loginAlerts === "boolean") {
      loginAlertsInput.checked = preferences.loginAlerts;
    }
  } catch {}

  const oldPasswordInput = document.getElementById("settings-old-password");
  const newPasswordInput = document.getElementById("settings-new-password");
  document.querySelectorAll("[data-toggle-password]").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const input = document.getElementById(toggle.dataset.togglePassword);
      if (!(input instanceof HTMLInputElement)) return;
      const show = input.type === "password";
      input.type = show ? "text" : "password";
      toggle.setAttribute("aria-pressed", String(show));
      toggle.setAttribute("aria-label", show ? "Hide password" : "Show password");
    });
  });

  document.getElementById("save-button")?.addEventListener("click", () => {
    const notice = document.getElementById("notice");
    const name = nameInput?.value.trim() ?? "";
    const email = emailInput?.value.trim() ?? "";

    if (!name) {
      if (notice) notice.textContent = "Name is required.";
      nameInput?.focus();
      return;
    }
    if (!email || !emailInput?.checkValidity()) {
      if (notice) notice.textContent = "Enter a valid email address.";
      emailInput?.focus();
      return;
    }

    const profileResult = Auth.updateProfile({ name, email });
    if (!profileResult.ok) {
      if (notice) notice.textContent = profileResult.error;
      return;
    }

    try {
      if (phoneInput instanceof HTMLInputElement) {
        localStorage.setItem(`curious.phone.${email}`, phoneInput.value.trim());
      }
      localStorage.setItem(`curious.preferences.${email}`, JSON.stringify({
        twoFactor: twoFactorInput instanceof HTMLInputElement ? twoFactorInput.checked : true,
        loginAlerts: loginAlertsInput instanceof HTMLInputElement ? loginAlertsInput.checked : true,
      }));
    } catch {
      if (notice) notice.textContent = "Profile saved, but some preferences couldn't be stored.";
      return;
    }

    if (oldPasswordInput instanceof HTMLInputElement && newPasswordInput instanceof HTMLInputElement
      && (oldPasswordInput.value || newPasswordInput.value)) {
      const passwordResult = Auth.changePassword(oldPasswordInput.value, newPasswordInput.value);
      if (!passwordResult.ok) {
        if (notice) notice.textContent = passwordResult.error;
        return;
      }
      oldPasswordInput.value = "";
      newPasswordInput.value = "";
    }

    if (initialElements) initialElements.textContent = getInitials(name);
    const greeting = document.getElementById("greetUser");
    if (greeting) greeting.textContent = `Welcome back, ${name}. Manage your profile and account preferences here.`;
    if (notice) notice.textContent = "Changes saved.";
  });

}

initSettings();
