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

  const themeInputs = document.querySelectorAll('input[name="theme"]');
  themeInputs.forEach((input) => {
    input.checked = input.value === Theme.get();
    input.addEventListener("change", () => {
      if (input.checked) {
        Theme.set(input.value);
        const notice = document.getElementById("notice");
        if (notice) notice.textContent = "Theme preference updated.";
      }
    });
  });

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
  const toggleOldPassword = document.getElementById("toggle-old-password");
  toggleOldPassword?.addEventListener("click", () => {
    if (!(oldPasswordInput instanceof HTMLInputElement)) return;
    const show = oldPasswordInput.type === "password";
    oldPasswordInput.type = show ? "text" : "password";
    toggleOldPassword.textContent = show ? "Hide" : "Show";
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
