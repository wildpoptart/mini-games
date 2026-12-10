const Bankroll = (() => {
  const KEY = "mini-games-profile";
  const LEGACY = "mini-games-bankroll";
  const SESSION_KEY = "mini-games-session-pnl";
  const DAY_KEY = "mini-games-day-pnl";
  const START = 1000;
  const LOAN = 1000;
  const REPAY_COST = 1000;
  /** Flat loan-mark penalty on bankruptcy, on top of 3× debt marks. */
  const BANKRUPTCY_FLAT = 5;
  const BANKRUPTCY_MULT = 3;
  const GAMES = [
    "blackjack",
    "poker",
    "roulette",
    "crash",
    "plinko",
    "coinflip",
    "overunder",
    "war",
    "rush",
    "baccarat",
    "craps",
    "rps",
    "yahtzee",
    "stoplight",
    "skeeball",
    "stacker",
    "limbo",
    "mines",
    "hilo",
    "wheel",
    "dice",
    "chicken",
  ];

  function defaults() {
    return {
      name: "",
      chips: START,
      debt: 0,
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
          debt: num(parsed.debt, 0),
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

  function netOf(p) {
    return Math.trunc(p.chips) - Math.trunc(p.debt);
  }

  /** Compact chip display so tight UI doesn't overflow (10K, 1.2M, 3B…). */
  function fmt(n) {
    const value = Math.trunc(Number(n) || 0);
    const sign = value < 0 ? "-" : "";
    const abs = Math.abs(value);
    if (abs < 10_000) return sign + abs.toLocaleString("en-US");
    const units = [
      [1_000_000_000_000, "T"],
      [1_000_000_000, "B"],
      [1_000_000, "M"],
      [1_000, "K"],
    ];
    for (const [div, suffix] of units) {
      if (abs >= div) {
        const scaled = abs / div;
        const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
        let body = scaled.toFixed(digits);
        body = body.replace(/\.0+$/, "").replace(/(\.\d)0$/, "$1");
        return sign + body + suffix;
      }
    }
    return sign + abs.toLocaleString("en-US");
  }

  function fmtFull(n) {
    return Math.trunc(Number(n) || 0).toLocaleString("en-US");
  }

  function fmtPnl(n) {
    const value = Math.trunc(Number(n) || 0);
    if (value === 0) return "Even";
    return (value > 0 ? "+" : "−") + fmt(Math.abs(value));
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function detectGame() {
    const match = location.pathname.match(
      new RegExp(`/(${GAMES.join("|")})(?:/|$|\\.html)`, "i")
    );
    return match ? match[1].toLowerCase() : null;
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !GAMES.includes(parsed.game)) return null;
      return { game: parsed.game, net: Math.trunc(Number(parsed.net) || 0) };
    } catch {
      return null;
    }
  }

  function writeSession(session) {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ game: session.game, net: Math.trunc(session.net || 0) })
    );
  }

  function readDay() {
    const today = todayKey();
    try {
      const raw = localStorage.getItem(DAY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.date === today) {
          return {
            date: today,
            net: Math.trunc(Number(parsed.net) || 0),
            byGame:
              parsed.byGame && typeof parsed.byGame === "object" ? parsed.byGame : {},
          };
        }
      }
    } catch {
      /* reset */
    }
    return { date: today, net: 0, byGame: {} };
  }

  function writeDay(day) {
    localStorage.setItem(
      DAY_KEY,
      JSON.stringify({
        date: day.date,
        net: Math.trunc(day.net || 0),
        byGame: day.byGame || {},
      })
    );
  }

  function enterGame(gameId) {
    if (!GAMES.includes(gameId)) return;
    writeSession({ game: gameId, net: 0 });
    paintPnl();
  }

  function trackPnl(delta) {
    const change = Math.trunc(Number(delta) || 0);
    if (!change) return;

    const session = readSession();
    if (session) {
      session.net += change;
      writeSession(session);
    }

    const day = readDay();
    day.net += change;
    if (session) {
      day.byGame[session.game] = Math.trunc(Number(day.byGame[session.game]) || 0) + change;
    }
    writeDay(day);
  }

  function write(profile, opts = {}) {
    const prev = read();
    const next = {
      ...defaults(),
      ...profile,
      chips: Math.max(0, Math.floor(profile.chips)),
      debt: Math.max(0, Math.floor(profile.debt || 0)),
      wins: Math.max(0, Math.floor(profile.wins)),
      losses: Math.max(0, Math.floor(profile.losses)),
      loans: Math.max(0, Math.floor(profile.loans)),
      totalMoney: Math.max(0, Math.floor(profile.totalMoney)),
      name: String(profile.name || "").slice(0, 24),
    };
    next.totalMoney = Math.max(next.totalMoney, next.chips);
    localStorage.setItem(KEY, JSON.stringify(next));
    const chipDelta =
      opts.flashDelta != null ? opts.flashDelta : next.chips - prev.chips;
    paint({ chipDelta });
    return next;
  }

  function update(patch) {
    return write({ ...read(), ...patch });
  }

  function get() {
    return read().chips;
  }

  function debt() {
    return read().debt;
  }

  function net() {
    return netOf(read());
  }

  function profile() {
    return read();
  }

  function canBet(amount) {
    return amount > 0 && amount <= read().chips;
  }

  function canRepay() {
    const p = read();
    return p.loans > 0 && p.chips >= REPAY_COST;
  }

  function canBankrupt() {
    return netOf(read()) < 0;
  }

  function bankruptcyPenalty(debtAmount) {
    const marks = Math.max(1, Math.ceil(Math.max(0, debtAmount) / LOAN));
    return BANKRUPTCY_FLAT + marks * BANKRUPTCY_MULT;
  }

  function bet(amount) {
    if (!canBet(amount)) return false;
    const p = read();
    const stake = Math.floor(amount);
    trackPnl(-stake);
    write({ ...p, chips: p.chips - stake }, { flashDelta: -stake });
    return true;
  }

  function payout(amount) {
    const p = read();
    const add = Math.max(0, Math.floor(amount));
    if (add) trackPnl(add);
    write({ ...p, chips: p.chips + add }, { flashDelta: add });
  }

  function outcome(kind) {
    const p = read();
    if (kind === "win") write({ ...p, wins: p.wins + 1 }, { flashDelta: 0 });
    else if (kind === "lose") write({ ...p, losses: p.losses + 1 }, { flashDelta: 0 });
  }

  function loan() {
    const p = read();
    write(
      {
        ...p,
        chips: p.chips + LOAN,
        debt: p.debt + LOAN,
        loans: p.loans + 1,
      },
      { flashDelta: LOAN }
    );
    return true;
  }

  function repay() {
    if (!canRepay()) return false;
    const p = read();
    write(
      {
        ...p,
        chips: p.chips - REPAY_COST,
        debt: Math.max(0, p.debt - REPAY_COST),
        loans: p.loans - 1,
      },
      { flashDelta: -REPAY_COST }
    );
    return true;
  }

  function bankruptcy() {
    if (!canBankrupt()) return false;
    const p = read();
    const penalty = bankruptcyPenalty(p.debt);
    write(
      {
        ...p,
        chips: 0,
        debt: 0,
        loans: p.loans + penalty,
      },
      { flashDelta: -p.chips }
    );
    return true;
  }

  /** @deprecated use loan() */
  function reset() {
    loan();
  }

  function setName(name) {
    update({ name: String(name || "").trim().slice(0, 24) });
  }

  function flashBank(kind) {
    document.querySelectorAll(".site-header .bank [data-bank], .site-header .bank").forEach((el) => {
      const target = el.hasAttribute("data-bank") ? el : el.querySelector("[data-bank]") || el;
      target.classList.remove("bank-flash-win", "bank-flash-lose");
      void target.offsetWidth;
      target.classList.add(kind === "win" ? "bank-flash-win" : "bank-flash-lose");
    });
  }

  function paintPnl() {
    const game = detectGame();
    const session = readSession();
    const day = readDay();
    const value = game && session && session.game === game ? session.net : day.net;
    const label = game ? "Session" : "Today";

    document.querySelectorAll("[data-pnl]").forEach((el) => {
      el.textContent = `${label} ${fmtPnl(value)}`;
      el.title = `${label} ${fmtPnl(value)} (${fmtFull(value)})`;
      el.classList.remove("up", "down", "flat");
      el.classList.add(value > 0 ? "up" : value < 0 ? "down" : "flat");
      el.hidden = false;
    });

    document.querySelectorAll("[data-day-pnl]").forEach((el) => {
      el.textContent = fmtPnl(day.net);
      el.title = `Today ${fmtPnl(day.net)}`;
      el.classList.remove("up", "down", "flat");
      el.classList.add(day.net > 0 ? "up" : day.net < 0 ? "down" : "flat");
    });
  }

  function paintFinanceControls() {
    const p = read();
    const underwater = netOf(p) < 0;

    document.querySelectorAll("[data-repay-loan]").forEach((el) => {
      el.disabled = !canRepay();
    });
    document.querySelectorAll("[data-bankruptcy]").forEach((el) => {
      el.disabled = !underwater;
    });
    document.querySelectorAll("[data-finance-panel]").forEach((el) => {
      el.dataset.state = underwater ? "debt" : p.loans > 0 ? "loans" : "clear";
    });
  }

  function paint(opts = {}) {
    const p = read();
    const worth = netOf(p);

    document.querySelectorAll("[data-bank]").forEach((el) => {
      el.textContent = fmt(p.chips);
      el.title =
        p.debt > 0
          ? `${fmtFull(p.chips)} spendable · ${fmtFull(p.debt)} owed · net ${fmtFull(worth)}`
          : fmtFull(p.chips) + " chips";
      el.classList.toggle("bank-negative", worth < 0);
    });
    document.querySelectorAll("[data-debt]").forEach((el) => {
      el.textContent = fmt(p.debt);
      el.title = fmtFull(p.debt) + " owed";
      el.classList.toggle("down", p.debt > 0);
      el.classList.toggle("flat", p.debt <= 0);
    });
    document.querySelectorAll("[data-net]").forEach((el) => {
      el.textContent = worth < 0 ? "−" + fmt(Math.abs(worth)) : fmt(worth);
      el.title = `Net worth ${fmtFull(worth)}`;
      el.classList.remove("up", "down", "flat");
      el.classList.add(worth > 0 ? "up" : worth < 0 ? "down" : "flat");
    });
    document.querySelectorAll("[data-owed-line]").forEach((el) => {
      if (p.debt > 0) {
        el.hidden = false;
        el.textContent = worth < 0 ? `Net −${fmt(Math.abs(worth))}` : `Owe ${fmt(p.debt)}`;
        el.classList.toggle("down", worth < 0 || p.debt > 0);
      } else {
        el.hidden = true;
        el.textContent = "";
      }
    });
    document.querySelectorAll("[data-wins]").forEach((el) => {
      el.textContent = fmt(p.wins);
      el.title = fmtFull(p.wins);
    });
    document.querySelectorAll("[data-losses]").forEach((el) => {
      el.textContent = fmt(p.losses);
      el.title = fmtFull(p.losses);
    });
    document.querySelectorAll("[data-total-money]").forEach((el) => {
      el.textContent = fmt(p.totalMoney);
      el.title = fmtFull(p.totalMoney);
    });
    document.querySelectorAll("[data-loans]").forEach((el) => {
      el.textContent = fmt(p.loans);
      el.title = fmtFull(p.loans);
    });
    document.querySelectorAll("[data-profile-name]").forEach((el) => {
      if (el.tagName === "INPUT") {
        if (document.activeElement !== el) el.value = p.name;
      } else {
        el.textContent = p.name || "Player";
      }
    });
    document.querySelectorAll("[data-bankruptcy-cost]").forEach((el) => {
      const penalty = bankruptcyPenalty(p.debt);
      el.textContent = `+${fmt(penalty)} loan marks`;
    });

    paintPnl();
    paintFinanceControls();

    if (opts.chipDelta > 0) flashBank("win");
    else if (opts.chipDelta < 0) flashBank("lose");
  }

  function boot() {
    const game = detectGame();
    if (game) enterGame(game);
    else writeSession(null);
    paint();
  }

  document.addEventListener("DOMContentLoaded", boot);

  function dayNet() {
    return readDay().net;
  }

  return {
    get,
    debt,
    net,
    profile,
    canBet,
    canRepay,
    canBankrupt,
    bet,
    payout,
    outcome,
    loan,
    repay,
    bankruptcy,
    bankruptcyPenalty,
    reset,
    setName,
    paint,
    fmt,
    fmtFull,
    fmtPnl,
    enterGame,
    detectGame,
    dayNet,
    START,
    LOAN,
    REPAY_COST,
  };
})();
