/**
 * Exit-intent double-or-nothing based on today's P&L.
 * Up: double today's winnings or lose them.
 * Down: wipe today's losses or double the debt.
 * Even: risk half the stack.
 */
const ExitGamble = (() => {
  const SEEN_KEY = "mini-games-exit-gamble-seen";
  const MIN_STAKE = 10;
  const ARM_MS = 2500;

  let armed = false;
  let open = false;
  let resolving = false;
  let root = null;

  function seen() {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  }

  function markSeen() {
    sessionStorage.setItem(SEEN_KEY, "1");
  }

  function hasPlayed() {
    const p = Bankroll.profile();
    return p.wins + p.losses > 0 || Bankroll.dayNet() !== 0;
  }

  function offer() {
    if (typeof Bankroll === "undefined") return null;
    if (!hasPlayed()) return null;
    const chips = Bankroll.get();
    const day = Bankroll.dayNet();
    const absDay = Math.abs(day);

    if (day > 0) {
      const stake = Math.min(day, chips);
      if (stake < MIN_STAKE || !Bankroll.canBet(stake)) return null;
      return {
        mode: "up",
        stake,
        title: "One last hand?",
        body: `You're up ${Bankroll.fmt(stake)} today. Double those winnings—or lose them all.`,
        accept: "Double or nothing",
        winCopy: (s) => `Doubled. +${Bankroll.fmt(s)} chips.`,
        loseCopy: (s) => `Busted the streak. −${Bankroll.fmt(s)} chips.`,
      };
    }

    if (day < 0) {
      const stake = Math.min(absDay, chips);
      if (stake < MIN_STAKE || !Bankroll.canBet(stake)) return null;
      return {
        mode: "down",
        stake,
        title: "Clear the slate?",
        body: `You're down ${Bankroll.fmt(stake)} today. Flip to wipe it—or lose that much again.`,
        accept: "Gamble the debt",
        winCopy: (s) => `Clean slate. Recovered ${Bankroll.fmt(s)}.`,
        loseCopy: (s) => `Deeper hole. −${Bankroll.fmt(s)} more.`,
      };
    }

    const stake = Math.floor(chips / 2);
    if (stake < MIN_STAKE || !Bankroll.canBet(stake)) return null;
    return {
      mode: "flat",
      stake,
      title: "Feeling lucky?",
      body: `Break even today. Risk half your stack (${Bankroll.fmt(stake)}) to double it—or lose it.`,
      accept: "Double or nothing",
      winCopy: (s) => `Paid. +${Bankroll.fmt(s)} chips.`,
      loseCopy: (s) => `Gone. −${Bankroll.fmt(s)} chips.`,
    };
  }

  function ensureRoot() {
    if (root) return root;
    root = document.createElement("div");
    root.className = "exit-gamble";
    root.hidden = true;
    root.innerHTML = `
      <div class="exit-gamble-backdrop" data-exit-dismiss tabindex="-1"></div>
      <div class="exit-gamble-panel" role="dialog" aria-modal="true" aria-labelledby="exit-gamble-title">
        <p class="exit-gamble-eyebrow">Leaving so soon?</p>
        <h2 id="exit-gamble-title"></h2>
        <p class="exit-gamble-body"></p>
        <p class="exit-gamble-result" hidden></p>
        <div class="exit-gamble-actions">
          <button type="button" class="exit-gamble-accept"></button>
          <button type="button" class="exit-gamble-decline" data-exit-dismiss>No thanks</button>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    root.addEventListener("click", (e) => {
      if (e.target.closest("[data-exit-dismiss]")) dismiss();
    });
    root.querySelector(".exit-gamble-accept").addEventListener("click", () => play());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && open && !resolving) dismiss();
    });
    return root;
  }

  function show() {
    if (open || seen() || !armed) return;
    const deal = offer();
    if (!deal) return;

    markSeen();
    const el = ensureRoot();
    el.dataset.mode = deal.mode;
    el.querySelector("#exit-gamble-title").textContent = deal.title;
    el.querySelector(".exit-gamble-body").textContent = deal.body;
    el.querySelector(".exit-gamble-body").hidden = false;
    const result = el.querySelector(".exit-gamble-result");
    result.hidden = true;
    result.textContent = "";
    result.classList.remove("win", "lose");
    const accept = el.querySelector(".exit-gamble-accept");
    accept.textContent = deal.accept;
    accept.disabled = false;
    el.querySelector(".exit-gamble-decline").disabled = false;
    el.querySelector(".exit-gamble-actions").hidden = false;
    el._deal = deal;
    el.hidden = false;
    open = true;
    requestAnimationFrame(() => el.classList.add("is-open"));
    accept.focus();
  }

  function closeShell() {
    if (!root) return;
    root.classList.remove("is-open");
    window.setTimeout(() => {
      if (root) root.hidden = true;
      open = false;
      resolving = false;
    }, 180);
  }

  function dismiss() {
    if (!open || resolving) return;
    closeShell();
  }

  function play() {
    if (!open || resolving || !root || !root._deal) return;
    const deal = root._deal;
    if (!Bankroll.canBet(deal.stake)) {
      dismiss();
      return;
    }

    resolving = true;
    const accept = root.querySelector(".exit-gamble-accept");
    const decline = root.querySelector(".exit-gamble-decline");
    accept.disabled = true;
    decline.disabled = true;
    accept.textContent = "Flipping…";

    window.setTimeout(() => {
      const won = Math.random() < 0.5;
      if (won) {
        Bankroll.payout(deal.stake);
        Bankroll.outcome("win");
      } else {
        Bankroll.bet(deal.stake);
        Bankroll.outcome("lose");
      }

      root.querySelector(".exit-gamble-body").hidden = true;
      const result = root.querySelector(".exit-gamble-result");
      result.hidden = false;
      result.classList.add(won ? "win" : "lose");
      result.textContent = won ? deal.winCopy(deal.stake) : deal.loseCopy(deal.stake);
      root.querySelector(".exit-gamble-actions").hidden = true;

      window.setTimeout(closeShell, 1600);
    }, 650);
  }

  function onLeave(e) {
    if (e.relatedTarget != null) return;
    show();
  }

  function boot() {
    ensureRoot();
    window.setTimeout(() => {
      armed = true;
    }, ARM_MS);
    document.documentElement.addEventListener("mouseleave", onLeave);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  return { show, dismiss, offer };
})();
