(() => {
  // Pip maps for faces 1–6 (3×3 grid indexes 0–8)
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

  function setBet(n) {
    bet = n;
    $("bet-amount").textContent = String(n);
    document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.bet) === n);
    });
  }

  function setPick(p) {
    pick = p;
    document.querySelectorAll(".chip[data-pick]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.pick === p);
    });
  }

  document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy) return;
      setBet(Number(btn.dataset.bet));
    });
  });
  document.querySelectorAll(".chip[data-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy) return;
      setPick(btn.dataset.pick);
    });
  });
  setBet(25);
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

  function roll() {
    if (busy) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    busy = true;
    $("roll").disabled = true;
    document.querySelectorAll(".chip").forEach((b) => {
      b.disabled = true;
    });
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

    let ticks = 0;
    const shake = window.setInterval(() => {
      paintDie(d1, 1 + Math.floor(Math.random() * 6));
      paintDie(d2, 1 + Math.floor(Math.random() * 6));
      ticks += 1;
      if (ticks >= 8) {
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
          setStatus(`Total ${total} · +${win}`, "win");
        } else {
          Bankroll.outcome("lose");
          setStatus(`Total ${total} · no win`, "lose");
        }

        busy = false;
        $("roll").disabled = false;
        document.querySelectorAll(".chip").forEach((c) => {
          c.disabled = false;
        });
        d1.classList.remove("rolling");
        d2.classList.remove("rolling");
      }
    }, 55);
  }

  $("roll").addEventListener("click", roll);
  paintHistory();
})();
