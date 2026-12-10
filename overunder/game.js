(() => {
  const FACES = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const PAYS = { under: 2, over: 2, seven: 5 };

  let bet = 25;
  let pick = "under";
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("overunder-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function setPick(p) {
    pick = p;
    document.querySelectorAll(".chip[data-pick]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pick === p);
    });
  }

  document.querySelectorAll(".chip[data-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy || autoplay.isRunning()) return;
      setPick(btn.dataset.pick);
    });
  });
  setPick("under");

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function paintDie(el, n) {
    el.replaceChildren();
    for (let i = 0; i < 9; i++) {
      const pip = document.createElement("span");
      pip.className = `pip${FACES[n].includes(i) ? " on" : ""}`;
      el.appendChild(pip);
    }
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((n) => {
      const pill = document.createElement("span");
      pill.className = `pill ${n === 7 ? "high" : n > 7 ? "high" : "low"}`;
      pill.textContent = String(n);
      row.appendChild(pill);
    });
  }

  paintDie($("die1"), 1);
  paintDie($("die2"), 1);

  function setLocked(locked) {
    betUI.setDisabled(locked);
    $("roll").disabled = locked;
    document.querySelectorAll(".chip[data-pick]").forEach((b) => {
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
    setStatus("Rolling…");

    const a = 1 + Math.floor(Math.random() * 6);
    const b = 1 + Math.floor(Math.random() * 6);
    const total = a + b;

    const d1 = $("die1");
    const d2 = $("die2");
    d1.classList.remove("rolling");
    d2.classList.remove("rolling");
    void d1.offsetWidth;
    d1.classList.add("rolling");
    d2.classList.add("rolling");

    return new Promise((resolve) => {
      let ticks = 0;
      const shake = window.setInterval(() => {
        paintDie(d1, 1 + Math.floor(Math.random() * 6));
        paintDie(d2, 1 + Math.floor(Math.random() * 6));
        ticks += 1;
        if (ticks < 8) return;
        window.clearInterval(shake);
        paintDie(d1, a);
        paintDie(d2, b);
        $("total").textContent = String(total);
        history.unshift(total);
        history = history.slice(0, 12);
        sessionStorage.setItem("overunder-history", JSON.stringify(history));
        paintHistory();

        const hit =
          (pick === "under" && total < 7) ||
          (pick === "over" && total > 7) ||
          (pick === "seven" && total === 7);

        if (hit) {
          const win = bet * PAYS[pick];
          Bankroll.payout(win);
          Bankroll.outcome("win");
          setStatus(`Total ${total} · +${Bankroll.fmt(win)}`, "win");
        } else {
          Bankroll.outcome("lose");
          setStatus(`Total ${total} · no win`, "lose");
        }

        busy = false;
        d1.classList.remove("rolling");
        d2.classList.remove("rolling");
        if (!autoplay.isRunning()) setLocked(false);
        resolve(true);
      }, 55);
    });
  }

  const autoplay = Autoplay.mount($("auto-mount"), {
    defaultCount: 10,
    gapMs: 280,
    playRound,
    onRunningChange(running) {
      if (!running && !busy) setLocked(false);
      if (running) setLocked(true);
    },
  });

  $("roll").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });
  paintHistory();
})();
