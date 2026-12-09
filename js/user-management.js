const USER_STORAGE_KEY = "curious.managed-users";

const userForm = document.getElementById("user-form");
const userNameInput = document.getElementById("user-name");
const userEmailInput = document.getElementById("user-email");
const userPhoneInput = document.getElementById("user-phone");
const userRoleInput = document.getElementById("user-role");
const userStatusInput = document.getElementById("user-status");
const userList = document.getElementById("user-list");
const userNotice = document.getElementById("user-notice");
const userCount = document.getElementById("user-count");
const userSearch = document.getElementById("user-search");
const userFormTitle = document.getElementById("user-form-title");
const userSubmit = document.getElementById("user-submit");
const userCancel = document.getElementById("user-cancel");
const userAdd = document.getElementById("user-add");
const userDialog = document.getElementById("user-dialog");
const userDialogClose = document.getElementById("user-dialog-close");
const clientStatusActionButton = document.getElementById("client-status-action-button");
const clientStatusActionMenu = document.getElementById("status-action-menu");
const clientStatusFilterLabel = document.getElementById("client-status-filter-label");
const managedRole = document.body.dataset.userRole;
const managedRoleLabel = managedRole === "admin" ? "admin" : "client";
const isClientListPage = managedRole === "client";

let users = [];
let editingUserId = null;
let selectedStatus = "all";

function announceUserMessage(message, isError = false) {
  if (!userNotice) {
    console.log("User notice element not found.: ", message);
    return;
  }
  userNotice.textContent = message;
  userNotice.classList.toggle("is-error", isError);
}

function loadUsers() {
  let storedUsers;
  try {
    storedUsers = localStorage.getItem(USER_STORAGE_KEY);
  } catch {
    announceUserMessage("Browser storage is unavailable. Users cannot be saved.", true);
    return false;
  }

  if (storedUsers === null) return true;

  try {
    const parsedUsers = JSON.parse(storedUsers);
    const isValid = Array.isArray(parsedUsers) && parsedUsers.every((user) =>
      user
      && typeof user.id === "string"
      && typeof user.name === "string"
      && typeof user.email === "string"
      && (user.phone === undefined || typeof user.phone === "string")
      && ["admin", "client"].includes(user.role)
      && ["active", "inactive"].includes(user.status),
    );
    if (!isValid) throw new Error("Invalid saved users");
    users = parsedUsers;
    return true;
  } catch {
    announceUserMessage("Saved user data is invalid and could not be loaded.", true);
    return false;
  }
}

function saveUsers(nextUsers) {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUsers));
  } catch {
    announceUserMessage("Couldn't save users. Check that browser storage is available.", true);
    return false;
  }

  users = nextUsers;
  renderUsers();
  return true;
}

function createCell(text, className = "") {
  const cell = document.createElement("td");
  cell.textContent = text;
  if (className) cell.className = className;
  return cell;
}

function renderUsers() {
  userList.replaceChildren();
  const searchQuery = userSearch.value.trim().toLowerCase();
  const scopedUsers = users.filter((user) => user.role === managedRole);
  const activeCount = scopedUsers.filter((user) => user.status === "active").length;
  const inactiveCount = scopedUsers.filter((user) => user.status === "inactive").length;
  const totalCountElement = document.getElementById(
    isClientListPage ? "clients-total" : "users-total",
  );
  const activeCountElement = document.getElementById(
    isClientListPage ? "clients-active" : "users-active",
  );
  const inactiveCountElement = document.getElementById(
    isClientListPage ? "clients-inactive" : "users-inactive",
  );
  if (totalCountElement) totalCountElement.textContent = String(scopedUsers.length);
  if (activeCountElement) activeCountElement.textContent = String(activeCount);
  if (inactiveCountElement) inactiveCountElement.textContent = String(inactiveCount);

  const visibleUsers = scopedUsers.filter((user) =>
    (selectedStatus === "all" || user.status === selectedStatus)
      && [user.name, user.email, user.role, user.status]
        .some((value) => value.toLowerCase().includes(searchQuery)),
  );
  userCount.textContent = isClientListPage
    ? `${visibleUsers.length} of ${scopedUsers.length} clients`
    : searchQuery
      ? `${visibleUsers.length} of ${scopedUsers.length} ${managedRoleLabel} accounts`
      : `${scopedUsers.length} ${managedRoleLabel} ${scopedUsers.length === 1 ? "account" : "accounts"}`;

  if (scopedUsers.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = isClientListPage ? 6 : 5;
    cell.className = "user-table__empty";
    cell.textContent = `No ${managedRoleLabel} accounts yet. Add one using the button above.`;
    row.append(cell);
    userList.append(row);
    return;
  }

  if (visibleUsers.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = isClientListPage ? 6 : 5;
    cell.className = "user-table__empty";
    cell.textContent = selectedStatus !== "all" && !searchQuery
      ? `No ${selectedStatus} ${managedRoleLabel}s.`
      : "No users match your filters.";
    row.append(cell);
    userList.append(row);
    return;
  }

  visibleUsers.forEach((user) => {
    const row = document.createElement("tr");
    row.dataset.userId = user.id;
    const nameCell = document.createElement("td");
    const profileLink = document.createElement("a");
    profileLink.href = `${user.role === "client" ? "client-profile" : "user-profile"}.html?id=${encodeURIComponent(user.id)}`;
    profileLink.textContent = user.name;
    if (user.role === "client") {
      profileLink.addEventListener("click", () => {
        try {
          sessionStorage.setItem("curious.selected-client", JSON.stringify(user));
          sessionStorage.setItem("curious.selected-client-id", user.id);
        } catch {}
      });
    }
    nameCell.append(profileLink);
    row.append(
      nameCell,
      createCell(user.email),
      createCell(user.role === "admin" ? "Admin" : "Client"),
    );

    const statusCell = document.createElement("td");
    const statusBadge = document.createElement("span");
    statusBadge.className = `user-status user-status--${user.status}`;
    statusBadge.textContent = user.status === "active" ? "Active" : "Inactive";
    statusCell.append(statusBadge);
    row.append(statusCell);

    if (isClientListPage) {
      const joinedDate = user.createdAt && !Number.isNaN(Date.parse(user.createdAt))
        ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(user.createdAt))
        : "—";
      row.append(createCell(joinedDate));
    }

    const actions = document.createElement("td");
    actions.className = "user-table__actions";
    for (const [action, label, style] of [
      ["edit", "Edit", "user-table__action"],
      ["delete", "Delete", "user-table__action user-table__action--delete"],
    ]) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = style;
      button.dataset.action = action;
      button.dataset.userId = user.id;
      button.textContent = label;
      button.setAttribute("aria-label", `${label} ${user.name}`);
      actions.append(button);
    }
    row.append(actions);
    userList.append(row);
  });
}

function initializeClientStatusFilter() {
  if (!clientStatusActionButton || !clientStatusActionMenu) return;

  const options = [
    { value: "all", label: "All statuses" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
  ];

  options.forEach(({ value, label }) => {
    const option = document.createElement("button");
    option.type = "button";
    option.role = "menuitemradio";
    option.setAttribute("aria-checked", String(value === selectedStatus));
    option.dataset.status = value;
    option.textContent = label;
    clientStatusActionMenu.append(option);
  });

  clientStatusActionButton.addEventListener("click", () => {
    clientStatusActionMenu.hidden = !clientStatusActionMenu.hidden;
    clientStatusActionButton.setAttribute("aria-expanded", String(!clientStatusActionMenu.hidden));
  });

  clientStatusActionMenu.addEventListener("click", (event) => {
    const option = event.target.closest("button[data-status]");
    if (!option) return;
    selectedStatus = option.dataset.status;
    clientStatusFilterLabel.textContent = options.find(({ value }) => value === selectedStatus)?.label || "All statuses";
    clientStatusActionMenu.querySelectorAll("button[data-status]").forEach((item) => {
      item.setAttribute("aria-checked", String(item.dataset.status === selectedStatus));
    });
    clientStatusActionMenu.hidden = true;
    clientStatusActionButton.setAttribute("aria-expanded", "false");
    renderUsers();
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".client-status-action")) {
      clientStatusActionMenu.hidden = true;
      clientStatusActionButton.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      clientStatusActionMenu.hidden = true;
      clientStatusActionButton.setAttribute("aria-expanded", "false");
    }
  });
}

function resetUserForm() {
  userForm.reset();
  userStatusInput.value = "active";
  userRoleInput.value = managedRole;
  editingUserId = null;
  userFormTitle.textContent = "Add a user";
  userSubmit.textContent = "Add user";
  userCancel.hidden = true;
}

function editUser(user) {
  editingUserId = user.id;
  userNameInput.value = user.name;
  userEmailInput.value = user.email;
  if (userPhoneInput) userPhoneInput.value = user.phone ?? "";
  userRoleInput.value = user.role;
  userStatusInput.value = user.status;
  userFormTitle.textContent = "Edit user";
  userSubmit.textContent = "Save user";
  userCancel.hidden = false;
  announceUserMessage(`Editing ${user.name}.`);
  userDialog.showModal();
  userNameInput.focus();
}

userForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const name = userNameInput.value.trim();
  const email = userEmailInput.value.trim().toLowerCase();
  const phone = userPhoneInput?.value.trim();
  const role = managedRole;
  const status = userStatusInput.value;
  const profileFields = userPhoneInput ? { phone } : {};

  if (!name || !userEmailInput.checkValidity()) {
    announceUserMessage("Enter a name and a valid email address.", true);
    return;
  }

  const duplicate = users.some((user) =>
    user.email.toLowerCase() === email && user.id !== editingUserId,
  );
  if (duplicate) {
    announceUserMessage("A user with that email address already exists.", true);
    userEmailInput.focus();
    return;
  }

  const updatedUsers = editingUserId
    ? users.map((user) => user.id === editingUserId
      && user.role === managedRole
      ? { ...user, name, email, role, status, ...profileFields }
      : user)
    : [...users, { id: crypto.randomUUID(), name, email, role, status, createdAt: new Date().toISOString(), ...profileFields }];

  if (saveUsers(updatedUsers)) {
    announceUserMessage(editingUserId ? "User updated." : "User added.");
    resetUserForm();
    userDialog.close();
  }
});

userList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const user = users.find((item) =>
    item.id === button.dataset.userId && item.role === managedRole,
  );
  if (!user) return;

  if (button.dataset.action === "edit") {
    editUser(user);
    return;
  }

  if (button.dataset.action === "delete" && window.confirm(`Delete ${user.name}?`)) {
    const updatedUsers = users.filter((item) => item.id !== user.id);
    if (saveUsers(updatedUsers)) {
      if (editingUserId === user.id) resetUserForm();
      announceUserMessage("User deleted.");
    }
  }
});

userList.addEventListener("click", (event) => {
  if (event.target.closest("a, button")) return;

  const row = event.target.closest("tr[data-user-id]");
  if (!row) return;

  const user = users.find((item) =>
    item.id === row.dataset.userId && item.role === managedRole,
  );
  if (!user) return;

  if (user.role === "client") {
    try {
      sessionStorage.setItem("curious.selected-client", JSON.stringify(user));
      sessionStorage.setItem("curious.selected-client-id", user.id);
    } catch {}
  }
  const profilePage = user.role === "client" ? "client-profile.html" : "user-profile.html";
  window.location.href = `${profilePage}?id=${encodeURIComponent(user.id)}`;
});

userCancel.addEventListener("click", () => {
  userDialog.close();
  announceUserMessage("Edit cancelled.");
});

userAdd.addEventListener("click", () => {
  resetUserForm();
  announceUserMessage("");
  userDialog.showModal();
  userNameInput.focus();
});

userDialogClose.addEventListener("click", () => userDialog.close());
userDialog.addEventListener("close", resetUserForm);
userSearch.addEventListener("input", renderUsers);

initializeClientStatusFilter();
if (loadUsers()) {
  renderUsers();
  const editId = new URLSearchParams(window.location.search).get("edit");
  if (editId) {
    const user = users.find((item) => item.id === editId && item.role === managedRole);
    if (user) editUser(user);
    else announceUserMessage("The user to edit could not be found.", true);
  }
}
