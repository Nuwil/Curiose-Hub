const ROLES = { ADMIN: "admin", CLIENT: "client" };

// DEMO ONLY: replace with a real backend login
const DEMO_USERS = [
  { email: "admin@curious.com",  password: "admin123",  name: "Ada Admin",   role: ROLES.ADMIN },
  { email: "client@curious.com", password: "client123", name: "Cleo Client", role: ROLES.CLIENT },
];

// Shared by the settings form (live checklist) and Auth.changePassword (enforcement)
const PASSWORD_RULES = [
  { label: "At least 8 characters",            test: (p) => p.length >= 8 },
  { label: "Upper and lowercase letters",      test: (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { label: "At least one number",              test: (p) => /\d/.test(p) },
  { label: "At least one symbol (e.g. ! @ #)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

// document.addEventListener("DOMContentLoaded", ( => {
//   const user = Auth.user();
//   document.getElementById
// }))

const Auth = {
  KEY: "curious.user",
  PW_KEY: "curious.passwords", // DEMO ONLY: changed passwords, keyed by email
  PROFILE_KEY: "curious.profiles",

  _savedPasswords() {
    try { return JSON.parse(localStorage.getItem(this.PW_KEY)) ?? {}; } catch { return {}; }
  },

  _passwordFor(email) {
    return this._savedPasswords()[email] ?? DEMO_USERS.find(u => u.email === email)?.password;
  },

  _savedProfiles() {
    try { return JSON.parse(localStorage.getItem(this.PROFILE_KEY)) ?? {}; } catch { return {}; }
  },

  login(email, password) {
    const found = DEMO_USERS.find(u => u.email === email);
    if (!found || this._passwordFor(email) !== password) return null;
    const { password: _, ...user } = found;          // never store the password
    const profile = this._savedProfiles()[email];
    if (profile) Object.assign(user, profile);
    sessionStorage.setItem(this.KEY, JSON.stringify(user));
    return user;
  },

  updateProfile(updates) {
    const user = this.user();
    if (!user) return { ok: false, error: "You are not logged in." };

    const saved = this._savedProfiles();
    saved[user.email] = {
      ...(saved[user.email] ?? {}),
      ...(typeof updates.name === "string" ? { name: updates.name } : {}),
      ...(typeof updates.email === "string" ? { email: updates.email } : {}),
    };

    try { localStorage.setItem(this.PROFILE_KEY, JSON.stringify(saved)); }
    catch { return { ok: false, error: "Couldn't save. Storage is blocked in this browser." }; }

    if (typeof updates.email === "string" && updates.email !== user.email) {
      const passwords = this._savedPasswords();
      if (passwords[user.email]) {
        passwords[updates.email] = passwords[user.email];
        delete passwords[user.email];
        localStorage.setItem(this.PW_KEY, JSON.stringify(passwords));
      }
    }

    const updated = { ...user, ...updates };
    sessionStorage.setItem(this.KEY, JSON.stringify(updated));
    return { ok: true, user: updated };
  },

  logout() {
    sessionStorage.removeItem(this.KEY);
    sessionStorage.removeItem("curiose.zoho.session");
    location.replace("/components/pages/hub/login.html");
  },

  user() {
    try { return JSON.parse(sessionStorage.getItem(this.KEY)); } catch { return null; }
  },

  can(roles) {                                      // no roles = everyone logged in
    const u = this.user();
    return !!u && (!roles || roles.includes(u.role));
  },

  changePassword(current, next) {
    const user = this.user();
    if (!user) return { ok: false, error: "You are not logged in." };
    if (this._passwordFor(user.email) !== current) return { ok: false, error: "Current password is incorrect." };
    if (current === next) return { ok: false, error: "New password must be different from the current one." };
    const failed = PASSWORD_RULES.find(rule => !rule.test(next));
    if (failed) return { ok: false, error: `New password needs: ${failed.label.toLowerCase()}.` };

    const saved = this._savedPasswords();
    saved[user.email] = next;
    try { localStorage.setItem(this.PW_KEY, JSON.stringify(saved)); }
    catch { return { ok: false, error: "Couldn't save. Storage is blocked in this browser." }; }
    return { ok: true };
  },

  guard() {
    if (!this.user()) return location.replace("/components/pages/hub/login.html");
    const allowed = document.body.dataset.roles?.split(",").map(r => r.trim());
    if (allowed && !this.can(allowed)) location.replace("dashboard.html");
  },
};

if (!document.body.hasAttribute("data-public")) Auth.guard();