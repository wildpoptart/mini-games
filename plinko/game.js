(() => {
  // Payouts fitted to the pyramid-Galton pin layout (~96–98% RTP).
  // Old sparse pins spread balls almost flat → edge jackpots hit far too often.
  const TABLES = {
    low: {
      8: [3.3, 1.9, 1.1, 0.75, 0.35, 0.75, 1.1, 1.9, 3.3],
      12: [4.8, 2.4, 1.4, 1.1, 0.75, 0.5, 0.5, 0.75, 1.1, 1.4, 2.4, 4.8],
      14: [9.5, 4.7, 2.6, 1.8, 1.4, 1.1, 0.7, 0.45, 0.7, 1.1, 1.4, 1.8, 2.6, 4.7, 9.5],
    },
    medium: {
      8: [5.5, 2.1, 1.1, 0.5, 0.25, 0.5, 1.1, 2.1, 5.5],
      12: [9.5, 3.9, 1.8, 0.95, 0.5, 0.3, 0.3, 0.5, 0.95, 1.8, 3.9, 9.5],
      14: [33, 10.5, 5.2, 2.6, 1.5, 0.9, 0.55, 0.3, 0.55, 0.9, 1.5, 2.6, 5.2, 10.5, 33],
    },
    high: {
      8: [8, 2.5, 0.7, 0.25, 0.14, 0.25, 0.7, 2.5, 8],
      12: [18, 5, 1.6, 0.6, 0.2, 0.1, 0.1, 0.2, 0.6, 1.6, 5, 18],
      14: [130, 25, 9, 3.2, 1.2, 0.5, 0.25, 0.15, 0.25, 0.5, 1.2, 3.2, 9, 25, 130],
    },
  };

  let bet = 25;
  let risk = "medium";
  let rows = 12;
  let multipliers = TABLES.medium[12];
  let balls = [];
  let pegs = [];
  let raf = 0;
  let history = JSON.parse(sessionStorage.getItem("plinko-history") || "[]");
  let dropLockUntil = 0;

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const status = document.getElementById("status");
  const slotsEl = document.getElementById("slots");
  const stage = canvas.parentElement;

  const W = canvas.width;
  const H = canvas.height;
  const TOP = 36;
  const BOTTOM = H - 48;
  const PEG_R = 3.5;
  const BALL_R = 6.5;

  const betUI = BetUI.mount(document.getElementById("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  document.querySelectorAll(".chip[data-risk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (balls.some((b) => !b.done)) return;
      risk = btn.dataset.risk;
      document.querySelectorAll(".chip[data-risk]").forEach((b) => {
        b.classList.toggle("active", b.dataset.risk === risk);
      });
      rebuild();
    });
  });

  document.querySelectorAll(".chip[data-rows]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (balls.some((b) => !b.done)) return;
      rows = Number(btn.dataset.rows);
      document.querySelectorAll(".chip[data-rows]").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.rows) === rows);
      });
      rebuild();
    });
  });

  function rebuild() {
    multipliers = TABLES[risk][rows];
    slotsEl.style.gridTemplateColumns = `repeat(${multipliers.length}, 1fr)`;
    slotsEl.replaceChildren();
    multipliers.forEach((m) => {
      const span = document.createElement("span");
      span.textContent = `${formatSlotMult(m)}×`;
      span.title = `${formatMult(m)}×`;
      if (m >= 5) span.classList.add("hot");
      slotsEl.appendChild(span);
    });
    buildPegs();
    draw();
  }

  function formatMult(m) {
    return Number.isInteger(m) ? String(m) : String(m);
  }

  /** Tighter label for narrow slot columns (keeps full value in title). */
  function formatSlotMult(m) {
    if (Number.isInteger(m)) return String(m);
    const s = String(m);
    if (s.startsWith("0.")) return s.slice(1); // .25 instead of 0.25
    return s;
  }

  function buildPegs() {
    pegs = [];
    const bins = multipliers.length;
    const { margin, slotW } = slotBounds();
    // Expanding Galton pyramid: pitch locked to slot width, hex stagger.
    // Deeper boards use a slightly looser pack so variance can grow.
    const pitchScale = rows <= 8 ? 1 : rows <= 12 ? 1.02 : 1.08;
    const gapScale = rows <= 8 ? 0.9 : rows <= 12 ? 0.86 : 0.82;
    const pitch = slotW * pitchScale;
    const usable = BOTTOM - TOP - 30;
    const rowGap = Math.min(usable / (rows - 0.1), pitch * gapScale);
    const y0 = TOP + 14;
    const growRows = rows <= 8 ? rows - 1 : Math.floor(rows * 0.7);

    for (let row = 0; row < rows; row++) {
      const y = y0 + row * rowGap;
      const t = Math.min(1, row / Math.max(growRows, 1));
      const count = Math.max(3, Math.min(bins + 1, Math.round(3 + t * (bins + 1 - 3))));
      const span = (count - 1) * pitch;
      let startX = W / 2 - span / 2;
      if (row % 2 === 1) startX += pitch * 0.5;
      for (let i = 0; i < count; i++) {
        const x = startX + i * pitch;
        if (x >= margin - 6 && x <= W - margin + 6) pegs.push({ x, y });
      }
    }

    // Throat pegs above the outer slots — deflect most edge approaches inward
    // so jackpots stay rare without removing them.
    const throatY = BOTTOM - 22;
    pegs.push({ x: margin + slotW * 0.85, y: throatY });
    pegs.push({ x: W - margin - slotW * 0.85, y: throatY });
    if (bins >= 12) {
      pegs.push({ x: margin + slotW * 1.7, y: throatY - rowGap * 0.55 });
      pegs.push({ x: W - margin - slotW * 1.7, y: throatY - rowGap * 0.55 });
    }
  }

  function bounceParams() {
    // Softer lateral noise than the old 0.95 kick so the pin lattice
    // actually shapes a center-weighted distribution.
    if (rows <= 8) return { kick: 0.58, minKick: 0.36 };
    if (rows <= 12) return { kick: 0.68, minKick: 0.4 };
    return { kick: 0.82, minKick: 0.48 };
  }

  function slotBounds() {
    const margin = W * 0.08;
    const width = W - margin * 2;
    const slotW = width / multipliers.length;
    return { margin, slotW };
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
    const row = document.getElementById("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((m) => {
      const pill = document.createElement("span");
      pill.className = `pill ${m >= 2 ? "high" : m < 1 ? "low" : ""}`;
      pill.textContent = `${formatMult(m)}×`;
      row.appendChild(pill);
    });
  }

  function palette() {
    return typeof Theme !== "undefined"
      ? Theme.colors()
      : {
          bgSubtle: "#f6f7f8",
          line: "#d3d6da",
          ink: "#1a1a1b",
        };
  }

  function draw() {
    const c = palette();
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = c.bgSubtle;
    ctx.fillRect(0, 0, W, H);

    // drop cue
    ctx.fillStyle = c.line;
    ctx.beginPath();
    ctx.moveTo(W / 2, 4);
    ctx.lineTo(W / 2 - 6, 14);
    ctx.lineTo(W / 2 + 6, 14);
    ctx.fill();

    ctx.fillStyle = c.ink;
    for (const p of pegs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, PEG_R, 0, Math.PI * 2);
      ctx.fill();
    }

    const { margin, slotW } = slotBounds();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= multipliers.length; i++) {
      const x = margin + i * slotW;
      ctx.beginPath();
      ctx.moveTo(x, BOTTOM);
      ctx.lineTo(x, H - 8);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(margin, BOTTOM);
    ctx.lineTo(W - margin, BOTTOM);
    ctx.stroke();

    for (const ball of balls) {
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function spawnBall(paid) {
    balls.push({
      x: W / 2 + (Math.random() - 0.5) * 12,
      y: 16,
      vx: (Math.random() - 0.5) * 0.8,
      vy: 0.2,
      bet: paid,
      done: false,
      lastPeg: -1,
      pegCool: 0,
    });
  }

  function ensureLoop() {
    if (!raf) raf = requestAnimationFrame(step);
  }

  function drop(count) {
    const now = performance.now();
    if (now < dropLockUntil) return;

    const total = bet * count;
    if (!Bankroll.canBet(total)) {
      setStatus("Not enough chips.", "lose");
      return;
    }

    // Only lock after a successful wager so a failed click isn't "eaten"
    dropLockUntil = now + 120;
    Sfx.unlock();
    Bankroll.bet(total);
    setStatus(count > 1 ? `Dropped ×${count}` : "Ball away");

    const paid = bet;
    for (let i = 0; i < count; i++) {
      if (i === 0) {
        // Spawn immediately so the rAF loop never starts empty and exits
        spawnBall(paid);
        ensureLoop();
      } else {
        window.setTimeout(() => {
          spawnBall(paid);
          ensureLoop();
        }, i * 160);
      }
    }
    syncOptionLocks();
  }

  function syncOptionLocks() {
    const active = balls.some((b) => !b.done);
    document.querySelectorAll(".chip[data-risk], .chip[data-rows]").forEach((b) => {
      b.disabled = active;
    });
  }

  function step() {
    const { margin } = slotBounds();
    const wallL = margin + BALL_R;
    const wallR = W - margin - BALL_R;
    const { kick, minKick } = bounceParams();
    const now = performance.now();

    for (const ball of balls) {
      if (ball.done) continue;
      ball.vy += 0.22;
      ball.x += ball.vx;
      ball.y += ball.vy;

      if (ball.x < wallL) {
        ball.x = wallL;
        ball.vx = Math.abs(ball.vx) * 0.55;
      }
      if (ball.x > wallR) {
        ball.x = wallR;
        ball.vx = -Math.abs(ball.vx) * 0.55;
      }

      pegs.forEach((p, pi) => {
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const dist = Math.hypot(dx, dy);
        const min = PEG_R + BALL_R;
        if (dist < min && dist > 0) {
          const nx = dx / dist;
          const ny = dy / dist;
          ball.x = p.x + nx * min;
          ball.y = p.y + ny * min;
          const dot = ball.vx * nx + ball.vy * ny;
          ball.vx = (ball.vx - 1.6 * dot * nx) * 0.74;
          ball.vy = (ball.vy - 1.6 * dot * ny) * 0.74;
          ball.vx += (Math.random() - 0.5) * kick;
          if (Math.abs(ball.vx) < 0.3) {
            ball.vx += Math.random() < 0.5 ? -minKick : minKick;
          }
          if (ball.lastPeg !== pi || now > ball.pegCool) {
            ball.lastPeg = pi;
            ball.pegCool = now + 80;
            Sfx.plinkoPeg();
          }
        }
      });

      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 8.5) {
        ball.vx *= 8.5 / speed;
        ball.vy *= 8.5 / speed;
      }

      if (ball.y >= BOTTOM - BALL_R) finishBall(ball);
    }

    balls = balls.filter((b) => !b.done || now - b.finishedAt < 350);
    draw();
    syncOptionLocks();

    if (balls.length) {
      raf = requestAnimationFrame(step);
    } else {
      raf = 0;
      syncOptionLocks();
    }
  }

  function finishBall(ball) {
    if (ball.done) return;
    ball.done = true;
    ball.finishedAt = performance.now();
    ball.vy = 0;
    ball.vx = 0;

    const { margin, slotW } = slotBounds();
    let idx = Math.floor((ball.x - margin) / slotW);
    idx = Math.max(0, Math.min(multipliers.length - 1, idx));
    ball.x = margin + (idx + 0.5) * slotW;
    ball.y = BOTTOM - BALL_R;

    const mult = multipliers[idx];
    const win = Math.floor(ball.bet * mult);
    Bankroll.payout(win);
    history.unshift(mult);
    history = history.slice(0, 12);
    sessionStorage.setItem("plinko-history", JSON.stringify(history));
    paintHistory();
    Sfx.plinkoLand(mult >= 2);

    if (win > ball.bet) {
      Bankroll.outcome("win");
      setStatus(`${formatMult(mult)}× · +${Bankroll.fmt(win)}`, "win");
    } else if (win === ball.bet) {
      setStatus(`${formatMult(mult)}× · push`, "push");
    } else {
      Bankroll.outcome("lose");
      setStatus(`${formatMult(mult)}× · +${Bankroll.fmt(win)}`, "lose");
    }
  }

  document.getElementById("drop").addEventListener("click", () => drop(1));
  document.getElementById("drop3").addEventListener("click", () => drop(3));
  canvas.addEventListener("click", () => drop(1));
  stage.style.cursor = "pointer";
  stage.title = "Click board to drop";

  rebuild();
  paintHistory();
  setStatus("Click the board or Drop to play");
  document.addEventListener("themechange", draw);
})();
