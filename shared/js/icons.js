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
    baccarat: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.2 3.4h7.6c.8 0 1.4.6 1.4 1.4v11.4H14.6V5.2H7.2z"/>
        <path d="M4.4 6.2h8.4c.8 0 1.4.6 1.4 1.4v11c0 .8-.6 1.4-1.4 1.4H4.4c-.8 0-1.4-.6-1.4-1.4v-11c0-.8.6-1.4 1.4-1.4z"/>
        <circle cx="8.6" cy="12.8" r="1.5"/>
      </svg>`,
    craps: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.4 3.4h8.2v8.2H3.4z"/>
        <path d="M12.4 12.4h8.2v8.2h-8.2z"/>
        <circle cx="5.8" cy="5.8" r="1.05"/>
        <circle cx="9.2" cy="9.2" r="1.05"/>
        <circle cx="14.8" cy="14.8" r="1.05"/>
        <circle cx="18.2" cy="14.8" r="1.05"/>
        <circle cx="14.8" cy="18.2" r="1.05"/>
        <circle cx="18.2" cy="18.2" r="1.05"/>
      </svg>`,
    rps: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6.2" cy="12" r="3.1"/>
        <path d="M11.2 8.2h7.2v7.6h-7.2z"/>
        <path d="M10.4 7.4 14.8 3.8 19.4 7.4 14.8 11z"/>
      </svg>`,
    yahtzee: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3.2 3.2h7.2v7.2H3.2z"/>
        <path d="M13.6 3.2h7.2v7.2h-7.2z"/>
        <path d="M3.2 13.6h7.2v7.2H3.2z"/>
        <path d="M13.6 13.6h7.2v7.2h-7.2z"/>
        <circle cx="6.8" cy="6.8" r="1.1"/>
        <circle cx="17.2" cy="5.6" r="0.95"/>
        <circle cx="17.2" cy="8" r="0.95"/>
        <circle cx="5.4" cy="17.2" r="0.95"/>
        <circle cx="8.2" cy="17.2" r="0.95"/>
        <circle cx="15.8" cy="15.8" r="0.9"/>
        <circle cx="18.6" cy="15.8" r="0.9"/>
        <circle cx="15.8" cy="18.6" r="0.9"/>
        <circle cx="18.6" cy="18.6" r="0.9"/>
      </svg>`,
    stoplight: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill-rule="evenodd" d="M12 2.6a9.4 9.4 0 1 0 0 18.8 9.4 9.4 0 0 0 0-18.8zm0 2.2a7.2 7.2 0 1 0 0 14.4 7.2 7.2 0 0 0 0-14.4z"/>
        <circle cx="12" cy="4.9" r="1.35"/>
        <circle cx="17.4" cy="8.2" r="1.15"/>
        <circle cx="17.4" cy="15.8" r="1.15"/>
        <circle cx="12" cy="19.1" r="1.15"/>
        <circle cx="6.6" cy="15.8" r="1.15"/>
        <circle cx="6.6" cy="8.2" r="1.15"/>
      </svg>`,
    skeeball: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.4 19.4 7.6 6.2h8.8l3.2 13.2z"/>
        <path fill-rule="evenodd" d="M12 5.8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 1.7a2.3 2.3 0 1 0 0 4.6 2.3 2.3 0 0 0 0-4.6z"/>
        <circle cx="12" cy="9.8" r="1.15"/>
      </svg>`,
    stacker: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.2 18.8h9.6v2.4H7.2z"/>
        <path d="M8.4 14.8h7.2v2.4H8.4z"/>
        <path d="M9.6 10.8h4.8v2.4H9.6z"/>
        <path d="M10.8 6.8h2.4v2.4h-2.4z"/>
        <path d="M10.2 3.2h3.6v2.2h-3.6z"/>
      </svg>`,
    limbo: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 17.5h16v2H4z"/>
        <path d="M5.2 15.2 12 4.5l6.8 10.7z"/>
      </svg>`,
    mines: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4.2 4.2h6.2v6.2H4.2z"/>
        <path d="M13.6 4.2h6.2v6.2h-6.2z"/>
        <path d="M4.2 13.6h6.2v6.2H4.2z"/>
        <path d="M13.6 13.6h6.2v6.2h-6.2z"/>
        <circle cx="16.7" cy="16.7" r="1.5"/>
      </svg>`,
    hilo: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 4.5h5.2v15H7z"/>
        <path d="M12.8 4.5H18v15h-5.2z"/>
        <path d="M8.4 9.2h2.4v1.4H8.4z"/>
        <path d="M14.2 13.4h2.4v1.4h-2.4z"/>
      </svg>`,
    wheel: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill-rule="evenodd" d="M12 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 0 0 0-19.2zm0 2.2a7.4 7.4 0 1 0 0 14.8 7.4 7.4 0 0 0 0-14.8z"/>
        <path d="M12 4.2 13.3 12 12 19.8 10.7 12z"/>
        <circle cx="12" cy="12" r="1.8"/>
      </svg>`,
    dice: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 4h16v16H4z"/>
        <circle cx="8.2" cy="8.2" r="1.3"/>
        <circle cx="15.8" cy="8.2" r="1.3"/>
        <circle cx="12" cy="12" r="1.3"/>
        <circle cx="8.2" cy="15.8" r="1.3"/>
        <circle cx="15.8" cy="15.8" r="1.3"/>
      </svg>`,
    chicken: `
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 16.5h14v2.2H5z"/>
        <path d="M8.2 7.2c0-2 1.5-3.5 3.4-3.5 1.4 0 2.5.7 3.1 1.7L17 4.8v3.2l-1.6.6c.2.5.3 1 .3 1.6 0 2.4-1.8 4.2-4.1 4.2S7.5 12.6 7.5 10.2c0-1 .3-1.9.9-2.6z"/>
        <circle cx="12.2" cy="8.6" r="0.7"/>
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
