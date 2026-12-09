(() => {
  const FACES = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  let bet = 25;
  let side = "pass"; // pass | dont
  let point = null;
  let stake = 0;
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("craps-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function setSide(s) {
    if (point != null) return;
    side = s;
    document.querySelectorAll(".chip[data-side]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.side === s);
    });
  }

  document.querySelectorAll(".chip[data-side]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy || point != null) return;
      setSide(btn.dataset.side);
    });
  });
  setSide("pass");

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
      pill.className = `pill ${n === 7 ? "low" : n === point ? "high" : ""}`;
      pill.textContent = String(n);
      row.appendChild(pill);
    });
  }

  function paintPoint() {
    const label = $("point-label");
    if (point == null) {
      label.textContent = "Come-out";
      label.classList.remove("is-point");
    } else {
      label.textContent = `Point ${point}`;
      label.classList.add("is-point");
    }
    betUI.setDisabled(point != null);
    document.querySelectorAll(".chip[data-side]").forEach((b) => {
      b.disabled = point != null;
    });
    $("roll").textContent = point == null ? "Roll" : "Roll for point";
  }

  function win(amount, message) {
    Bankroll.payout(amount);
    Bankroll.outcome("win");
    setStatus(message, "win");
    stake = 0;
    point = null;
    paintPoint();
  }

  function lose(message) {
    Bankroll.outcome("lose");
    setStatus(message, "lose");
    stake = 0;
    point = null;
    paintPoint();
  }

  function push(message) {
    Bankroll.payout(stake);
    setStatus(message, "push");
    stake = 0;
    point = null;
    paintPoint();
  }

  function rollOnce() {
    return [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
  }

  function resolveComeOut(total) {
    if (side === "pass") {
      if (total === 7 || total === 11) {
        win(stake * 2, `${total} · pass wins · +${Bankroll.fmt(stake * 2)}`);
        return;
      }
      if (total === 2 || total === 3 || total === 12) {
        lose(`${total} · craps · pass loses`);
        return;
      }
      point = total;
      paintPoint();
      setStatus(`Point is ${point}. Roll ${point} before 7.`);
      return;
    }

    // Don't Pass
    if (total === 2 || total === 3) {
      win(stake * 2, `${total} · don't pass wins · +${Bankroll.fmt(stake * 2)}`);
      return;
    }
    if (total === 12) {
      push(`${total} · don't pass push`);
      return;
    }
    if (total === 7 || total === 11) {
      lose(`${total} · don't pass loses`);
      return;
    }
    point = total;
    paintPoint();
    setStatus(`Point is ${point}. Don't pass needs 7 before ${point}.`);
  }

  function resolvePoint(total) {
    if (side === "pass") {
      if (total === point) {
        win(stake * 2, `${total} · hit the point · +${Bankroll.fmt(stake * 2)}`);
      } else if (total === 7) {
        lose(`${total} · seven out`);
      } else {
        setStatus(`${total} · still shooting for ${point}`);
      }
      return;
    }

    if (total === 7) {
      win(stake * 2, `${total} · seven · don't pass wins · +${Bankroll.fmt(stake * 2)}`);
    } else if (total === point) {
      lose(`${total} · point hits · don't pass loses`);
    } else {
      setStatus(`${total} · waiting on 7 before ${point}`);
    }
  }

  function roll() {
    if (busy) return;

    if (point == null) {
      if (!Bankroll.canBet(bet)) {
        setStatus("Not enough chips.", "lose");
        return;
      }
      Bankroll.bet(bet);
      stake = bet;
    }

    busy = true;
    $("roll").disabled = true;
    setStatus("Rolling…");

    const [a, b] = rollOnce();
    const total = a + b;
    paintDie($("die1"), a);
    paintDie($("die2"), b);
    $("total").textContent = String(total);

    history.unshift(total);
    history = history.slice(0, 12);
    sessionStorage.setItem("craps-history", JSON.stringify(history));
    paintHistory();

    window.setTimeout(() => {
      if (point == null && stake) resolveComeOut(total);
      else resolvePoint(total);
      busy = false;
      $("roll").disabled = false;
    }, 280);
  }

  paintDie($("die1"), 6);
  paintDie($("die2"), 1);
  paintHistory();
  paintPoint();
  $("roll").addEventListener("click", roll);
})();
