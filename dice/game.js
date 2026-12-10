(() => {
  const RTP = 0.99;
  const MIN_CHANCE = 1;
  const MAX_CHANCE = 95;

  let bet = 25;
  let playMode = "classic"; // classic | range
  let dir = "under"; // under | over
  let target = 50;
  let rangeCount = 1;
  let ranges = [
    { lo: 0, hi: 25 },
    { lo: 75, hi: 100 },
  ];
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("dice-history") || "[]");
  let syncing = false;

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const rollEl = $("roll");
  const zones = $("zones");
  const needle = $("needle");
  const targetInput = $("target");
  const targetSlider = $("target-slider");
  const chanceInput = $("chance-input");
  const multInput = $("mult-input");
  const classicPanel = $("classic-panel");
  const rangePanel = $("range-panel");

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

  function round2(n) {
    return Math.floor(n * 100 + 1e-9) / 100;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function chanceToMult(chance) {
    const ch = clamp(chance, 0.01, 99);
    return round2((RTP * 100) / ch);
  }

  function multToChance(mult) {
    const m = clamp(mult, 1.01, 9900);
    return clamp(round2((RTP * 100) / m), MIN_CHANCE, MAX_CHANCE);
  }

  function classicChance() {
    return dir === "under" ? target : round2(100 - target);
  }

  function normalizeRange(r) {
    let lo = clamp(round2(Number(r.lo) || 0), 0, 99.99);
    let hi = clamp(round2(Number(r.hi) || 0), 0.01, 100);
    if (hi <= lo) hi = round2(Math.min(100, lo + 0.01));
    return { lo, hi };
  }

  function activeRanges() {
    const list = ranges.slice(0, rangeCount).map(normalizeRange);
    // Keep ranges from overlapping by pushing later ones right of earlier ones when possible.
    for (let i = 1; i < list.length; i++) {
      if (list[i].lo < list[i - 1].hi) {
        list[i].lo = list[i - 1].hi;
        if (list[i].hi <= list[i].lo) {
          list[i].hi = round2(Math.min(100, list[i].lo + 1));
        }
      }
    }
    return list;
  }

  function rangeChance() {
    return round2(
      activeRanges().reduce((sum, r) => sum + Math.max(0, r.hi - r.lo), 0)
    );
  }

  function winChance() {
    return playMode === "classic" ? classicChance() : rangeChance();
  }

  function payoutMult() {
    const ch = Math.max(0.01, winChance());
    return chanceToMult(ch);
  }

  function hits(roll) {
    if (playMode === "classic") {
      return dir === "under" ? roll < target : roll > target;
    }
    return activeRanges().some((r) => roll >= r.lo && roll < r.hi);
  }

  function paintZones() {
    zones.replaceChildren();
    const segs =
      playMode === "classic"
        ? dir === "under"
          ? [{ lo: 0, hi: target }]
          : [{ lo: target, hi: 100 }]
        : activeRanges();

    segs.forEach((r) => {
      const el = document.createElement("span");
      el.style.left = `${r.lo}%`;
      el.style.width = `${Math.max(0, r.hi - r.lo)}%`;
      zones.appendChild(el);
    });
  }

  function paintNeedle(at) {
    needle.style.left = `${clamp(at, 0, 100)}%`;
  }

  function paintClassicFields() {
    syncing = true;
    const ch = classicChance();
    const pays = chanceToMult(ch);
    targetInput.value = String(target);
    targetSlider.value = String(target);
    chanceInput.value = ch.toFixed(2);
    multInput.value = pays.toFixed(2);
    $("target-label").textContent = dir === "under" ? "Roll under" : "Roll over";
    $("chance").textContent = `${ch.toFixed(2)}%`;
    $("pays").textContent = `${pays.toFixed(2)}×`;
    syncing = false;
  }

  function paintRangeFields() {
    syncing = true;
    document.querySelectorAll(".dice-range-block").forEach((block) => {
      const idx = Number(block.dataset.range);
      const on = idx < rangeCount;
      block.hidden = !on;
      if (!on) return;
      const r = normalizeRange(ranges[idx]);
      ranges[idx] = r;
      block.querySelector("[data-lo]").value = r.lo.toFixed(2);
      block.querySelector("[data-hi]").value = r.hi.toFixed(2);
    });
    $("add-range").hidden = rangeCount >= 2;
    const ch = Math.max(0.01, rangeChance());
    const pays = chanceToMult(ch);
    $("range-chance").value = ch.toFixed(2);
    $("range-mult").value = pays.toFixed(2);
    $("chance").textContent = `${ch.toFixed(2)}%`;
    $("pays").textContent = `${pays.toFixed(2)}×`;
    syncing = false;
  }

  function paint() {
    classicPanel.hidden = playMode !== "classic";
    rangePanel.hidden = playMode !== "range";
    document.querySelectorAll(".chip[data-playmode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.playmode === playMode);
    });
    document.querySelectorAll(".chip[data-dir]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.dir === dir);
    });
    if (playMode === "classic") paintClassicFields();
    else paintRangeFields();
    paintZones();
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h.win ? "high" : "low"}`;
      pill.textContent = h.roll.toFixed(2);
      row.appendChild(pill);
    });
  }

  function setPlayMode(next) {
    if (busy || autoplay.isRunning()) return;
    playMode = next;
    paint();
  }

  function setDir(next) {
    if (busy || autoplay.isRunning()) return;
    dir = next;
    paint();
  }

  function applyTarget(v) {
    target = clamp(round2(Number(v) || 50), 2, 98);
    paint();
  }

  function applyChance(v) {
    const ch = clamp(round2(Number(v) || classicChance()), MIN_CHANCE, MAX_CHANCE);
    target = dir === "under" ? ch : round2(100 - ch);
    target = clamp(target, 2, 98);
    paint();
  }

  function applyMult(v) {
    applyChance(multToChance(Number(v) || payoutMult()));
  }

  function readRangesFromDom() {
    document.querySelectorAll(".dice-range-block").forEach((block) => {
      const idx = Number(block.dataset.range);
      if (idx >= rangeCount) return;
      ranges[idx] = normalizeRange({
        lo: block.querySelector("[data-lo]").value,
        hi: block.querySelector("[data-hi]").value,
      });
    });
  }

  function setControlsDisabled(disabled) {
    betUI.setDisabled(disabled);
    $("play").disabled = disabled && !autoplay.isRunning();
    if (!autoplay.isRunning()) autoplay.setDisabled(disabled);
    classicPanel.querySelectorAll("input, button").forEach((el) => {
      el.disabled = disabled;
    });
    rangePanel.querySelectorAll("input, button").forEach((el) => {
      el.disabled = disabled;
    });
    document.querySelectorAll(".chip[data-playmode], .chip[data-dir]").forEach((el) => {
      el.disabled = disabled;
    });
  }

  function playRound() {
    if (busy) return Promise.resolve(false);
    if (playMode === "range") readRangesFromDom();
    paint();

    const ch = winChance();
    if (ch < 0.01 || ch > MAX_CHANCE) {
      setStatus("Win chance must be between 1% and 95%.", "lose");
      return Promise.resolve(false);
    }
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return Promise.resolve(false);
    }

    Bankroll.bet(bet);
    busy = true;
    setControlsDisabled(true);
    $("play").disabled = true;
    setStatus("Rolling…");
    rollEl.classList.remove("win", "lose");
    rollEl.textContent = "…";

    return new Promise((resolve) => {
      window.setTimeout(() => {
        const roll = Math.floor(Math.random() * 10000) / 100;
        rollEl.textContent = roll.toFixed(2);
        paintNeedle(roll);
        const win = hits(roll);
        const pays = payoutMult();

        history.unshift({ roll, win });
        history = history.slice(0, 12);
        sessionStorage.setItem("dice-history", JSON.stringify(history));
        paintHistory();

        if (win) {
          const payout = Math.floor(bet * pays);
          Bankroll.payout(payout);
          Bankroll.outcome("win");
          rollEl.classList.add("win");
          setStatus(`${roll.toFixed(2)} · +${Bankroll.fmt(payout)}`, "win");
        } else {
          Bankroll.outcome("lose");
          rollEl.classList.add("lose");
          setStatus(`${roll.toFixed(2)} · no win`, "lose");
        }

        busy = false;
        if (!autoplay.isRunning()) setControlsDisabled(false);
        else {
          // Keep settings locked while autoplaying; only unlock play when stopped.
          $("play").disabled = true;
          betUI.setDisabled(true);
        }
        resolve(true);
      }, 380);
    });
  }

  const autoplay = Autoplay.mount($("auto-mount"), {
    defaultCount: 10,
    gapMs: 480,
    playRound,
    onRunningChange(running) {
      if (!running && !busy) setControlsDisabled(false);
      if (running) {
        classicPanel.querySelectorAll("input, button").forEach((el) => {
          el.disabled = true;
        });
        rangePanel.querySelectorAll("input, button").forEach((el) => {
          el.disabled = true;
        });
        document.querySelectorAll(".chip[data-playmode], .chip[data-dir]").forEach((el) => {
          el.disabled = true;
        });
        $("play").disabled = true;
        betUI.setDisabled(true);
      }
    },
  });

  document.querySelectorAll(".chip[data-playmode]").forEach((btn) => {
    btn.addEventListener("click", () => setPlayMode(btn.dataset.playmode));
  });
  document.querySelectorAll(".chip[data-dir]").forEach((btn) => {
    btn.addEventListener("click", () => setDir(btn.dataset.dir));
  });

  targetSlider.addEventListener("input", () => {
    if (syncing || busy) return;
    applyTarget(targetSlider.value);
  });
  targetInput.addEventListener("change", () => applyTarget(targetInput.value));
  chanceInput.addEventListener("change", () => applyChance(chanceInput.value));
  multInput.addEventListener("change", () => applyMult(multInput.value));

  rangePanel.querySelectorAll("[data-lo], [data-hi]").forEach((input) => {
    input.addEventListener("change", () => {
      if (syncing || busy) return;
      readRangesFromDom();
      paint();
    });
  });

  $("add-range").addEventListener("click", () => {
    if (busy || rangeCount >= 2) return;
    rangeCount = 2;
    paint();
  });
  $("remove-range").addEventListener("click", () => {
    if (busy || rangeCount < 2) return;
    rangeCount = 1;
    paint();
  });

  $("play").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });

  paintNeedle(50);
  paint();
  paintHistory();
})();
