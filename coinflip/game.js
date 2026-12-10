(() => {
  let bet = 25;
  let side = "heads";
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("coinflip-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const coin = $("coin");
  const label = $("coin-label");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function setSide(s) {
    side = s;
    document.querySelectorAll(".chip[data-side]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.side === s);
    });
  }

  document.querySelectorAll(".chip[data-side]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy || autoplay.isRunning()) return;
      setSide(btn.dataset.side);
    });
  });
  setSide("heads");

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
    history.slice(0, 12).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h === "H" ? "high" : "low"}`;
      pill.textContent = h;
      row.appendChild(pill);
    });
  }

  function setLocked(locked) {
    betUI.setDisabled(locked);
    $("flip").disabled = locked;
    document.querySelectorAll(".chip[data-side]").forEach((b) => {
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
    setStatus("Flipping…");

    const result = Math.random() < 0.5 ? "heads" : "tails";
    coin.classList.remove("spinning");
    void coin.offsetWidth;
    coin.classList.add("spinning");

    return new Promise((resolve) => {
      window.setTimeout(() => {
        label.textContent = result === "heads" ? "H" : "T";
        history.unshift(result === "heads" ? "H" : "T");
        history = history.slice(0, 12);
        sessionStorage.setItem("coinflip-history", JSON.stringify(history));
        paintHistory();

        if (result === side) {
          const win = Math.floor(bet * 1.95);
          Bankroll.payout(win);
          Bankroll.outcome("win");
          setStatus(`${result === "heads" ? "Heads" : "Tails"} · +${Bankroll.fmt(win)}`, "win");
        } else {
          Bankroll.outcome("lose");
          setStatus(`${result === "heads" ? "Heads" : "Tails"} · no win`, "lose");
        }

        busy = false;
        coin.classList.remove("spinning");
        if (!autoplay.isRunning()) setLocked(false);
        resolve(true);
      }, 900);
    });
  }

  const autoplay = Autoplay.mount($("auto-mount"), {
    defaultCount: 10,
    gapMs: 250,
    playRound,
    onRunningChange(running) {
      if (!running && !busy) setLocked(false);
      if (running) setLocked(true);
    },
  });

  $("flip").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });
  paintHistory();
})();
