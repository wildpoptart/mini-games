(() => {
  const N = 16;
  const RISKS = {
    low: {
      label: "Low · top prize 3×",
      baseMs: 110,
      minMs: 64,
      accel: 0.28,
      board: [0, 1, 1, 1.5, 1, 2, 1, 1.5, 3, 1.5, 1, 2, 1, 1.5, 1, 0],
    },
    medium: {
      label: "Med · top prize 5×",
      baseMs: 88,
      minMs: 48,
      accel: 0.45,
      board: [0, 0, 0.5, 1, 1.5, 0, 2, 3, 5, 3, 2, 0, 1.5, 1, 0.5, 0],
    },
    high: {
      label: "High · top prize 12×",
      baseMs: 70,
      minMs: 34,
      accel: 0.7,
      board: [0, 0, 0, 0.5, 0, 1, 0, 2, 12, 2, 0, 1, 0, 0.5, 0, 0],
    },
  };

  let bet = 25;
  let risk = "medium";
  let board = RISKS.medium.board.slice();
  let running = false;
  let index = 0;
  let timer = 0;
  let stepMs = RISKS.medium.baseMs;
  let history = JSON.parse(sessionStorage.getItem("stoplight-history") || "[]");
  const cells = [];

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const ring = $("ring");
  const multEl = $("mult");
  const hubLabel = $("hub-label");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function fmtMult(m) {
    if (m === 0) return "0×";
    return `${m}×`;
  }

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((m) => {
      const pill = document.createElement("span");
      pill.className = `pill ${m >= 2 ? "high" : m > 0 ? "" : "low"}`;
      pill.textContent = fmtMult(m);
      row.appendChild(pill);
    });
  }

  function cellTone(m) {
    if (m === 0) return "cold";
    if (m >= 5) return "hot";
    if (m >= 2) return "warm";
    return "";
  }

  function buildRing() {
    cells.length = 0;
    ring.querySelectorAll(".stoplight-cell").forEach((el) => el.remove());

    board.forEach((m, i) => {
      const cell = document.createElement("div");
      const angle = (360 / N) * i;
      cell.className = `stoplight-cell ${cellTone(m)}`.trim();
      cell.style.setProperty("--angle", `${angle}deg`);
      cell.setAttribute("role", "listitem");
      cell.dataset.index = String(i);
      const label = document.createElement("span");
      label.textContent = fmtMult(m);
      cell.appendChild(label);
      ring.appendChild(cell);
      cells.push(cell);
    });
  }

  function paintActive() {
    cells.forEach((cell, i) => {
      cell.classList.toggle("active", i === index && running);
      cell.classList.toggle("lit", i === index);
    });
    multEl.textContent = fmtMult(board[index]);
    multEl.className = "stoplight-mult";
    if (running) hubLabel.textContent = "Stop!";
  }

  function clearTimer() {
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
    }
  }

  function setRisk(next) {
    if (running || !RISKS[next]) return;
    risk = next;
    board = RISKS[risk].board.slice();
    document.querySelectorAll("#risk-bar .chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.risk === risk);
    });
    $("risk-hint").textContent = RISKS[risk].label;
    index = 0;
    cells.forEach((c) => c.classList.remove("won", "lost", "active", "lit"));
    buildRing();
    multEl.textContent = "—";
    multEl.className = "stoplight-mult";
    hubLabel.textContent = "Ready";
  }

  function setControls() {
    $("go").disabled = running;
    $("stop").disabled = !running;
    betUI.setDisabled(running);
    document.querySelectorAll("#risk-bar .chip").forEach((btn) => {
      btn.disabled = running;
    });
    $("go").textContent = running ? "Running…" : "Start";
  }

  function tick() {
    if (!running) return;
    index = (index + 1) % N;
    paintActive();
    const cfg = RISKS[risk];
    stepMs = Math.max(cfg.minMs, stepMs - cfg.accel);
    timer = window.setTimeout(tick, stepMs);
  }

  function start() {
    if (running) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    running = true;
    index = Math.floor(Math.random() * N);
    const cfg = RISKS[risk];
    stepMs = cfg.baseMs + Math.random() * 18;
    cells.forEach((c) => c.classList.remove("won", "lost"));
    paintActive();
    setStatus("Light’s circling — hit Stop");
    setControls();
    clearTimer();
    timer = window.setTimeout(tick, stepMs);
  }

  function stop() {
    if (!running) return;
    running = false;
    clearTimer();
    const mult = board[index];
    cells.forEach((c) => c.classList.remove("active"));
    cells[index].classList.add("lit", mult > 0 ? "won" : "lost");
    multEl.textContent = fmtMult(mult);
    multEl.className = `stoplight-mult ${mult > 0 ? "win" : "lose"}`;
    hubLabel.textContent = mult > 0 ? "Hit" : "Miss";

    history.unshift(mult);
    history = history.slice(0, 12);
    sessionStorage.setItem("stoplight-history", JSON.stringify(history));
    paintHistory();

    if (mult > 0) {
      const win = Math.floor(bet * mult);
      Bankroll.payout(win);
      if (win > bet) Bankroll.outcome("win");
      else if (win < bet) Bankroll.outcome("lose");
      setStatus(
        `${fmtMult(mult)} · +${Bankroll.fmt(win)}`,
        win > bet ? "win" : win < bet ? "lose" : "push"
      );
    } else {
      Bankroll.outcome("lose");
      setStatus("0× · no win", "lose");
    }
    setControls();
  }

  document.querySelectorAll("#risk-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => setRisk(btn.dataset.risk));
  });

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, button")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (running) stop();
      else start();
    }
  });

  $("go").addEventListener("click", start);
  $("stop").addEventListener("click", stop);

  setRisk("medium");
  paintHistory();
  setControls();
})();
