(() => {
  const RTP = 0.99;
  let bet = 25;
  let mode = "under"; // under | over
  let target = 50;
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("dice-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const targetInput = $("target");
  const fill = $("fill");
  const thumb = $("thumb");
  const rollEl = $("roll");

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

  function clampTarget(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 50;
    return Math.min(98, Math.max(2, Math.floor(n * 100) / 100));
  }

  function chance() {
    return mode === "under" ? target : 100 - target;
  }

  function payoutMult() {
    const ch = chance();
    return Math.floor((RTP * 10000) / ch) / 100;
  }

  function paint() {
    target = clampTarget(targetInput.value);
    targetInput.value = String(target);
    const ch = chance();
    const pays = payoutMult();
    $("chance").textContent = `${ch.toFixed(2)}%`;
    $("pays").textContent = `${pays.toFixed(2)}×`;

    const pct = target;
    if (mode === "under") {
      fill.style.left = "0%";
      fill.style.width = `${pct}%`;
    } else {
      fill.style.left = `${pct}%`;
      fill.style.width = `${100 - pct}%`;
    }
    thumb.style.left = `${pct}%`;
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

  function setMode(next) {
    if (busy) return;
    mode = next;
    document.querySelectorAll(".chip[data-mode]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.mode === mode);
    });
    paint();
  }

  function play() {
    if (busy) return;
    paint();
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    busy = true;
    $("play").disabled = true;
    betUI.setDisabled(true);
    targetInput.disabled = true;
    setStatus("Rolling…");
    rollEl.classList.remove("win", "lose");
    rollEl.textContent = "…";

    window.setTimeout(() => {
      const roll = Math.floor(Math.random() * 10000) / 100; // 0.00–99.99
      rollEl.textContent = roll.toFixed(2);
      const win =
        mode === "under" ? roll < target : roll > target;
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
      $("play").disabled = false;
      betUI.setDisabled(false);
      targetInput.disabled = false;
    }, 380);
  }

  document.querySelectorAll(".chip[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.mode));
  });
  targetInput.addEventListener("input", paint);
  targetInput.addEventListener("change", paint);
  $("play").addEventListener("click", play);
  paint();
  paintHistory();
})();
