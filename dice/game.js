(() => {
  const RTP = 0.99;
  const MIN_CHANCE = 1;
  const MAX_CHANCE = 95;
  const MIN_WIDTH = 1;

  let bet = 25;
  /** @type {'between'|'split'|'under'|'over'} */
  let layout = "between";
  let ranges = [{ lo: 25, hi: 75 }];
  let busy = false;
  let syncing = false;
  let drag = null;
  let history = JSON.parse(sessionStorage.getItem("dice-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const rollEl = $("roll");
  const track = $("track");
  const zones = $("zones");
  const needle = $("needle");
  const loInput = $("lo-input");
  const hiInput = $("hi-input");
  const thresholdInput = $("threshold-input");
  const chanceInput = $("chance-input");
  const multInput = $("mult-input");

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
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function chanceToMult(chance) {
    const ch = clamp(chance, 0.01, 99);
    return round2((RTP * 100) / ch);
  }

  function multToChance(mult) {
    const m = clamp(Number(mult) || 2, 1.01, 9900);
    return clamp(round2((RTP * 100) / m), MIN_CHANCE, MAX_CHANCE);
  }

  function normalizeRange(r) {
    let lo = clamp(round2(r.lo), 0, 100 - MIN_WIDTH);
    let hi = clamp(round2(r.hi), MIN_WIDTH, 100);
    if (hi - lo < MIN_WIDTH) hi = round2(lo + MIN_WIDTH);
    if (hi > 100) {
      hi = 100;
      lo = round2(100 - MIN_WIDTH);
    }
    return { lo, hi };
  }

  function sortedRanges() {
    return ranges.map(normalizeRange).sort((a, b) => a.lo - b.lo);
  }

  function winChance() {
    return round2(sortedRanges().reduce((sum, r) => sum + (r.hi - r.lo), 0));
  }

  function payoutMult() {
    return chanceToMult(Math.max(0.01, winChance()));
  }

  function hits(roll) {
    return sortedRanges().some((r) => roll >= r.lo && roll < r.hi);
  }

  function neighborBounds(idx) {
    const list = sortedRanges();
    const prev = list[idx - 1];
    const next = list[idx + 1];
    return {
      minLo: prev ? prev.hi : 0,
      maxHi: next ? next.lo : 100,
    };
  }

  function applyLayout(next, keepChance = true) {
    const ch = keepChance ? clamp(winChance(), MIN_CHANCE, MAX_CHANCE) : 50;
    layout = next;
    if (layout === "under") {
      ranges = [{ lo: 0, hi: clamp(ch, MIN_WIDTH, 98) }];
    } else if (layout === "over") {
      const lo = clamp(round2(100 - ch), 2, 100 - MIN_WIDTH);
      ranges = [{ lo, hi: 100 }];
    } else if (layout === "between") {
      const width = clamp(ch, MIN_WIDTH, MAX_CHANCE);
      const lo = round2((100 - width) / 2);
      ranges = [{ lo, hi: round2(lo + width) }];
    } else {
      const half = clamp(round2(ch / 2), MIN_WIDTH, 47.5);
      ranges = [
        { lo: 0, hi: half },
        { lo: round2(100 - half), hi: 100 },
      ];
    }
    paint();
  }

  function setPrimaryRange(lo, hi) {
    const r = normalizeRange({ lo, hi });
    if (layout === "under") {
      ranges = [{ lo: 0, hi: clamp(r.hi, MIN_WIDTH, 98) }];
    } else if (layout === "over") {
      ranges = [{ lo: clamp(r.lo, 2, 100 - MIN_WIDTH), hi: 100 }];
    } else if (layout === "between") {
      ranges = [r];
    } else {
      const list = sortedRanges();
      list[0] = r;
      ranges = list;
      resolveOverlaps();
    }
    paint();
  }

  function resolveOverlaps() {
    const list = sortedRanges();
    for (let i = 1; i < list.length; i++) {
      if (list[i].lo < list[i - 1].hi) {
        list[i].lo = list[i - 1].hi;
        if (list[i].hi - list[i].lo < MIN_WIDTH) {
          list[i].hi = round2(Math.min(100, list[i].lo + MIN_WIDTH));
        }
      }
    }
    ranges = list;
  }

  function setChanceCentered(chance) {
    const ch = clamp(round2(chance), MIN_CHANCE, MAX_CHANCE);
    if (layout === "under") {
      ranges = [{ lo: 0, hi: ch }];
    } else if (layout === "over") {
      ranges = [{ lo: round2(100 - ch), hi: 100 }];
    } else if (layout === "between") {
      const lo = round2((100 - ch) / 2);
      ranges = [{ lo, hi: round2(lo + ch) }];
    } else {
      const half = round2(ch / 2);
      ranges = [
        { lo: 0, hi: half },
        { lo: round2(100 - half), hi: 100 },
      ];
    }
    paint();
  }

  function ptrToValue(clientX) {
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return clamp(round2(((clientX - rect.left) / rect.width) * 100), 0, 100);
  }

  function paintZones() {
    zones.replaceChildren();
    const list = sortedRanges();
    list.forEach((r, idx) => {
      const zone = document.createElement("div");
      zone.className = "dice-zone";
      zone.dataset.idx = String(idx);
      zone.style.left = `${r.lo}%`;
      zone.style.width = `${Math.max(0, r.hi - r.lo)}%`;
      zone.title = "Drag to move range";

      const left = document.createElement("button");
      left.type = "button";
      left.className = "dice-handle dice-handle-lo";
      left.dataset.idx = String(idx);
      left.dataset.edge = "lo";
      left.setAttribute("aria-label", `Range ${idx + 1} low handle`);
      left.hidden = layout === "under";

      const right = document.createElement("button");
      right.type = "button";
      right.className = "dice-handle dice-handle-hi";
      right.dataset.idx = String(idx);
      right.dataset.edge = "hi";
      right.setAttribute("aria-label", `Range ${idx + 1} high handle`);
      right.hidden = layout === "over";

      zone.append(left, right);
      zones.appendChild(zone);
    });
  }

  function paintFields() {
    syncing = true;
    const list = sortedRanges();
    const primary = list[0];
    const ch = winChance();
    const pays = chanceToMult(ch);

    $("between-fields").hidden = layout === "under" || layout === "over";
    $("threshold-field").hidden = layout !== "under" && layout !== "over";
    $("split-note").hidden = layout !== "split";

    if (layout === "under" || layout === "over") {
      $("threshold-label").textContent = layout === "under" ? "Roll under" : "Roll over";
      thresholdInput.value = (layout === "under" ? primary.hi : primary.lo).toFixed(2);
    } else {
      loInput.value = primary.lo.toFixed(2);
      hiInput.value = primary.hi.toFixed(2);
    }

    if (layout === "split" && list[1]) {
      $("range2-label").textContent = `${list[1].lo.toFixed(2)}–${list[1].hi.toFixed(2)}`;
    }

    chanceInput.value = ch.toFixed(2);
    multInput.value = pays.toFixed(2);
    syncing = false;
  }

  function paintPresets() {
    document.querySelectorAll(".dice-preset").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.layout === layout);
    });
  }

  function paint() {
    ranges = sortedRanges();
    paintZones();
    paintFields();
    paintPresets();
  }

  function paintNeedle(at) {
    needle.style.left = `${clamp(at, 0, 100)}%`;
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

  function canEdit() {
    return !busy && !autoplay.isRunning();
  }

  function beginDrag(kind, idx, edge, clientX) {
    if (!canEdit()) return;
    const list = sortedRanges();
    const r = list[idx];
    if (!r) return;
    drag = {
      kind,
      idx,
      edge,
      startX: clientX,
      startLo: r.lo,
      startHi: r.hi,
      width: round2(r.hi - r.lo),
      origin: ptrToValue(clientX),
    };
    track.classList.add("dragging");
    document.body.classList.add("dice-dragging");
  }

  function moveDrag(clientX) {
    if (!drag) return;
    const list = sortedRanges();
    const { minLo, maxHi } = neighborBounds(drag.idx);
    const value = ptrToValue(clientX);

    if (drag.kind === "handle") {
      let { lo, hi } = list[drag.idx];
      if (drag.edge === "lo") {
        if (layout === "under") return;
        lo = clamp(value, minLo, hi - MIN_WIDTH);
        if (layout === "over") hi = 100;
      } else {
        if (layout === "over") return;
        hi = clamp(value, lo + MIN_WIDTH, maxHi);
        if (layout === "under") lo = 0;
      }
      list[drag.idx] = normalizeRange({ lo, hi });
    } else {
      // Move whole zone, keep width.
      let lo = round2(drag.startLo + (value - drag.origin));
      let hi = round2(lo + drag.width);
      if (layout === "under") {
        lo = 0;
        hi = clamp(hi, MIN_WIDTH, maxHi);
      } else if (layout === "over") {
        hi = 100;
        lo = clamp(lo, minLo, 100 - MIN_WIDTH);
      } else {
        if (lo < minLo) {
          lo = minLo;
          hi = round2(lo + drag.width);
        }
        if (hi > maxHi) {
          hi = maxHi;
          lo = round2(hi - drag.width);
        }
      }
      list[drag.idx] = normalizeRange({ lo, hi });
    }

    ranges = list;
    // Live chance clamp: if total chance exceeds max, shrink sibling in split? skip — neighbor bounds prevent overlap.
    if (winChance() > MAX_CHANCE) {
      // Pull this range back toward start width.
      const r = ranges[drag.idx];
      const over = winChance() - MAX_CHANCE;
      if (drag.kind === "handle" && drag.edge === "hi") {
        r.hi = round2(r.hi - over);
      } else if (drag.kind === "handle" && drag.edge === "lo") {
        r.lo = round2(r.lo + over);
      }
      ranges[drag.idx] = normalizeRange(r);
    }
    paint();
  }

  function endDrag() {
    if (!drag) return;
    drag = null;
    track.classList.remove("dragging");
    document.body.classList.remove("dice-dragging");
    paint();
  }

  track.addEventListener("pointerdown", (e) => {
    if (!canEdit()) return;
    const handle = e.target.closest(".dice-handle");
    const zone = e.target.closest(".dice-zone");
    if (handle) {
      e.preventDefault();
      handle.setPointerCapture?.(e.pointerId);
      beginDrag("handle", Number(handle.dataset.idx), handle.dataset.edge, e.clientX);
    } else if (zone) {
      e.preventDefault();
      zone.setPointerCapture?.(e.pointerId);
      beginDrag("move", Number(zone.dataset.idx), null, e.clientX);
    }
  });

  window.addEventListener("pointermove", (e) => {
    if (!drag) return;
    e.preventDefault();
    moveDrag(e.clientX);
  });

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  function setControlsDisabled(disabled) {
    betUI.setDisabled(disabled);
    $("play").disabled = disabled && !autoplay.isRunning();
    if (!autoplay.isRunning()) autoplay.setDisabled(disabled);
    $("fields").querySelectorAll("input").forEach((el) => {
      el.disabled = disabled;
    });
    document.querySelectorAll(".dice-preset").forEach((el) => {
      el.disabled = disabled;
    });
    track.classList.toggle("locked", disabled);
  }

  function playRound() {
    if (busy) return Promise.resolve(false);
    paint();
    const ch = winChance();
    if (ch < MIN_CHANCE || ch > MAX_CHANCE) {
      setStatus(`Win chance must be ${MIN_CHANCE}%–${MAX_CHANCE}%.`, "lose");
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
      if (running) setControlsDisabled(true);
    },
  });

  document.querySelectorAll(".dice-preset").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!canEdit()) return;
      applyLayout(btn.dataset.layout);
    });
  });

  loInput.addEventListener("change", () => {
    if (syncing || !canEdit()) return;
    setPrimaryRange(loInput.value, hiInput.value);
  });
  hiInput.addEventListener("change", () => {
    if (syncing || !canEdit()) return;
    setPrimaryRange(loInput.value, hiInput.value);
  });
  thresholdInput.addEventListener("change", () => {
    if (syncing || !canEdit()) return;
    const v = clamp(round2(thresholdInput.value), 2, 98);
    if (layout === "under") setPrimaryRange(0, v);
    else setPrimaryRange(v, 100);
  });
  chanceInput.addEventListener("change", () => {
    if (syncing || !canEdit()) return;
    setChanceCentered(chanceInput.value);
  });
  multInput.addEventListener("change", () => {
    if (syncing || !canEdit()) return;
    setChanceCentered(multToChance(multInput.value));
  });

  $("play").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });

  paintNeedle(50);
  paint();
  paintHistory();
})();
