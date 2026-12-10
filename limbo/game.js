(() => {
  const RTP = 0.99;
  let bet = 25;
  let target = 2;
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("limbo-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const resultEl = $("result");
  const targetInput = $("target");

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
    if (!Number.isFinite(n)) return 2;
    return Math.min(1000, Math.max(1.01, Math.floor(n * 100) / 100));
  }

  function chanceFor(t) {
    return Math.min(99, Math.max(0.01, (RTP / t) * 100));
  }

  function paintChance() {
    target = clampTarget(targetInput.value);
    targetInput.value = target.toFixed(2);
    $("target-label").textContent = `${target.toFixed(2)}×`;
    $("chance").textContent = `Win chance ${chanceFor(target).toFixed(2)}% · pays ${target.toFixed(2)}×`;
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((m) => {
      const pill = document.createElement("span");
      pill.className = `pill ${m >= target ? "high" : "low"}`;
      pill.textContent = `${m.toFixed(2)}×`;
      row.appendChild(pill);
    });
  }

  function rollResult() {
    const r = Math.max(1e-9, Math.random());
    return Math.max(1, Math.floor((RTP / r) * 100) / 100);
  }

  function play() {
    if (busy) return;
    paintChance();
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
    resultEl.classList.remove("win", "lose");
    resultEl.textContent = "…";

    window.setTimeout(() => {
      const result = rollResult();
      resultEl.textContent = `${result.toFixed(2)}×`;
      history.unshift(result);
      history = history.slice(0, 12);
      sessionStorage.setItem("limbo-history", JSON.stringify(history));
      paintHistory();

      if (result >= target) {
        const win = Math.floor(bet * target);
        Bankroll.payout(win);
        Bankroll.outcome("win");
        resultEl.classList.add("win");
        setStatus(`Hit ${result.toFixed(2)}× · +${Bankroll.fmt(win)}`, "win");
      } else {
        Bankroll.outcome("lose");
        resultEl.classList.add("lose");
        setStatus(`Busted at ${result.toFixed(2)}×`, "lose");
      }

      busy = false;
      $("play").disabled = false;
      betUI.setDisabled(false);
      targetInput.disabled = false;
    }, 420);
  }

  targetInput.addEventListener("change", paintChance);
  targetInput.addEventListener("input", () => {
    const t = clampTarget(targetInput.value);
    $("target-label").textContent = `${t.toFixed(2)}×`;
    $("chance").textContent = `Win chance ${chanceFor(t).toFixed(2)}% · pays ${t.toFixed(2)}×`;
  });
  $("play").addEventListener("click", play);
  paintChance();
  paintHistory();
})();
