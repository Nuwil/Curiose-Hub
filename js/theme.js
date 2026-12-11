// Load WITHOUT defer, before the stylesheet, so the theme is set before first paint (no flash).
const Theme = {
  KEY: "curious.theme",
  OPTIONS: ["light", "dark", "system"],
  media: matchMedia("(prefers-color-scheme: dark)"),

  get() {
    try {
      const value = localStorage.getItem(this.KEY);
      return this.OPTIONS.includes(value) ? value : "system";
    } catch { return "system"; }
  },

  set(choice) {
    try { localStorage.setItem(this.KEY, choice); } catch {}
    this.apply();
  },

  resolved() {
    const choice = this.get();
    return choice === "system" ? (this.media.matches ? "dark" : "light") : choice;
  },

  // Browser UI (mobile address bar, PWA title bar) matches the page background.
  THEME_COLORS: { light: "#FFF9F0", dark: "#0E1411" },

  apply() {
    const theme = this.resolved();
    document.documentElement.dataset.theme = theme;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.append(meta);
    }
    meta.content = this.THEME_COLORS[theme];
  },
};

Theme.apply();
Theme.media.addEventListener("change", () => Theme.apply());               // OS theme changed
addEventListener("storage", (e) => { if (e.key === Theme.KEY) Theme.apply(); }); // other tabs
