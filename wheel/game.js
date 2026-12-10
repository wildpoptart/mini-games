(() => {
  const RISKS = {
    low: {
      label: "Low · mostly 1×–2×",
      segments: [1, 1.2, 1.5, 0, 1, 2, 1.2, 1.5, 1, 0, 1.2, 2],
    },
    medium: {
      label: "Med · mix of 0× to 5×",
      segments: [0, 1.2, 1.5, 2, 0, 3, 1.5, 0, 2, 5, 1.2, 0],
    },
    high: {
      label: "High · 0× heavy · jackpot 20×",
      segments: [0, 0, 2, 0, 5, 0, 0, 10, 0, 2, 0, 20],
    },
  };

  let bet = 25;
  let risk = "medium";
  let busy = false;
  let rotation = 0;
  let history = JSON.parse(sessionStorage.getItem("wheel-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const canvas = $("wheel");
  const ctx = canvas.getContext("2d");
  const status = $("status");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function segments() {
    return RISKS[risk].segments;
  }

  function palette() {
    return typeof Theme !== "undefined"
      ? Theme.colors()
      : { ink: "#1a1a1b", bg: "#fff", line: "#d3d6da", win: "#6aaa64", danger: "#c94c4c", onInk: "#fff" };
  }

  function fmt(m) {
    return m === 0 ? "0×" : `${m}×`;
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
      pill.textContent = fmt(m);
      row.appendChild(pill);
    });
  }

  function drawWheel(angleDeg) {
    const c = palette();
    const segs = segments();
    const n = segs.length;
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 6;
    const seg = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);

    segs.forEach((mult, i) => {
      const start = -Math.PI / 2 + i * seg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, start, start + seg);
      ctx.closePath();
      ctx.fillStyle =
        mult === 0 ? c.danger : mult >= 5 ? c.win : i % 2 ? c.bg : c.line;
      if (mult > 0 && mult < 5 && i % 2) ctx.fillStyle = c.bg;
      if (mult > 0 && mult < 5 && !(i % 2)) ctx.fillStyle = "#e8eaed";
      if (typeof Theme !== "undefined" && Theme.current() === "dark") {
        ctx.fillStyle =
          mult === 0 ? c.danger : mult >= 5 ? c.win : i % 2 ? c.bg : "#2a2d31";
      }
      ctx.fill();
      ctx.strokeStyle = c.ink;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(start + seg / 2);
      ctx.fillStyle = mult === 0 || mult >= 5 ? c.onInk : c.ink;
      ctx.font = "700 13px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fmt(mult), r * 0.68, 0);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = c.bg;
    ctx.fill();
    ctx.strokeStyle = c.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function setRisk(next) {
    if (busy || !RISKS[next]) return;
    risk = next;
    document.querySelectorAll("#risk-bar .chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.risk === risk);
    });
    $("risk-hint").textContent = RISKS[risk].label;
    drawWheel(rotation);
  }

  function setLocked(locked) {
    betUI.setDisabled(locked);
    $("spin").disabled = locked;
    document.querySelectorAll("#risk-bar .chip").forEach((b) => {
      b.disabled = locked;
    });
    if (!autoplay.isRunning()) autoplay.setDisabled(locked);
  }

  function playRound() {
    if (busy) return Promise.resolve(false);
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return Promise.resolve(false);
    }
    Bankroll.bet(bet);
    busy = true;
    setLocked(true);
    setStatus("Spinning…");

    const segs = segments();
    const n = segs.length;
    const idx = Math.floor(Math.random() * n);
    const segDeg = 360 / n;
    const target =
      rotation + 360 * 4 + (360 - (idx * segDeg + segDeg / 2)) - (rotation % 360);
    const start = rotation;
    const delta = target - start;
    const t0 = performance.now();
    const dur = autoplay.isRunning() ? 1600 : 3200;

    return new Promise((resolve) => {
      function frame(now) {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 3);
        rotation = start + delta * ease;
        drawWheel(rotation);
        if (t < 1) {
          requestAnimationFrame(frame);
          return;
        }
        const mult = segs[idx];
        $("result").textContent = fmt(mult);
        $("result").className = `wheel-result ${mult > 0 ? "win" : "lose"}`;
        history.unshift(mult);
        history = history.slice(0, 12);
        sessionStorage.setItem("wheel-history", JSON.stringify(history));
        paintHistory();

        if (mult > 0) {
          const win = Math.floor(bet * mult);
          Bankroll.payout(win);
          if (win > bet) Bankroll.outcome("win");
          else if (win < bet) Bankroll.outcome("lose");
          setStatus(`${fmt(mult)} · +${Bankroll.fmt(win)}`, win >= bet ? "win" : "lose");
        } else {
          Bankroll.outcome("lose");
          setStatus("0× · no win", "lose");
        }

        busy = false;
        if (!autoplay.isRunning()) setLocked(false);
        resolve(true);
      }
      requestAnimationFrame(frame);
    });
  }

  const autoplay = Autoplay.mount($("auto-mount"), {
    defaultCount: 5,
    max: 50,
    gapMs: 350,
    playRound,
    onRunningChange(running) {
      if (!running && !busy) setLocked(false);
      if (running) setLocked(true);
    },
  });

  document.querySelectorAll("#risk-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (autoplay.isRunning()) return;
      setRisk(btn.dataset.risk);
    });
  });
  $("spin").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });
  document.addEventListener("themechange", () => drawWheel(rotation));
  setRisk("medium");
  paintHistory();
})();

