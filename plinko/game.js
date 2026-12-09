(() => {
  const TABLES = {
    low: {
      8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
      12: [8, 3, 1.5, 1.1, 1, 0.5, 0.5, 1, 1.1, 1.5, 3, 8],
      14: [7, 4, 1.9, 1.3, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.3, 1.9, 4, 7],
    },
    medium: {
      8: [13, 3, 1.3, 0.7, 0.4, 0.7, 1.3, 3, 13],
      12: [16, 5, 2, 1.1, 0.5, 0.3, 0.3, 0.5, 1.1, 2, 5, 16],
      14: [18, 6, 3, 1.5, 0.8, 0.5, 0.3, 0.2, 0.3, 0.5, 0.8, 1.5, 3, 6, 18],
    },
    high: {
      8: [29, 4, 1.5, 0.3, 0.2, 0.3, 1.5, 4, 29],
      12: [76, 10, 3, 0.9, 0.3, 0.2, 0.2, 0.3, 0.9, 3, 10, 76],
      14: [110, 14, 4, 1.2, 0.4, 0.2, 0.15, 0.1, 0.15, 0.2, 0.4, 1.2, 4, 14, 110],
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

  function setBet(n) {
    bet = n;
    document.getElementById("bet-amount").textContent = String(n);
    document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.bet) === n);
    });
  }

  document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => setBet(Number(btn.dataset.bet)));
  });
  setBet(25);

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
      span.textContent = `${formatMult(m)}×`;
      if (m >= 5) span.classList.add("hot");
      slotsEl.appendChild(span);
    });
    buildPegs();
    draw();
  }

  function formatMult(m) {
    return Number.isInteger(m) ? String(m) : String(m);
  }

  function buildPegs() {
    pegs = [];
    const usable = BOTTOM - TOP - 40;
    const rowGap = usable / (rows + 1);
    for (let row = 0; row < rows; row++) {
      const count = row + 3;
      const y = TOP + 24 + row * rowGap;
      const span = W * (0.62 + Math.min(row, rows) * 0.012);
      const startX = (W - span) / 2;
      for (let i = 0; i < count; i++) {
        const x = startX + (i / Math.max(count - 1, 1)) * span;
        pegs.push({ x, y });
      }
    }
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

  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#f6f7f8";
    ctx.fillRect(0, 0, W, H);

    // drop cue
    ctx.fillStyle = "#d3d6da";
    ctx.beginPath();
    ctx.moveTo(W / 2, 4);
    ctx.lineTo(W / 2 - 6, 14);
    ctx.lineTo(W / 2 + 6, 14);
    ctx.fill();

    ctx.fillStyle = "#1a1a1b";
    for (const p of pegs) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, PEG_R, 0, Math.PI * 2);
      ctx.fill();
    }

    const { margin, slotW } = slotBounds();
    ctx.strokeStyle = "#d3d6da";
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
      ctx.fillStyle = "#1a1a1b";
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

  function drop(count) {
    const now = performance.now();
    if (now < dropLockUntil) return;
    dropLockUntil = now + 120;

    const total = bet * count;
    if (!Bankroll.canBet(total)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Sfx.unlock();
    Bankroll.bet(total);
    setStatus(count > 1 ? `Dropped ×${count}` : "Ball away");
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => spawnBall(bet), i * 160);
    }
    syncOptionLocks();
    if (!raf) raf = requestAnimationFrame(step);
  }

  function syncOptionLocks() {
    const active = balls.some((b) => !b.done);
    document.querySelectorAll(".chip[data-risk], .chip[data-rows]").forEach((b) => {
      b.disabled = active;
    });
  }

  function step() {
    const wallL = W * 0.08 + BALL_R;
    const wallR = W * 0.92 - BALL_R;
    const now = performance.now();

    for (const ball of balls) {
      if (ball.done) continue;
      ball.vy += 0.22;
      ball.x += ball.vx;
      ball.y += ball.vy;

      if (ball.x < wallL) {
        ball.x = wallL;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
      if (ball.x > wallR) {
        ball.x = wallR;
        ball.vx = -Math.abs(ball.vx) * 0.7;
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
          ball.vx = (ball.vx - 1.7 * dot * nx) * 0.72;
          ball.vy = (ball.vy - 1.7 * dot * ny) * 0.72;
          ball.vx += (Math.random() - 0.5) * 0.95;
          if (Math.abs(ball.vx) < 0.35) {
            ball.vx += Math.random() < 0.5 ? -0.55 : 0.55;
          }
          if (ball.lastPeg !== pi || now > ball.pegCool) {
            ball.lastPeg = pi;
            ball.pegCool = now + 80;
            Sfx.plinkoPeg();
          }
        }
      });

      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 9) {
        ball.vx *= 9 / speed;
        ball.vy *= 9 / speed;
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
      setStatus(`${formatMult(mult)}× · +${win}`, "win");
    } else if (win === ball.bet) {
      setStatus(`${formatMult(mult)}× · push`, "push");
    } else {
      Bankroll.outcome("lose");
      setStatus(`${formatMult(mult)}× · +${win}`, "lose");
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
})();
