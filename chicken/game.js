(() => {
  const LANES = 10;
  const DIFFS = {
    easy: {
      label: "Easy · safer traffic",
      heat: 0.06,
      base: 0.08,
      stepMult: 1.18,
    },
    medium: {
      label: "Med · 10 lanes · rising heat",
      heat: 0.09,
      base: 0.12,
      stepMult: 1.28,
    },
    hard: {
      label: "Hard · dense traffic",
      heat: 0.13,
      base: 0.18,
      stepMult: 1.42,
    },
  };

  let bet = 25;
  let diff = "medium";
  let phase = "lobby"; // lobby | play | done
  let lane = 0;
  let stake = 0;
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("chicken-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const road = $("road");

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

  function currentMult() {
    if (lane <= 0) return 1;
    return Math.floor(Math.pow(cfg().stepMult, lane) * 100) / 100;
  }

  function hitChance() {
    return Math.min(0.72, cfg().base + lane * cfg().heat);
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 10).forEach((h) => {
      const pill = document.createElement("span");
      const ok = typeof h === "number" ? h >= 1.5 : String(h).startsWith("W");
      pill.className = `pill ${ok ? "high" : "low"}`;
      pill.textContent = typeof h === "number" ? `${h.toFixed(2)}×` : h;
      row.appendChild(pill);
    });
  }

  function paintMeta() {
    $("lane").textContent = String(lane);
    $("mult").textContent = `${currentMult().toFixed(2)}×`;
  }

  function buildRoad() {
    road.replaceChildren();
    for (let i = 0; i <= LANES; i++) {
      const cell = document.createElement("div");
      cell.className = "chicken-lane";
      cell.dataset.lane = String(i);
      if (i === 0) cell.classList.add("start");
      if (i === LANES) cell.classList.add("finish");
      const label = document.createElement("span");
      label.textContent = i === 0 ? "Start" : i === LANES ? "Safe" : String(i);
      cell.appendChild(label);
      road.appendChild(cell);
    }
  }

  function paintRoad(hitAt = -1) {
    [...road.children].forEach((cell, i) => {
      cell.classList.toggle("filled", i > 0 && i <= lane);
      cell.classList.toggle("here", i === lane);
      cell.classList.toggle("hit", i === hitAt);
    });
  }

  function setControls() {
    $("lobby-actions").classList.toggle("hidden", phase === "play");
    $("play-actions").classList.toggle("hidden", phase !== "play");
    betUI.setDisabled(phase === "play");
    document.querySelectorAll("#diff-bar .chip").forEach((b) => {
      b.disabled = phase === "play";
    });
    $("step").disabled = busy || phase !== "play";
    $("cashout").disabled = busy || lane === 0 || phase !== "play";
  }

  function setDiff(next) {
    if (phase === "play" || !DIFFS[next]) return;
    diff = next;
    document.querySelectorAll("#diff-bar .chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.diff === diff);
    });
    $("diff-hint").textContent = cfg().label;
  }

  function start() {
    if (phase === "play") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    stake = bet;
    lane = 0;
    phase = "play";
    paintRoad();
    paintMeta();
    setStatus("Cross a lane — or cash out");
    setControls();
  }

  function bust() {
    phase = "done";
    busy = false;
    Bankroll.outcome("lose");
    history.unshift("X");
    history = history.slice(0, 10);
    sessionStorage.setItem("chicken-history", JSON.stringify(history));
    paintHistory();
    paintRoad(lane);
    setStatus(`Hit on lane ${lane}`, "lose");
    stake = 0;
    setControls();
  }

  function step() {
    if (phase !== "play" || busy) return;
    busy = true;
    setControls();
    const next = lane + 1;
    if (Math.random() < hitChance()) {
      lane = next;
      paintMeta();
      bust();
      busy = false;
      return;
    }
    lane = next;
    paintRoad();
    paintMeta();
    if (lane >= LANES) {
      const m = currentMult();
      const win = Math.floor(stake * m);
      Bankroll.payout(win);
      Bankroll.outcome("win");
      history.unshift(m);
      history = history.slice(0, 10);
      sessionStorage.setItem("chicken-history", JSON.stringify(history));
      paintHistory();
      phase = "done";
      setStatus(`Made it · ${m.toFixed(2)}× · +${Bankroll.fmt(win)}`, "win");
      stake = 0;
      busy = false;
      setControls();
      return;
    }
    setStatus(`Lane ${lane} clear · ${currentMult().toFixed(2)}×`, "win");
    busy = false;
    setControls();
  }

  function cashout() {
    if (phase !== "play" || lane === 0 || busy) return;
    const m = currentMult();
    const win = Math.floor(stake * m);
    Bankroll.payout(win);
    if (win > stake) Bankroll.outcome("win");
    history.unshift(m);
    history = history.slice(0, 10);
    sessionStorage.setItem("chicken-history", JSON.stringify(history));
    paintHistory();
    phase = "done";
    setStatus(`Cashed at lane ${lane} · +${Bankroll.fmt(win)}`, "win");
    stake = 0;
    setControls();
  }

  document.querySelectorAll("#diff-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => setDiff(btn.dataset.diff));
  });
  $("start").addEventListener("click", start);
  $("step").addEventListener("click", step);
  $("cashout").addEventListener("click", cashout);

  buildRoad();
  paintRoad();
  setDiff("medium");
  paintHistory();
  paintMeta();
  setControls();
})();
