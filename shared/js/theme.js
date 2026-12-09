const Theme = (() => {
  const KEY = "mini-games-theme";

  function current() {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }

  function colors() {
    const styles = getComputedStyle(document.documentElement);
    const read = (name, fallback) =>
      (styles.getPropertyValue(name) || fallback).trim() || fallback;
    return {
      bg: read("--bg", "#ffffff"),
      bgSubtle: read("--bg-subtle", "#f6f7f8"),
      ink: read("--ink", "#1a1a1b"),
      onInk: read("--on-ink", "#ffffff"),
      muted: read("--muted", "#787c7e"),
      line: read("--line", "#d3d6da"),
      lineStrong: read("--line-strong", "#878a8c"),
      win: read("--win", "#6aaa64"),
      lose: read("--lose", "#c9b458"),
      danger: read("--danger", "#c94c4c"),
      red: read("--red", "#c94c4c"),
      cardFace: read("--card-face", "#ffffff"),
      cardBack: read("--card-back", "#1a1a1b"),
    };
  }

  function apply(theme) {
    const next = theme === "dark" ? "dark" : "light";
    if (next === "dark") document.documentElement.dataset.theme = "dark";
    else delete document.documentElement.dataset.theme;
    try {
      localStorage.setItem(KEY, next);
    } catch {
      /* ignore */
    }
    syncControls();
    document.dispatchEvent(
      new CustomEvent("themechange", { detail: { theme: next, colors: colors() } })
    );
  }

  function toggle() {
    apply(current() === "dark" ? "light" : "dark");
  }

  function syncControls() {
    const dark = current() === "dark";
    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.setAttribute("aria-pressed", dark ? "true" : "false");
      btn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
      btn.title = dark ? "Light mode" : "Dark mode";
      btn.dataset.theme = dark ? "dark" : "light";
    });
  }

  function boot() {
    let saved = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      saved = null;
    }
    if (saved === "dark" || saved === "light") apply(saved);
    else apply("light");

    document.querySelectorAll("[data-theme-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggle());
    });
    syncControls();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  return { current, colors, apply, toggle };
})();
