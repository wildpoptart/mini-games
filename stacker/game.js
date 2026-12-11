(() => {
  const COLS = 7;
  const ROWS = 20;

  const DIFFS = {
    easy: {
      label: "Easy · checks at 5, 10, 15 · top 5×",
      startWidth: 3,
      baseMs: 140,
      minMs: 70,
      checkpoints: [
        { floor: 5, mult: 1.4 },
        { floor: 10, mult: 2.2 },
        { floor: 15, mult: 3.5 },
      ],
      topMult: 5,
    },
    medium: {
      label: "Med · checks at 10 & 15 · top 8×",
      startWidth: 3,
      baseMs: 118,
      minMs: 52,
      checkpoints: [
        { floor: 10, mult: 2.5 },
        { floor: 15, mult: 4.5 },
      ],
      topMult: 8,
    },
    hard: {
      label: "Hard · no cash-outs · top 15×",
      startWidth: 2,
      baseMs: 96,
      minMs: 36,
      checkpoints: [],
      topMult: 15,
    },
  };

  let bet = 25;
  let diff = "medium";
  let phase = "lobby"; // lobby | running | checkpoint | done
  let floor = 0; // placed floors 0..20
  let width = 0;
  let stack = []; // [{start, width}] index 0 = floor 1
  let pos = 0;
  let dir = 1;
  let timer = 0;
  let stepMs = 120;
  let pendingCash = null;
  let placing = false;
  let history = JSON.parse(sessionStorage.getItem("stacker-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const grid = $("grid");
  const cells = [];

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function cfg() {
    return DIFFS[diff];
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
    history.slice(0, 10).forEach((h) => {
      const pill = document.createElement("span");
      const ok = typeof h === "number" ? h >= 10 : String(h).startsWith("W");
      pill.className = `pill ${ok ? "high" : "low"}`;
      pill.textContent = String(h);
      row.appendChild(pill);
    });
  }

  function buildGrid() {
    grid.replaceChildren();
    cells.length = 0;
    grid.style.setProperty("--cols", String(COLS));
    grid.style.setProperty("--rows", String(ROWS));
    for (let r = ROWS; r >= 1; r--) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement("div");
        cell.className = "stacker-cell";
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        const isCheck = cfg().checkpoints.some((p) => p.floor === r);
        if (isCheck) cell.classList.add("checkpoint");
        if (r === ROWS) cell.classList.add("summit");
        grid.appendChild(cell);
        cells.push(cell);
      }
    }
  }

  function cellAt(row, col) {
    // row 1..20 from bottom, rendered top-down so index = (ROWS-row)*COLS + col
    return cells[(ROWS - row) * COLS + col];
  }

  function clearLive() {
    cells.forEach((c) => c.classList.remove("live", "placed", "ghost"));
  }

  function paintStack() {
    clearLive();
    stack.forEach((block, i) => {
      const row = i + 1;
      for (let c = block.start; c < block.start + block.width; c++) {
        cellAt(row, c).classList.add("placed");
      }
    });

    if (phase === "running") {
      for (let c = pos; c < pos + width; c++) {
        if (c >= 0 && c < COLS) cellAt(floor + 1, c).classList.add("live");
      }
    }

    cfg().checkpoints.forEach((p) => {
      for (let c = 0; c < COLS; c++) {
        cellAt(p.floor, c).classList.add("checkpoint");
      }
    });
    for (let c = 0; c < COLS; c++) cellAt(ROWS, c).classList.add("summit");
  }

  function nextCheckpoint() {
    return cfg().checkpoints.find((p) => p.floor > floor) || null;
  }

  function paintMeta() {
    $("floor").textContent = String(floor);
    $("width").textContent = String(width || cfg().startWidth);
    const next = nextCheckpoint();
    $("next-check").textContent = next
      ? `Next cash-out · L${next.floor} (${next.mult}×)`
      : cfg().checkpoints.length
        ? floor >= ROWS
          ? "Cleared"
          : "No more checks"
        : "No cash-outs";
  }

  function clearTimer() {
    if (timer) {
      window.clearTimeout(timer);
      timer = 0;
    }
  }

  function setDiff(next) {
    if (phase === "running" || phase === "checkpoint") return;
    if (!DIFFS[next]) return;
    diff = next;
    document.querySelectorAll("#diff-bar .chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.diff === diff);
    });
    $("diff-hint").textContent = cfg().label;
    buildGrid();
    paintStack();
    paintMeta();
  }

  function setControls() {
    const running = phase === "running";
    const check = phase === "checkpoint";
    $("go").disabled = running || check;
    $("stop").disabled = !running || placing;
    $("actions").classList.toggle("hidden", check);
    $("cashout-actions").classList.toggle("hidden", !check);
    betUI.setDisabled(running || check);
    document.querySelectorAll("#diff-bar .chip").forEach((btn) => {
      btn.disabled = running || check;
    });
    $("go").textContent = running ? "Stacking…" : phase === "done" ? "Play again" : "Start";
    if (check && pendingCash) {
      $("cashout").textContent = `Cash out ${pendingCash.mult}×`;
    }
  }

  function speedForFloor() {
    const c = cfg();
    const t = floor / (ROWS - 1);
    return Math.max(c.minMs, c.baseMs - t * (c.baseMs - c.minMs));
  }

  function tick() {
    if (phase !== "running") return;
    pos += dir;
    if (pos + width - 1 >= COLS - 1) {
      pos = COLS - width;
      dir = -1;
    } else if (pos <= 0) {
      pos = 0;
      dir = 1;
    }
    paintStack();
    timer = window.setTimeout(tick, stepMs);
  }

  function payout(mult, mark) {
    const win = Math.floor(bet * mult);
    if (win > 0) Bankroll.payout(win);
    if (win > bet) Bankroll.outcome("win");
    else if (win < bet) Bankroll.outcome("lose");
    history.unshift(mark);
    history = history.slice(0, 10);
    sessionStorage.setItem("stacker-history", JSON.stringify(history));
    paintHistory();
    return win;
  }

  function endLose() {
    phase = "done";
    clearTimer();
    Bankroll.outcome("lose");
    history.unshift(`L${floor}`);
    history = history.slice(0, 10);
    sessionStorage.setItem("stacker-history", JSON.stringify(history));
    paintHistory();
    setStatus(floor ? `Stacked ${floor} · crumbled` : "Missed the base", "lose");
    setControls();
    paintMeta();
  }

  function endWin() {
    phase = "done";
    clearTimer();
    const win = payout(cfg().topMult, `W${ROWS}`);
    setStatus(`Topped out · ${cfg().topMult}× · +${Bankroll.fmt(win)}`, "win");
    setControls();
    paintMeta();
  }

  function offerCheckpoint(point) {
    phase = "checkpoint";
    clearTimer();
    pendingCash = point;
    setStatus(`Floor ${point.floor} checkpoint — cash out ${point.mult}× or keep going?`);
    setControls();
    paintStack();
  }

  function place() {
    if (phase !== "running" || placing) return;
    placing = true;
    setControls();
    clearTimer();

    let start = pos;
    let nextWidth = width;

    if (floor === 0) {
      stack.push({ start, width: nextWidth });
    } else {
      const below = stack[floor - 1];
      const left = Math.max(start, below.start);
      const right = Math.min(start + width, below.start + below.width);
      nextWidth = right - left;
      start = left;
      if (nextWidth <= 0) {
        paintStack();
        placing = false;
        endLose();
        return;
      }
      stack.push({ start, width: nextWidth });
    }

    width = nextWidth;
    floor += 1;
    paintStack();
    paintMeta();

    if (floor >= ROWS) {
      placing = false;
      endWin();
      return;
    }

    const hit = cfg().checkpoints.find((p) => p.floor === floor);
    if (hit) {
      placing = false;
      offerCheckpoint(hit);
      return;
    }

    // Prep next moving row
    pos = Math.floor(Math.random() * (COLS - width + 1));
    dir = Math.random() < 0.5 ? 1 : -1;
    stepMs = speedForFloor();
    setStatus(`Floor ${floor} locked · ${width} wide`);
    placing = false;
    setControls();
    timer = window.setTimeout(tick, stepMs);
  }

  function start() {
    if (phase === "running" || phase === "checkpoint") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    phase = "running";
    floor = 0;
    stack = [];
    width = cfg().startWidth;
    pos = 0;
    dir = 1;
    stepMs = cfg().baseMs;
    pendingCash = null;
    placing = false;
    buildGrid();
    paintStack();
    paintMeta();
    setStatus("Stop to place each floor");
    setControls();
    clearTimer();
    timer = window.setTimeout(tick, stepMs);
  }

  function cashOut() {
    if (phase !== "checkpoint" || !pendingCash) return;
    const win = payout(pendingCash.mult, `C${pendingCash.floor}`);
    phase = "done";
    pendingCash = null;
    setStatus(`Cashed at floor ${floor} · +${Bankroll.fmt(win)}`, "win");
    setControls();
  }

  function keepGoing() {
    if (phase !== "checkpoint") return;
    pendingCash = null;
    phase = "running";
    pos = Math.floor(Math.random() * (COLS - width + 1));
    dir = Math.random() < 0.5 ? 1 : -1;
    stepMs = speedForFloor();
    setStatus(`Climbing past ${floor}…`);
    setControls();
    paintStack();
    clearTimer();
    timer = window.setTimeout(tick, stepMs);
  }

  document.querySelectorAll("#diff-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => setDiff(btn.dataset.diff));
  });

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, button")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (phase === "running") place();
      else if (phase === "lobby" || phase === "done") start();
    }
  });

  $("go").addEventListener("click", start);
  $("stop").addEventListener("click", place);
  $("cashout").addEventListener("click", cashOut);
  $("continue").addEventListener("click", keepGoing);

  setDiff("medium");
  paintHistory();
  setControls();
})();
