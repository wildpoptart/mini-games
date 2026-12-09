(() => {
  let bet = 25;
  let running = false;
  let cashed = false;
  let mult = 1;
  let crashAt = 1;
  let raf = 0;
  let startTime = 0;
  let autoOn = false;
  let history = JSON.parse(sessionStorage.getItem("crash-history") || "[]");
  const points = [];

  const $ = (id) => document.getElementById(id);
  const multEl = $("mult");
  const subEl = $("sub");
  const status = $("status");
  const graph = $("graph");
  const historyEl = $("history");
  const autoInput = $("auto");
  const autoToggle = $("auto-toggle");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  autoToggle.addEventListener("click", () => {
    autoOn = !autoOn;
    autoToggle.textContent = autoOn ? "On" : "Off";
    autoToggle.classList.toggle("active", autoOn);
  });

  function rollCrash() {
    const r = Math.random();
    if (r < 0.03) return 1;
    const raw = 0.97 / (1 - r);
    return Math.max(1.01, Math.floor(raw * 100) / 100);
  }

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = `status ${kind}`;
  }

  function paintHistory() {
    historyEl.replaceChildren();
    history.slice(0, 14).forEach((m) => {
      const pill = document.createElement("span");
      pill.className = `pill ${m >= 2 ? "high" : "low"}`;
      pill.textContent = `${m.toFixed(2)}×`;
      historyEl.appendChild(pill);
    });
  }

  function drawGraph() {
    graph.replaceChildren();
    if (points.length < 2) return;
    const maxM = Math.max(2, ...points.map((p) => p.m));
    const coords = points.map((p, i) => {
      const x = (i / Math.max(points.length - 1, 1)) * 400;
      const y = 260 - ((p.m - 1) / (maxM - 1)) * 220;
      return [x, y];
    });

    const area = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const dLine = coords
      .map((c, i) => `${i === 0 ? "M" : "L"}${c[0].toFixed(1)},${c[1].toFixed(1)}`)
      .join(" ");
    const dArea =
      dLine +
      ` L${coords[coords.length - 1][0].toFixed(1)},280 L${coords[0][0].toFixed(1)},280 Z`;

    const c =
      typeof Theme !== "undefined"
        ? Theme.colors()
        : { ink: "#1a1a1b", win: "#6aaa64", danger: "#c94c4c" };
    const rgba = (hex, a) => {
      const h = String(hex || "").replace("#", "");
      const full = h.length === 3 ? h.split("").map((ch) => ch + ch).join("") : h;
      const n = Number.parseInt(full, 16);
      if (!Number.isFinite(n)) return `rgba(0,0,0,${a})`;
      return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
    };
    area.setAttribute("d", dArea);
    area.setAttribute(
      "fill",
      cashed ? rgba(c.win, 0.14) : running ? rgba(c.ink, 0.08) : rgba(c.danger, 0.12)
    );
    line.setAttribute("d", dLine);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", cashed ? c.win : running ? c.ink : c.danger);
    line.setAttribute("stroke-width", "3");
    line.setAttribute("stroke-linecap", "round");
    line.setAttribute("stroke-linejoin", "round");
    line.setAttribute("vector-effect", "non-scaling-stroke");
    graph.append(area, line);
  }

  function autoTarget() {
    const v = Number(autoInput.value);
    return Number.isFinite(v) && v >= 1.01 ? Math.floor(v * 100) / 100 : null;
  }

  function tick(now) {
    if (!running) return;
    const t = (now - startTime) / 1000;
    mult = Math.floor(Math.pow(Math.E, 0.06 * t) * 100) / 100;
    if (mult < 1) mult = 1;

    multEl.textContent = `${mult.toFixed(2)}×`;
    if (!cashed) {
      subEl.textContent = `+${Bankroll.fmt(Math.floor(bet * mult))}`;
    }
    points.push({ m: Math.min(mult, crashAt) });
    if (points.length > 160) points.shift();
    drawGraph();

    const target = autoOn ? autoTarget() : null;
    if (target && !cashed && mult >= target) {
      cashout();
      return;
    }

    if (mult >= crashAt) {
      crash();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function crash() {
    running = false;
    cancelAnimationFrame(raf);
    mult = crashAt;
    multEl.textContent = `${crashAt.toFixed(2)}×`;
    multEl.className = "crash-multiplier crashed";
    points.push({ m: crashAt });
    drawGraph();
    history.unshift(crashAt);
    history = history.slice(0, 14);
    sessionStorage.setItem("crash-history", JSON.stringify(history));
    paintHistory();
    if (!cashed) {
      Bankroll.outcome("lose");
      subEl.textContent = "";
      setStatus(`Crashed at ${crashAt.toFixed(2)}×`, "lose");
    }
    $("start").disabled = false;
    $("cashout").disabled = true;
    betUI.setDisabled(false);
    autoInput.disabled = false;
  }

  function start() {
    if (running) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    crashAt = rollCrash();
    mult = 1;
    cashed = false;
    running = true;
    points.length = 0;
    points.push({ m: 1 });
    multEl.textContent = "1.00×";
    multEl.className = "crash-multiplier";
    subEl.textContent = `+${Bankroll.fmt(bet)}`;
    setStatus(autoOn ? `Auto out at ${autoTarget()?.toFixed(2) || "—"}×` : "Cash out before it crashes.");
    $("start").disabled = true;
    $("cashout").disabled = false;
    betUI.setDisabled(true);
    autoInput.disabled = true;
    startTime = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function cashout() {
    if (!running || cashed) return;
    cashed = true;
    running = false;
    cancelAnimationFrame(raf);
    const win = Math.floor(bet * mult);
    Bankroll.payout(win);
    Bankroll.outcome("win");
    multEl.className = "crash-multiplier cashed";
    subEl.textContent = `+${Bankroll.fmt(win)}`;
    setStatus(`Cashed out ${mult.toFixed(2)}× · +${Bankroll.fmt(win)}`, "win");
    history.unshift(mult);
    history = history.slice(0, 14);
    sessionStorage.setItem("crash-history", JSON.stringify(history));
    paintHistory();
    drawGraph();
    $("start").disabled = false;
    $("cashout").disabled = true;
    betUI.setDisabled(false);
    autoInput.disabled = false;
  }

  $("start").addEventListener("click", start);
  $("cashout").addEventListener("click", cashout);
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (running && !cashed) cashout();
      else start();
    }
  });
  paintHistory();
  document.addEventListener("themechange", drawGraph);
})();
