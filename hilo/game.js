(() => {
  const RANKS = [
    { id: "2", v: 2 },
    { id: "3", v: 3 },
    { id: "4", v: 4 },
    { id: "5", v: 5 },
    { id: "6", v: 6 },
    { id: "7", v: 7 },
    { id: "8", v: 8 },
    { id: "9", v: 9 },
    { id: "10", v: 10 },
    { id: "J", v: 11 },
    { id: "Q", v: 12 },
    { id: "K", v: 13 },
    { id: "A", v: 14 },
  ];
  const SUITS = [
    { id: "s", symbol: "♠", color: "black" },
    { id: "h", symbol: "♥", color: "red" },
    { id: "d", symbol: "♦", color: "red" },
    { id: "c", symbol: "♣", color: "black" },
  ];
  const STEP = 1.12; // ~ house edge on 50/50 after ties skip

  let bet = 25;
  let stake = 0;
  let phase = "lobby";
  let current = null;
  let streak = 0;
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("hilo-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function drawCard() {
    const rank = RANKS[Math.floor(Math.random() * RANKS.length)];
    const suit = SUITS[Math.floor(Math.random() * SUITS.length)];
    return { rank: rank.id, v: rank.v, symbol: suit.symbol, color: suit.color };
  }

  function paintCard(el, card, ghost = false) {
    el.className = `hilo-card ${ghost ? "ghost" : card.color}`;
    if (!card) {
      el.textContent = ghost ? "?" : "—";
      return;
    }
    el.textContent = `${card.rank}${card.symbol}`;
  }

  function mult() {
    return Math.floor(Math.pow(STEP, streak) * 100) / 100;
  }

  function paintMeta() {
    $("streak").textContent = String(streak);
    $("mult").textContent = `${mult().toFixed(2)}×`;
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h === "W" || String(h).includes("×") ? "high" : "low"}`;
      pill.textContent = String(h);
      row.appendChild(pill);
    });
  }

  function setControls() {
    $("lobby-actions").classList.toggle("hidden", phase === "play");
    $("play-actions").classList.toggle("hidden", phase !== "play");
    betUI.setDisabled(phase === "play");
    $("higher").disabled = busy || phase !== "play";
    $("lower").disabled = busy || phase !== "play";
    $("cashout").disabled = busy || streak === 0 || phase !== "play";
  }

  function start() {
    if (phase === "play") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    stake = bet;
    streak = 0;
    current = drawCard();
    phase = "play";
    paintCard($("current-card"), current);
    paintCard($("next-card"), null, true);
    paintMeta();
    setStatus(`Call on ${current.rank}${current.symbol}`);
    setControls();
  }

  function call(dir) {
    if (phase !== "play" || !current || busy) return;
    busy = true;
    setControls();
    let next = drawCard();
    // Skip pure ties by redrawing a few times.
    for (let i = 0; i < 8 && next.v === current.v; i++) next = drawCard();
    paintCard($("next-card"), next);

    const higher = next.v > current.v;
    const lower = next.v < current.v;
    const win = (dir === "higher" && higher) || (dir === "lower" && lower);
    const tie = next.v === current.v;

    window.setTimeout(() => {
      busy = false;
      if (tie) {
        setStatus("Tie — draw again", "push");
        current = next;
        paintCard($("current-card"), current);
        paintCard($("next-card"), null, true);
        setControls();
        return;
      }
      if (!win) {
        phase = "done";
        Bankroll.outcome("lose");
        history.unshift("L");
        history = history.slice(0, 12);
        sessionStorage.setItem("hilo-history", JSON.stringify(history));
        paintHistory();
        setStatus(`${next.rank}${next.symbol} · wrong call`, "lose");
        stake = 0;
        streak = 0;
        paintMeta();
        setControls();
        return;
      }
      streak += 1;
      current = next;
      paintCard($("current-card"), current);
      paintCard($("next-card"), null, true);
      paintMeta();
      setStatus(`Nice · ${mult().toFixed(2)}×`, "win");
      setControls();
    }, 280);
  }

  function cashout() {
    if (phase !== "play" || streak === 0 || busy) return;
    const m = mult();
    const win = Math.floor(stake * m);
    Bankroll.payout(win);
    Bankroll.outcome("win");
    history.unshift(`${m.toFixed(2)}×`);
    history = history.slice(0, 12);
    sessionStorage.setItem("hilo-history", JSON.stringify(history));
    paintHistory();
    phase = "done";
    setStatus(`Cashed streak ${streak} · +${Bankroll.fmt(win)}`, "win");
    stake = 0;
    setControls();
  }

  $("start").addEventListener("click", start);
  $("higher").addEventListener("click", () => call("higher"));
  $("lower").addEventListener("click", () => call("lower"));
  $("cashout").addEventListener("click", cashout);
  paintHistory();
  paintMeta();
  setControls();
})();
