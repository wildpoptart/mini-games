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
      if (busy) return;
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

  function flip() {
    if (busy) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    busy = true;
    $("flip").disabled = true;
    betUI.setDisabled(true);
    document.querySelectorAll(".chip[data-side]").forEach((b) => {
      b.disabled = true;
    });
    setStatus("Flipping…");

    const result = Math.random() < 0.5 ? "heads" : "tails";
    coin.classList.remove("spinning");
    void coin.offsetWidth;
    coin.classList.add("spinning");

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
      $("flip").disabled = false;
      betUI.setDisabled(false);
      document.querySelectorAll(".chip[data-side]").forEach((b) => {
        b.disabled = false;
      });
      coin.classList.remove("spinning");
    }, 900);
  }

  $("flip").addEventListener("click", flip);
  paintHistory();
})();
