(() => {
  // Payouts fitted to the pyramid-Galton pin layout (~96–98% RTP).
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

  const BALL_SIZES = {
    small: 4.5,
    medium: 6.5,
    large: 9,
  };

  let bet = 25;
  let risk = "medium";
  let rows = 12;
  let ballSize = "medium";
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
  const CUP_FLOOR = H - 10;
  const PEG_R = 3.5;

  const betUI = BetUI.mount(document.getElementById("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function ballRadius() {
    return BALL_SIZES[ballSize] || BALL_SIZES.medium;
  }

  function anyLive() {
    return balls.some((b) => !b.done);
  }

  document.querySelectorAll(".chip[data-risk]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (anyLive()) return;
      risk = btn.dataset.risk;
      document.querySelectorAll(".chip[data-risk]").forEach((b) => {
        b.classList.toggle("active", b.dataset.risk === risk);
      });
      rebuild();
    });
  });

  document.querySelectorAll(".chip[data-rows]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (anyLive()) return;
      rows = Number(btn.dataset.rows);
      document.querySelectorAll(".chip[data-rows]").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.rows) === rows);
      });
      rebuild();
    });
  });

  document.querySelectorAll(".chip[data-ball]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (anyLive()) return;
      ballSize = btn.dataset.ball;
      document.querySelectorAll(".chip[data-ball]").forEach((b) => {
        b.classList.toggle("active", b.dataset.ball === ballSize);
      });
      draw();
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

  function formatSlotMult(m) {
    if (Number.isInteger(m)) return String(m);
    const s = String(m);
    if (s.startsWith("0.")) return s.slice(1);
    return s;
  }

  function buildPegs() {
    pegs = [];
    const bins = multipliers.length;
    const { margin, slotW } = slotBounds();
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

    const throatY = BOTTOM - 22;
    pegs.push({ x: margin + slotW * 0.85, y: throatY });
    pegs.push({ x: W - margin - slotW * 0.85, y: throatY });
    if (bins >= 12) {
      pegs.push({ x: margin + slotW * 1.7, y: throatY - rowGap * 0.55 });
      pegs.push({ x: W - margin - slotW * 1.7, y: throatY - rowGap * 0.55 });
    }
  }

  function bounceParams() {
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
    // Cup mouths stay open; dividers + floor form the pockets.
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= multipliers.length; i++) {
      const x = margin + i * slotW;
      ctx.beginPath();
      ctx.moveTo(x, BOTTOM);
      ctx.lineTo(x, CUP_FLOOR);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(margin, CUP_FLOOR);
    ctx.lineTo(W - margin, CUP_FLOOR);
    ctx.stroke();

    // Soft lip line so the board edge reads without stopping the ball.
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(margin, BOTTOM);
    ctx.lineTo(W - margin, BOTTOM);
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (const ball of balls) {
      ctx.fillStyle = c.ink;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function spawnBall(paid, onDone) {
    const r = ballRadius();
    balls.push({
      x: W / 2 + (Math.random() - 0.5) * 12,
      y: 16,
      vx: (Math.random() - 0.5) * 0.8,
      vy: 0.2,
      r,
      mass: r * r,
      bet: paid,
      done: false,
      sinking: false,
      slot: -1,
      lastPeg: -1,
      pegCool: 0,
      onDone: typeof onDone === "function" ? onDone : null,
    });
  }

  function ensureLoop() {
    if (!raf) raf = requestAnimationFrame(step);
  }

  function drop(count, onEachDone) {
    const now = performance.now();
    if (now < dropLockUntil) return false;

    const total = bet * count;
    if (!Bankroll.canBet(total)) {
      setStatus("Not enough chips.", "lose");
      return false;
    }

    dropLockUntil = now + 120;
    Sfx.unlock();
    Bankroll.bet(total);
    setStatus(count > 1 ? `Dropped ×${count}` : "Ball away");

    const paid = bet;
    for (let i = 0; i < count; i++) {
      const done = onEachDone || null;
      if (i === 0) {
        spawnBall(paid, done);
        ensureLoop();
      } else {
        window.setTimeout(() => {
          spawnBall(paid, done);
          ensureLoop();
        }, i * 160);
      }
    }
    syncOptionLocks();
    return true;
  }

  function playRound() {
    if (anyLive()) return Promise.resolve(false);
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const ok = drop(1, () => resolve(true));
      if (!ok) resolve(false);
    });
  }

  const autoplay = Autoplay.mount(document.getElementById("auto-mount"), {
    defaultCount: 10,
    gapMs: 220,
    playRound,
    onRunningChange(running) {
      document.getElementById("drop").disabled = running;
      document.getElementById("drop3").disabled = running;
      betUI.setDisabled(running || anyLive());
      if (running) {
        document
          .querySelectorAll(".chip[data-risk], .chip[data-rows], .chip[data-ball]")
          .forEach((b) => {
            b.disabled = true;
          });
      } else {
        syncOptionLocks();
      }
    },
  });

  function syncOptionLocks() {
    const active = anyLive() || autoplay.isRunning();
    document
      .querySelectorAll(".chip[data-risk], .chip[data-rows], .chip[data-ball]")
      .forEach((b) => {
        b.disabled = active;
      });
    betUI.setDisabled(active);
    if (!autoplay.isRunning()) {
      document.getElementById("drop").disabled = false;
      document.getElementById("drop3").disabled = false;
    }
  }

  function collideBalls() {
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      if (a.done) continue;
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        if (b.done) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = a.r + b.r;
        if (dist >= min || dist === 0) continue;

        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = min - dist;
        const inv = 1 / (a.mass + b.mass);
        a.x -= nx * overlap * b.mass * inv;
        a.y -= ny * overlap * b.mass * inv;
        b.x += nx * overlap * a.mass * inv;
        b.y += ny * overlap * a.mass * inv;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlong = rvx * nx + rvy * ny;
        if (velAlong > 0) continue;

        const e = 0.72;
        const jImp = (-(1 + e) * velAlong) / (1 / a.mass + 1 / b.mass);
        const ix = jImp * nx;
        const iy = jImp * ny;
        a.vx -= ix / a.mass;
        a.vy -= iy / a.mass;
        b.vx += ix / b.mass;
        b.vy += iy / b.mass;
      }
    }
  }

  function enterCup(ball) {
    if (ball.sinking || ball.done) return;
    const { margin, slotW } = slotBounds();
    let idx = Math.floor((ball.x - margin) / slotW);
    idx = Math.max(0, Math.min(multipliers.length - 1, idx));
    ball.sinking = true;
    ball.slot = idx;
    // Nudge into the chosen pocket and keep falling through the mouth.
    ball.x = margin + (idx + 0.5) * slotW;
    ball.vx *= 0.25;
    if (ball.vy < 1.2) ball.vy = 1.2;
  }

  function constrainInCup(ball) {
    const { margin, slotW } = slotBounds();
    const left = margin + ball.slot * slotW + ball.r + 0.5;
    const right = margin + (ball.slot + 1) * slotW - ball.r - 0.5;
    if (ball.x < left) {
      ball.x = left;
      ball.vx = Math.abs(ball.vx) * 0.35;
    }
    if (ball.x > right) {
      ball.x = right;
      ball.vx = -Math.abs(ball.vx) * 0.35;
    }
  }

  function step() {
    const { margin } = slotBounds();
    const { kick, minKick } = bounceParams();
    const now = performance.now();

    for (const ball of balls) {
      if (ball.done) continue;
      ball.vy += ball.sinking ? 0.28 : 0.22;
      ball.x += ball.vx;
      ball.y += ball.vy;

      if (!ball.sinking) {
        const wallL = margin + ball.r;
        const wallR = W - margin - ball.r;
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
          const min = PEG_R + ball.r;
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

        // Cross the board lip → keep going down into a cup.
        if (ball.y + ball.r >= BOTTOM) enterCup(ball);
      } else {
        constrainInCup(ball);
        ball.vx *= 0.96;
        if (ball.y + ball.r >= CUP_FLOOR) {
          ball.y = CUP_FLOOR - ball.r;
          finishBall(ball);
        }
      }

      const speed = Math.hypot(ball.vx, ball.vy);
      const cap = ball.sinking ? 10 : 8.5;
      if (speed > cap) {
        ball.vx *= cap / speed;
        ball.vy *= cap / speed;
      }
    }

    collideBalls();

    // Keep sinking balls from being shoved back above the lip by collisions.
    for (const ball of balls) {
      if (!ball.done && ball.sinking && ball.y < BOTTOM - ball.r * 0.2) {
        ball.y = BOTTOM - ball.r * 0.2;
        if (ball.vy < 0.8) ball.vy = 0.8;
      }
    }

    balls = balls.filter((b) => !b.done || now - b.finishedAt < 420);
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
    const idx =
      ball.slot >= 0
        ? ball.slot
        : Math.max(0, Math.min(multipliers.length - 1, Math.floor((ball.x - margin) / slotW)));
    ball.x = margin + (idx + 0.5) * slotW;
    ball.y = CUP_FLOOR - ball.r;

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

    if (typeof ball.onDone === "function") {
      const done = ball.onDone;
      ball.onDone = null;
      done();
    }
    syncOptionLocks();
  }

  document.getElementById("drop").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    drop(1);
  });
  document.getElementById("drop3").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    drop(3);
  });
  canvas.addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    drop(1);
  });
  stage.style.cursor = "pointer";
  stage.title = "Click board to drop";

  rebuild();
  paintHistory();
  setStatus("Click the board or Drop to play");
  document.addEventListener("themechange", draw);
})();
