(() => {
  let bet = 25;
  let holding = false;
  let armed = false;
  let mult = 1;
  let popAt = 1;
  let raf = 0;
  let startTime = 0;
  let history = JSON.parse(sessionStorage.getItem("rush-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const multEl = $("mult");
  const fill = $("fill");
  const meter = $("meter");
  const sub = $("sub");
  const holdBtn = $("hold");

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

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((m) => {
      const pill = document.createElement("span");
      pill.className = `pill ${m >= 2 ? "high" : "low"}`;
      pill.textContent = `${m.toFixed(2)}×`;
      row.appendChild(pill);
    });
  }

  function rollPop() {
    const r = Math.random();
    if (r < 0.04) return 1.05;
    const raw = 0.96 / (1 - r);
    return Math.max(1.08, Math.floor(raw * 100) / 100);
  }

  function setControls(locked) {
    betUI.setDisabled(locked);
  }

  function startHold(e) {
    e.preventDefault();
    if (holding || armed) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    try {
      holdBtn.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    Bankroll.bet(bet);
    holding = true;
    armed = true;
    popAt = rollPop();
    mult = 1;
    startTime = performance.now();
    multEl.textContent = "1.00×";
    multEl.className = "crash-multiplier";
    multEl.style.position = "static";
    multEl.style.fontSize = "3rem";
    sub.textContent = `+${Bankroll.fmt(bet)}`;
    fill.style.width = "0%";
    meter.classList.remove("hot");
    setStatus("Climbing… release to cash out before it pops");
    setControls(true);
    raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (!holding) return;
    const t = (now - startTime) / 1000;
    mult = Math.floor(Math.pow(Math.E, 0.085 * t) * 100) / 100;
    if (mult < 1) mult = 1;

    multEl.textContent = `${mult.toFixed(2)}×`;
    sub.textContent = `+${Bankroll.fmt(Math.floor(bet * mult))}`;
    const pct = Math.min(100, ((mult - 1) / Math.max(popAt - 1, 0.01)) * 100);
    fill.style.width = `${pct}%`;
    meter.classList.toggle("hot", pct > 75);

    if (mult >= popAt) {
      pop();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  function pop() {
    holding = false;
    cancelAnimationFrame(raf);
    mult = popAt;
    multEl.textContent = `${popAt.toFixed(2)}×`;
    multEl.classList.add("crashed");
    fill.style.width = "100%";
    meter.classList.add("hot");
    sub.textContent = "";
    Bankroll.outcome("lose");
    setStatus(`Popped at ${popAt.toFixed(2)}×`, "lose");
    history.unshift(popAt);
    history = history.slice(0, 12);
    sessionStorage.setItem("rush-history", JSON.stringify(history));
    paintHistory();
    armed = false;
    setControls(false);
  }

  function release() {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(raf);
    const win = Math.floor(bet * mult);
    Bankroll.payout(win);
    if (win > bet) Bankroll.outcome("win");
    else if (win < bet) Bankroll.outcome("lose");
    multEl.classList.add("cashed");
    sub.textContent = `+${Bankroll.fmt(win)}`;
    const kind = win > bet ? "win" : win < bet ? "lose" : "push";
    setStatus(`Cashed ${mult.toFixed(2)}× · +${Bankroll.fmt(win)}`, kind);
    history.unshift(mult);
    history = history.slice(0, 12);
    sessionStorage.setItem("rush-history", JSON.stringify(history));
    paintHistory();
    armed = false;
    setControls(false);
  }

  holdBtn.addEventListener("pointerdown", startHold);
  holdBtn.addEventListener("pointerup", release);
  holdBtn.addEventListener("pointerleave", () => {
    if (holding) release();
  });
  holdBtn.addEventListener("pointercancel", () => {
    if (holding) release();
  });
  // prevent context menu on long press
  holdBtn.addEventListener("contextmenu", (e) => e.preventDefault());

  paintHistory();
})();
