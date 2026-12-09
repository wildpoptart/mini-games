const Bankroll = (() => {
  const KEY = "mini-games-profile";
  const LEGACY = "mini-games-bankroll";
  const START = 1000;
  const LOAN = 1000;

  function defaults() {
    return {
      name: "",
      chips: START,
      wins: 0,
      losses: 0,
      loans: 0,
      totalMoney: START,
    };
  }

  function read() {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        const base = defaults();
        return {
          name: typeof parsed.name === "string" ? parsed.name.slice(0, 24) : "",
          chips: num(parsed.chips, base.chips),
          wins: num(parsed.wins, 0),
          losses: num(parsed.losses, 0),
          loans: num(parsed.loans, 0),
          totalMoney: num(parsed.totalMoney, Math.max(base.chips, num(parsed.chips, base.chips))),
        };
      } catch {
        /* fall through */
      }
    }

    const legacy = localStorage.getItem(LEGACY);
    if (legacy != null) {
      const chips = num(legacy, START);
      const profile = { ...defaults(), chips, totalMoney: chips };
      write(profile);
      localStorage.removeItem(LEGACY);
      return profile;
    }

    return defaults();
  }

  function num(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  }

  function write(profile) {
    const next = {
      ...defaults(),
      ...profile,
      chips: Math.max(0, Math.floor(profile.chips)),
      wins: Math.max(0, Math.floor(profile.wins)),
      losses: Math.max(0, Math.floor(profile.losses)),
      loans: Math.max(0, Math.floor(profile.loans)),
      totalMoney: Math.max(0, Math.floor(profile.totalMoney)),
      name: String(profile.name || "").slice(0, 24),
    };
    next.totalMoney = Math.max(next.totalMoney, next.chips);
    localStorage.setItem(KEY, JSON.stringify(next));
    paint();
    return next;
  }

  function update(patch) {
    return write({ ...read(), ...patch });
  }

  function get() {
    return read().chips;
  }

  function profile() {
    return read();
  }

  function canBet(amount) {
    return amount > 0 && amount <= read().chips;
  }

  function bet(amount) {
    if (!canBet(amount)) return false;
    const p = read();
    write({ ...p, chips: p.chips - amount });
    return true;
  }

  function payout(amount) {
    const p = read();
    const add = Math.max(0, Math.floor(amount));
    write({ ...p, chips: p.chips + add });
  }

  function outcome(kind) {
    const p = read();
    if (kind === "win") write({ ...p, wins: p.wins + 1 });
    else if (kind === "lose") write({ ...p, losses: p.losses + 1 });
  }

  function loan() {
    const p = read();
    write({
      ...p,
      chips: p.chips + LOAN,
      loans: p.loans + 1,
    });
  }

  /** @deprecated use loan() */
  function reset() {
    loan();
  }

  function setName(name) {
    update({ name: String(name || "").trim().slice(0, 24) });
  }

  function paint() {
    const p = read();
    document.querySelectorAll("[data-bank]").forEach((el) => {
      el.textContent = p.chips.toLocaleString();
    });
    document.querySelectorAll("[data-wins]").forEach((el) => {
      el.textContent = p.wins.toLocaleString();
    });
    document.querySelectorAll("[data-losses]").forEach((el) => {
      el.textContent = p.losses.toLocaleString();
    });
    document.querySelectorAll("[data-total-money]").forEach((el) => {
      el.textContent = p.totalMoney.toLocaleString();
    });
    document.querySelectorAll("[data-loans]").forEach((el) => {
      el.textContent = p.loans.toLocaleString();
    });
    document.querySelectorAll("[data-profile-name]").forEach((el) => {
      if (el.tagName === "INPUT") {
        if (document.activeElement !== el) el.value = p.name;
      } else {
        el.textContent = p.name || "Player";
      }
    });
  }

  document.addEventListener("DOMContentLoaded", paint);

  return {
    get,
    profile,
    canBet,
    bet,
    payout,
    outcome,
    loan,
    reset,
    setName,
    paint,
    START,
    LOAN,
  };
})();
