const USER_STORAGE_KEY = "curious.managed-users";
const userId = new URLSearchParams(window.location.search).get("id");
const notice = document.querySelector("[data-notice]");

function showProfileError(message) {
  notice.textContent = message;
  notice.classList.add("is-error");
}

function loadManagedUser() {
  if (!userId) {
    showProfileError("Choose a user from User Management to view their profile.");
    return;
  }

  let users;
  try {
    const storedUsers = localStorage.getItem(USER_STORAGE_KEY);
    users = storedUsers ? JSON.parse(storedUsers) : [];
  } catch {
    showProfileError("User data could not be read from browser storage.");
    return;
  }

  if (!Array.isArray(users)) {
    showProfileError("Saved user data is invalid.");
    return;
  }

  const user = users.find((item) => item?.id === userId && item.role === "admin");
  if (!user) {
    showProfileError("This user profile is unavailable. The account may have been removed.");
    return;
  }

  const name = typeof user.name === "string" ? user.name.trim() : "";
  const email = typeof user.email === "string" ? user.email.trim() : "";
  const role = user.role.charAt(0).toUpperCase() + user.role.slice(1);
  const status =
    typeof user.status === "string"
      ? user.status.charAt(0).toUpperCase() + user.status.slice(1)
      : "";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  const joined = user.createdAt && !Number.isNaN(Date.parse(user.createdAt))
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(user.createdAt))
    : "—";

  document.querySelector("[data-name]").textContent = name;
  document.querySelector("[data-email]").textContent = email;
  const picture = document.querySelector("[data-initials]");
  picture.textContent = initials;
  picture.setAttribute("aria-label", `Profile picture for ${name}`);
  document.querySelector("[data-role]").textContent = role;
  const statusElement = document.querySelector("[data-status]");
  statusElement.textContent = status;
  statusElement.classList.add(`user-profile__status--${user.status}`);
  document.querySelector("[data-summary-initials]").textContent = initials;
  document.querySelector("[data-summary-name]").textContent = name;
  document.querySelector("[data-summary-email]").textContent = email;
  document.querySelector("[data-summary-joined]").textContent = joined;
  document.querySelector("[data-metric-role]").textContent = role;
  document.querySelector("[data-metric-status]").textContent = status;
  document.querySelector("[data-metric-joined]").textContent = joined;
  document.querySelector('[data-detail="email"]').textContent = email;
  document.querySelector('[data-detail="role"]').textContent = role;
  document.querySelector('[data-detail="status"]').textContent = status;
  document.querySelector('[data-detail="createdAt"]').textContent = joined;

  if (typeof user.phone === "string" && user.phone.trim()) {
    document.querySelector('[data-detail="phone"]').textContent = user.phone.trim();
    document.querySelector("[data-phone-detail]").hidden = false;
  }

  document.querySelectorAll("[data-edit-link]").forEach((link) => {
    link.href = `user-management.html?edit=${encodeURIComponent(user.id)}`;
  });
}

loadManagedUser();
