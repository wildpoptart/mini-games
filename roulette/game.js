(() => {
  const WHEEL = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
    16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];
  const RED = new Set([
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
  ]);
  const OUTSIDE = [
    { id: "red", label: "Red", payout: 2 },
    { id: "black", label: "Black", payout: 2 },
    { id: "even", label: "Even", payout: 2 },
    { id: "odd", label: "Odd", payout: 2 },
    { id: "low", label: "1–18", payout: 2 },
    { id: "high", label: "19–36", payout: 2 },
  ];
  const DOZENS = [
    { id: "d1", label: "1st 12", payout: 3 },
    { id: "d2", label: "2nd 12", payout: 3 },
    { id: "d3", label: "3rd 12", payout: 3 },
  ];
  const COLUMNS = [
    { id: "c1", label: "Col 1 · 2:1", payout: 3 },
    { id: "c2", label: "Col 2 · 2:1", payout: 3 },
    { id: "c3", label: "Col 3 · 2:1", payout: 3 },
  ];

  let bets = {};
  let lastBets = {};
  let undoStack = [];
  let spinning = false;
  let rotation = 0; // degrees
  let history = JSON.parse(sessionStorage.getItem("roulette-history") || "[]");
  const $ = (id) => document.getElementById(id);
  const canvas = $("wheel");
  const ctx = canvas.getContext("2d");
  const status = $("status");
  const result = $("result");
  const lockEl = $("lock-bets");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    presets: [5, 10, 25, 50, 100],
  });

  const N = WHEEL.length;
  const SEG = 360 / N;

  function palette() {
    return typeof Theme !== "undefined"
      ? Theme.colors()
      : {
          ink: "#1a1a1b",
          onInk: "#ffffff",
          line: "#d3d6da",
          bg: "#ffffff",
          win: "#6aaa64",
          red: "#c94c4c",
        };
  }

  function colorFor(n, c) {
    if (n === 0) return c.win;
    return RED.has(n) ? c.red : c.ink;
  }

  function drawWheel(angleDeg) {
    const c = palette();
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 4;
    const segRad = (SEG * Math.PI) / 180;
    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.translate(cx, cy);
    // Positive angleDeg spins the wheel clockwise.
    ctx.rotate((angleDeg * Math.PI) / 180);

    for (let i = 0; i < N; i++) {
      // Slices start at top (-π/2) and go clockwise.
      const start = -Math.PI / 2 + i * segRad;
      const end = start + segRad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, end);
      ctx.closePath();
      ctx.fillStyle = colorFor(WHEEL[i], c);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      const mid = start + segRad / 2;
      ctx.rotate(mid);
      ctx.fillStyle = c.onInk;
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(WHEEL[i]), r * 0.72, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = c.bg;
    ctx.fill();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = c.ink;
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  function tableTotal() {
    return Object.values(bets).reduce((a, b) => a + b, 0);
  }

  function paintTableTotal() {
    $("table-total").textContent = Bankroll.fmt(tableTotal());
    $("table-total").title = Bankroll.fmtFull(tableTotal());
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 14).forEach((n) => {
      const pill = document.createElement("span");
      pill.className = `pill ${n === 0 ? "high" : RED.has(n) ? "low" : ""}`;
      pill.textContent = String(n);
      if (n !== 0 && RED.has(n)) pill.style.color = "var(--red)";
      if (n !== 0 && !RED.has(n)) pill.classList.remove("low");
      row.appendChild(pill);
    });
  }

  function paintBets() {
    document.querySelectorAll(".bet-cell").forEach((btn) => {
      const pick = btn.dataset.pick;
      const amt = bets[pick] || 0;
      btn.classList.toggle("has-bet", amt > 0);
      let badge = btn.querySelector(".chip-badge");
      if (amt > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "chip-badge";
          btn.appendChild(badge);
        }
        badge.textContent = Bankroll.fmt(amt);
        badge.title = Bankroll.fmtFull(amt);
      } else if (badge) badge.remove();
    });
    paintTableTotal();
  }

  function chip() {
    return betUI.get();
  }

  function addBet(pick) {
    if (spinning) return;
    const c = chip();
    if (!Bankroll.canBet(c)) {
      status.textContent = "Not enough chips.";
      status.className = "status lose";
      return;
    }
    Bankroll.bet(c);
    undoStack.push({ pick, amount: c });
    bets[pick] = (bets[pick] || 0) + c;
    status.textContent = "Ready to spin";
    status.className = "status";
    paintBets();
  }

  function payoutFor(pick) {
    if (pick.startsWith("n")) return 36;
    return [...OUTSIDE, ...DOZENS, ...COLUMNS].find((o) => o.id === pick)?.payout || 2;
  }

  function hits(num, pick) {
    if (pick.startsWith("n")) return Number(pick.slice(1)) === num;
    if (num === 0) return false;
    if (pick === "red") return RED.has(num);
    if (pick === "black") return !RED.has(num);
    if (pick === "even") return num % 2 === 0;
    if (pick === "odd") return num % 2 === 1;
    if (pick === "low") return num >= 1 && num <= 18;
    if (pick === "high") return num >= 19 && num <= 36;
    if (pick === "d1") return num >= 1 && num <= 12;
    if (pick === "d2") return num >= 13 && num <= 24;
    if (pick === "d3") return num >= 25 && num <= 36;
    if (pick === "c1") return num % 3 === 1;
    if (pick === "c2") return num % 3 === 2;
    if (pick === "c3") return num % 3 === 0;
    return false;
  }

  const numbersEl = $("numbers");
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 3; col++) {
      const n = row * 3 + col + 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bet-cell";
      btn.dataset.pick = `n${n}`;
      btn.textContent = String(n);
      if (RED.has(n)) btn.classList.add("red-num");
      btn.addEventListener("click", () => addBet(`n${n}`));
      numbersEl.appendChild(btn);
    }
  }
  document.querySelector(".bet-cell.zero").addEventListener("click", () => addBet("n0"));

  function fillGroup(el, list) {
    list.forEach((o) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bet-cell";
      btn.dataset.pick = o.id;
      btn.textContent = o.label;
      btn.addEventListener("click", () => addBet(o.id));
      el.appendChild(btn);
    });
  }
  fillGroup($("columns"), COLUMNS);
  fillGroup($("outside"), OUTSIDE);
  fillGroup($("dozens"), DOZENS);

  function clearBets(refund) {
    if (spinning) return;
    if (refund) Bankroll.payout(tableTotal());
    bets = {};
    undoStack = [];
    paintBets();
    status.textContent = "Place chips on the table";
    status.className = "status";
  }

  function undo() {
    if (spinning || !undoStack.length) return;
    const last = undoStack.pop();
    bets[last.pick] -= last.amount;
    if (bets[last.pick] <= 0) delete bets[last.pick];
    Bankroll.payout(last.amount);
    paintBets();
  }

  function rebet() {
    if (spinning) return;
    if (!Object.keys(lastBets).length) {
      status.textContent = "Nothing to rebet.";
      status.className = "status lose";
      return;
    }
    clearBets(true);
    const total = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (!Bankroll.canBet(total)) {
      status.textContent = "Not enough chips to rebet.";
      status.className = "status lose";
      return;
    }
    Bankroll.bet(total);
    bets = { ...lastBets };
    undoStack = Object.entries(bets).map(([pick, amount]) => ({ pick, amount }));
    paintBets();
    status.textContent = "Ready to spin";
    status.className = "status";
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function spin() {
    if (spinning) return;
    if (!tableTotal()) {
      status.textContent = "Place a bet first.";
      status.className = "status lose";
      return;
    }

    spinning = true;
    betUI.setDisabled(true);
    $("spin").disabled = true;
    status.textContent = "Spinning…";
    status.className = "status";
    lastBets = { ...bets };
    Sfx.unlock();

    const index = Math.floor(Math.random() * N);
    const landed = WHEEL[index];
    // Wheel spins clockwise. Slice centers sit at index*SEG + SEG/2 from top.
    // After rotation R, top shows slice whose center moved to top:
    // (index*SEG + SEG/2 + R) % 360 === 0  =>  R ≡ -(index*SEG + SEG/2)
    const targetMod = (360 - (index * SEG + SEG / 2)) % 360;
    const extra = 360 * 5;
    const start = rotation;
    const startMod = ((start % 360) + 360) % 360;
    let delta = (targetMod - startMod + 360) % 360;
    if (delta < 20) delta += 360;
    delta += extra;
    const end = start + delta;
    const duration = 4200;
    const t0 = performance.now();
    let lastSeg = Math.floor(startMod / SEG);

    function frame(now) {
      const t = Math.min(1, (now - t0) / duration);
      rotation = start + delta * easeOutCubic(t);
      drawWheel(rotation);

      const mod = ((rotation % 360) + 360) % 360;
      const seg = Math.floor(mod / SEG) % N;
      if (seg !== lastSeg) {
        lastSeg = seg;
        const strength = 0.35 + (1 - t) * 0.9;
        Sfx.tick(strength);
      }

      if (t < 1) {
        requestAnimationFrame(frame);
        return;
      }

      rotation = end;
      drawWheel(rotation);
      finishSpin(landed);
    }
    requestAnimationFrame(frame);
  }

  function finishSpin(landed) {
    result.textContent = String(landed);
    result.style.color =
      landed === 0 ? "var(--win)" : RED.has(landed) ? "var(--red)" : "var(--ink)";

    history.unshift(landed);
    history = history.slice(0, 14);
    sessionStorage.setItem("roulette-history", JSON.stringify(history));
    paintHistory();

    let won = 0;
    Object.entries(bets).forEach(([pick, amount]) => {
      if (hits(landed, pick)) won += amount * payoutFor(pick);
    });

    if (won > 0) {
      Bankroll.payout(won);
      Bankroll.outcome("win");
      status.textContent = `Win +${Bankroll.fmt(won)}`;
      status.className = "status win";
    } else {
      Bankroll.outcome("lose");
      status.textContent = "No win.";
      status.className = "status lose";
    }

    const locked = lockEl.checked;
    if (locked) {
      // Bets stay on the layout; charge them again for the next spin if affordable
      const total = tableTotal();
      undoStack = [];
      if (Bankroll.canBet(total)) {
        Bankroll.bet(total);
        status.textContent =
          (won > 0 ? `Win +${Bankroll.fmt(won)}. ` : "No win. ") + "Bets locked for next spin.";
        status.className = won > 0 ? "status win" : "status";
      } else {
        // Layout chips were already paid for this spin — don't wipe them for free.
        // Keep the table for viewing; clear without charging again.
        bets = {};
        undoStack = [];
        status.textContent =
          (won > 0 ? `Win +${Bankroll.fmt(won)}. ` : "No win. ") +
          "Not enough chips to re-lock the same bets.";
        status.className = won > 0 ? "status win" : "status lose";
      }
    } else {
      bets = {};
      undoStack = [];
    }

    paintBets();
    spinning = false;
    betUI.setDisabled(false);
    $("spin").disabled = false;
  }

  $("spin").addEventListener("click", spin);
  $("clear").addEventListener("click", () => clearBets(true));
  $("undo").addEventListener("click", undo);
  $("rebet").addEventListener("click", rebet);

  drawWheel(0);
  paintHistory();
  paintBets();
  document.addEventListener("themechange", () => drawWheel(rotation || 0));
})();
