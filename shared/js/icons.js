(() => {
  // Compact 24×24 marks, shared optical weight, single-color fill.
  const ICONS = {
    blackjack: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.2C8.2 6.8 4.8 10 4.8 13.6a4.4 4.4 0 0 0 6.3 4V21h1.8v-3.4a4.4 4.4 0 0 0 6.3-4c0-3.6-3.4-6.8-7.2-11.4z"/>
      </svg>`,
    poker: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2 19.2 12 12 20.8 4.8 12z"/>
      </svg>`,
    roulette: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill-rule="evenodd" d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 2a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z"/>
        <circle cx="12" cy="12" r="2.1"/>
        <circle cx="12" cy="5.6" r="1.15"/>
        <circle cx="17.5" cy="9.2" r="1.15"/>
        <circle cx="15.8" cy="15.8" r="1.15"/>
        <circle cx="8.2" cy="15.8" r="1.15"/>
        <circle cx="6.5" cy="9.2" r="1.15"/>
      </svg>`,
    crash: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.4 18.4 9.2 10l3.5 3.7 4.6-6.6H14V5h6.2v6.2h-1.8V8.6l-5.4 7.7-3.5-3.7-4.3 6.2z"/>
      </svg>`,
    plinko: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="4.4" r="1.55"/>
        <circle cx="8.6" cy="8.2" r="1.4"/>
        <circle cx="15.4" cy="8.2" r="1.4"/>
        <circle cx="6.2" cy="12" r="1.4"/>
        <circle cx="12" cy="12" r="1.4"/>
        <circle cx="17.8" cy="12" r="1.4"/>
        <circle cx="8.6" cy="15.8" r="1.4"/>
        <circle cx="15.4" cy="15.8" r="1.4"/>
        <circle cx="12" cy="19.8" r="1.7"/>
      </svg>`,
    coinflip: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8zm0 2.3a7.1 7.1 0 1 0 0 14.2 7.1 7.1 0 0 0 0-14.2z"/>
        <circle cx="12" cy="12" r="2.6"/>
      </svg>`,
    overunder: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.8 17.8 9.2H6.2z"/>
        <path d="M6.2 14.8h11.6L12 21.2z"/>
      </svg>`,
    war: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 3.4h9.4c.8 0 1.4.6 1.4 1.4v12.6h-2V5.2H9z"/>
        <path d="M4.2 5.6h10.2c.8 0 1.4.6 1.4 1.4v12.2c0 .8-.6 1.4-1.4 1.4H4.2c-.8 0-1.4-.6-1.4-1.4V7c0-.8.6-1.4 1.4-1.4z"/>
      </svg>`,
    rush: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13.2 2.5 6.4 12.8h4.2l-1.2 8.7 8.2-12.1h-4.3l2.1-6.9z"/>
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
