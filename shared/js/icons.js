(() => {
  const ICONS = {
    blackjack: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.8c-3.2 3.9-7 7.1-7 11.2a4.8 4.8 0 0 0 7 4.3 4.8 4.8 0 0 0 7-4.3c0-4.1-3.8-7.3-7-11.2z"/>
        <path d="M10.2 18.2h3.6l-.7 3.2h-2.2z"/>
      </svg>`,
    poker: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2 18.4 12 12 20.8 5.6 12z"/>
      </svg>`,
    roulette: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 2.2a7.3 7.3 0 1 1 0 14.6 7.3 7.3 0 0 1 0-14.6z"/>
        <path d="M11.1 3.8h1.8v3.4h-1.8zM11.1 16.8h1.8v3.4h-1.8zM3.8 11.1h3.4v1.8H3.8zM16.8 11.1h3.4v1.8h-3.4z"/>
        <circle cx="12" cy="12" r="2.4"/>
      </svg>`,
    crash: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.5 18.5c3.5-1.4 5.8-6 8-9.1 1.7-2.4 3.5-4 6-4.8l.4 1.9c-1.9.6-3.3 1.9-4.8 4-2.1 2.9-4.1 6.8-6.8 8.2l-2.8-.2z"/>
        <path d="M15.2 4.2h5.1v5.1h-1.9V7.5l-4.2 4.2-1.3-1.3 4.2-4.2h-1.9z"/>
      </svg>`,
    plinko: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="4.2" r="1.7"/>
        <circle cx="8.2" cy="8.4" r="1.45"/>
        <circle cx="15.8" cy="8.4" r="1.45"/>
        <circle cx="5.6" cy="12.6" r="1.45"/>
        <circle cx="12" cy="12.6" r="1.45"/>
        <circle cx="18.4" cy="12.6" r="1.45"/>
        <circle cx="8.2" cy="16.8" r="1.45"/>
        <circle cx="15.8" cy="16.8" r="1.45"/>
        <circle cx="12" cy="20.5" r="1.8"/>
      </svg>`,
    coinflip: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 2.4a7.1 7.1 0 1 1 0 14.2 7.1 7.1 0 0 1 0-14.2z"/>
        <path d="M11.1 7.2h1.8v9.6h-1.8z"/>
        <path d="M9 9.2c.6-.9 1.4-1.4 2.5-1.4 1.5 0 2.5.9 2.5 2.1 0 1.9-2.5 2-2.5 3.4h-1.7c0-2.1 2.4-2.2 2.4-3.5 0-.5-.4-.9-1-.9-.6 0-1 .3-1.2.8z"/>
      </svg>`,
    overunder: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 3.5h7v7H4zm9 10h7v7h-7z"/>
        <path d="M14 5h5v1.8h-3.2V12H14zm-9 12.5V14h1.8v3.7H11v1.8z"/>
      </svg>`,
    war: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5.5 3.8h7.2c.8 0 1.4.6 1.4 1.4v13.4l-5-2.5-5 2.5V5.2c0-.8.6-1.4 1.4-1.4z"/>
        <path d="M11.2 5.6h6.6c.8 0 1.4.6 1.4 1.4v13.2l-3.3-1.6V7.4h-4.7z"/>
      </svg>`,
    rush: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.5 19V5h2.6l1.4 4.6L12 5h2.4l-2.5 6.8L14.8 19h-2.7l-1.3-4.2-1.4 4.2z"/>
        <path d="M16 7.5h5v2h-3v1.2h2.7v2H18V15h3.2v2H16z"/>
      </svg>`,
  };

  function mount(el) {
    const name = el.dataset.icon;
    const svg = ICONS[name];
    if (!svg) return;
    el.classList.add("game-icon", `game-icon--${name}`);
    el.setAttribute("aria-hidden", "true");
    el.innerHTML = svg.trim();
  }

  function paint() {
    document.querySelectorAll("[data-icon]").forEach(mount);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", paint);
  } else {
    paint();
  }
})();
