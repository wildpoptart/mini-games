(() => {
  const BALLS = 6;
  const PAR = 140;
  const W = 360;
  const H = 420;

  let bet = 50;
  let buyIn = 0;
  let phase = "lobby"; // lobby | play | throw | done
  let ballsLeft = 0;
  let score = 0;
  let aim = 0; // -1..1
  let power = 0;
  let charging = false;
  let chargeStart = 0;
  let flight = null;
  let raf = 0;
  let history = JSON.parse(sessionStorage.getItem("skeeball-history") || "[]");
  let lastHit = null;

  const $ = (id) => document.getElementById(id);
  const canvas = $("alley");
  const ctx = canvas.getContext("2d");
  const status = $("status");
  const powerFill = $("power-fill");
  const powerWrap = $("power-wrap");
  const throwBtn = $("throw");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 50,
    onChange: (n) => {
      bet = n;
    },
  });

  function palette() {
    return typeof Theme !== "undefined"
      ? Theme.colors()
      : {
          bg: "#ffffff",
          bgSubtle: "#f6f7f8",
          ink: "#1a1a1b",
          muted: "#787c7e",
          line: "#d3d6da",
          win: "#6aaa64",
          danger: "#c94c4c",
        };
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
    history.slice(0, 8).forEach((s) => {
      const pill = document.createElement("span");
      pill.className = `pill ${s >= PAR ? "high" : "low"}`;
      pill.textContent = String(s);
      row.appendChild(pill);
    });
  }

  function paintMeta() {
    $("balls-left").textContent = String(ballsLeft);
    $("score").textContent = String(score);
  }

  function setControls() {
    const playing = phase === "play";
    $("start").textContent =
      phase === "lobby" ? "New round" : phase === "done" ? "Play again" : "Quit round";
    throwBtn.disabled = !playing;
    betUI.setDisabled(phase === "play" || phase === "throw");
    $("aim").disabled = !playing;
    powerWrap.classList.toggle("is-on", charging || phase === "throw");
  }

  /** Map aim/power into a classic skee ring. */
  function resolveRing(a, p) {
    const jitterA = a + (Math.random() - 0.5) * 0.18;
    const jitterP = Math.max(0, Math.min(1, p + (Math.random() - 0.5) * 0.1));

    if (jitterP < 0.22) return { ring: 0, x: jitterA, y: 0.92 };
    if (jitterP > 0.93 && Math.abs(jitterA) > 0.48 && Math.abs(jitterA) < 0.9) {
      return { ring: 100, x: Math.sign(jitterA) * 0.72, y: 0.18 };
    }

    const sweet = Math.hypot(jitterA * 1.15, (jitterP - 0.7) * 2.15);
    let ring = 0;
    if (sweet < 0.09) ring = 50;
    else if (sweet < 0.2) ring = 40;
    else if (sweet < 0.34) ring = 30;
    else if (sweet < 0.5) ring = 20;
    else if (sweet < 0.72) ring = 10;

    const y =
      ring === 50
        ? 0.2
        : ring === 40
          ? 0.28
          : ring === 30
            ? 0.36
            : ring === 20
              ? 0.46
              : ring === 10
                ? 0.58
                : 0.78;
    return { ring, x: Math.max(-0.92, Math.min(0.92, jitterA)), y };
  }

  function laneToXY(nx, ny) {
    // Normalized alley coords → canvas. ny 0 = backstop, 1 = foul line.
    const left = 48;
    const right = W - 48;
    const top = 36;
    const bottom = H - 36;
    const x = left + ((nx + 1) / 2) * (right - left);
    const y = top + ny * (bottom - top);
    return { x, y };
  }

  function drawAlley(ball) {
    const c = palette();
    ctx.clearRect(0, 0, W, H);

    // Ramp
    ctx.fillStyle = c.bgSubtle;
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.moveTo(36, H - 28);
    ctx.lineTo(64, 48);
    ctx.lineTo(W - 64, 48);
    ctx.lineTo(W - 36, H - 28);
    ctx.closePath();
    ctx.fillStyle = c.bg;
    ctx.fill();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Scoring board / rings
    const cx = W / 2;
    const cy = 118;
    const rings = [
      { r: 78, label: "10", color: c.line },
      { r: 58, label: "20", color: c.muted },
      { r: 40, label: "30", color: c.ink },
      { r: 26, label: "40", color: c.ink },
      { r: 14, label: "50", color: c.win },
    ];
    rings.forEach((ring) => {
      ctx.beginPath();
      ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    ctx.fillStyle = c.win;
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();

    // 100 pockets
    [[cx - 88, 58], [cx + 88, 58]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.strokeStyle = c.danger;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = c.danger;
      ctx.font = "700 11px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("100", x, y);
    });

    ctx.fillStyle = c.muted;
    ctx.font = "600 11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("50", cx, cy - 22);
    ctx.fillText("40", cx, cy - 40);
    ctx.fillText("30", cx, cy - 56);
    ctx.fillText("20", cx, cy - 70);

    // Aim guide
    if (phase === "play" || charging) {
      const guide = laneToXY(aim, 0.88);
      ctx.strokeStyle = c.line;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(guide.x, H - 40);
      ctx.lineTo(cx + aim * 70, 160);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Highlight last hit
    if (lastHit && lastHit.ring > 0 && phase !== "throw") {
      const spot =
        lastHit.ring === 100
          ? laneToXY(lastHit.x, lastHit.y)
          : { x: cx + lastHit.x * 50, y: cy + (lastHit.y - 0.2) * 40 };
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = lastHit.ring >= 50 ? c.win : c.ink;
      ctx.globalAlpha = 0.2;
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Ball
    if (ball) {
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = c.ink;
      ctx.fill();
    } else if (phase === "play" || phase === "lobby" || phase === "done") {
      const home = laneToXY(aim, 0.9);
      ctx.beginPath();
      ctx.arc(home.x, home.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = phase === "play" ? c.ink : c.muted;
      ctx.fill();
    }
  }

  function paint() {
    paintMeta();
    setControls();
    if (!flight) drawAlley(null);
  }

  function finishRound() {
    phase = "done";
    const payout = Math.floor((buyIn * score) / PAR);
    history.unshift(score);
    history = history.slice(0, 8);
    sessionStorage.setItem("skeeball-history", JSON.stringify(history));
    paintHistory();

    if (payout > 0) Bankroll.payout(payout);
    if (payout > buyIn) Bankroll.outcome("win");
    else if (payout < buyIn) Bankroll.outcome("lose");

    const delta = payout - buyIn;
    setStatus(
      `Score ${score} · paid ${Bankroll.fmt(payout)} (${delta >= 0 ? "+" : "−"}${Bankroll.fmt(
        Math.abs(delta)
      )})`,
      delta > 0 ? "win" : delta < 0 ? "lose" : "push"
    );
    buyIn = 0;
    paint();
  }

  function endThrow(result) {
    flight = null;
    cancelAnimationFrame(raf);
    lastHit = result;
    score += result.ring;
    ballsLeft -= 1;
    phase = ballsLeft > 0 ? "play" : "done";
    power = 0;
    powerFill.style.width = "0%";
    setStatus(
      result.ring ? `${result.ring} points` : "Gutter ball",
      result.ring >= 40 ? "win" : result.ring ? "" : "lose"
    );
    if (ballsLeft <= 0) finishRound();
    else paint();
  }

  function animateThrow(result) {
    phase = "throw";
    setControls();
    const start = laneToXY(aim, 0.9);
    const end =
      result.ring === 100
        ? laneToXY(result.x, result.y)
        : result.ring === 0
          ? laneToXY(result.x, result.y)
          : {
              x: W / 2 + result.x * 48,
              y: 118 + (result.y - 0.22) * 90,
            };
    const mid = {
      x: (start.x + end.x) / 2 + aim * 20,
      y: Math.min(start.y, end.y) - 70 - power * 40,
    };
    const t0 = performance.now();
    const dur = 520 + power * 180;

    function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      const u = 1 - Math.pow(1 - t, 2);
      const x = (1 - u) * (1 - u) * start.x + 2 * (1 - u) * u * mid.x + u * u * end.x;
      const y = (1 - u) * (1 - u) * start.y + 2 * (1 - u) * u * mid.y + u * u * end.y;
      flight = { x, y };
      drawAlley(flight);
      if (t < 1) raf = requestAnimationFrame(frame);
      else endThrow(result);
    }
    raf = requestAnimationFrame(frame);
  }

  function startCharge(e) {
    e.preventDefault();
    if (phase !== "play" || charging) return;
    charging = true;
    chargeStart = performance.now();
    power = 0;
    powerWrap.classList.add("is-on");
    setStatus("Charging… release to throw");
    try {
      throwBtn.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    const pulse = (now) => {
      if (!charging) return;
      // Triangle wave 0→1→0 over ~1.1s so timing matters.
      const cycle = ((now - chargeStart) % 1100) / 1100;
      power = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
      powerFill.style.width = `${Math.round(power * 100)}%`;
      drawAlley(null);
      raf = requestAnimationFrame(pulse);
    };
    raf = requestAnimationFrame(pulse);
  }

  function releaseThrow() {
    if (!charging) return;
    charging = false;
    cancelAnimationFrame(raf);
    const result = resolveRing(aim, power);
    animateThrow(result);
  }

  function startRound() {
    if (phase === "play" || phase === "throw") {
      Bankroll.outcome("lose");
      setStatus("Round abandoned.", "lose");
      phase = "lobby";
      buyIn = 0;
      ballsLeft = 0;
      score = 0;
      lastHit = null;
      paint();
      return;
    }

    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    buyIn = bet;
    ballsLeft = BALLS;
    score = 0;
    lastHit = null;
    phase = "play";
    setStatus("Aim, then hold to throw.");
    paint();
  }

  $("aim").addEventListener("input", (e) => {
    aim = Number(e.target.value) / 100;
    if (phase === "play") drawAlley(null);
  });

  throwBtn.addEventListener("pointerdown", startCharge);
  throwBtn.addEventListener("pointerup", releaseThrow);
  throwBtn.addEventListener("pointercancel", releaseThrow);
  throwBtn.addEventListener("pointerleave", () => {
    if (charging) releaseThrow();
  });
  throwBtn.addEventListener("contextmenu", (e) => e.preventDefault());
  $("start").addEventListener("click", startRound);

  document.addEventListener("themechange", () => drawAlley(flight));
  paintHistory();
  paint();
})();
