(() => {
  const WHEEL = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24,
    16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];
  const RED = new Set([
    1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
  ]);

  const OUTSIDE = [
    { id: "red", label: "Red", payout: 2 },
    { id: "black", label: "Black", payout: 2 },
    { id: "even", label: "Even", payout: 2 },
    { id: "odd", label: "Odd", payout: 2 },
    { id: "low", label: "1–18", payout: 2 },
    { id: "high", label: "19–36", payout: 2 },
  ];
  const DOZENS = [
    { id: "d1", label: "1st 12", payout: 3 },
    { id: "d2", label: "2nd 12", payout: 3 },
    { id: "d3", label: "3rd 12", payout: 3 },
  ];
  const COLUMNS = [
    { id: "c1", label: "Col 1 · 2:1", payout: 3 },
    { id: "c2", label: "Col 2 · 2:1", payout: 3 },
    { id: "c3", label: "Col 3 · 2:1", payout: 3 },
  ];

  let chip = 25;
  let bets = {}; // pick -> amount
  let lastBets = {};
  let undoStack = [];
  let spinning = false;
  let rotation = 0;
  let history = JSON.parse(sessionStorage.getItem("roulette-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const wheel = $("wheel");
  const status = $("status");
  const result = $("result");

  function setChip(n) {
    chip = n;
    $("chip-amount").textContent = String(n);
    document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.bet) === n);
    });
  }

  document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (spinning) return;
      setChip(Number(btn.dataset.bet));
    });
  });
  setChip(25);

  function tableTotal() {
    return Object.values(bets).reduce((a, b) => a + b, 0);
  }

  function paintTableTotal() {
    $("table-total").textContent = String(tableTotal());
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 14).forEach((n) => {
      const pill = document.createElement("span");
      const color = n === 0 ? "high" : RED.has(n) ? "low" : "";
      pill.className = `pill ${color}`;
      pill.textContent = String(n);
      if (n !== 0 && RED.has(n)) pill.style.color = "var(--red)";
      if (n !== 0 && !RED.has(n)) pill.classList.remove("low");
      row.appendChild(pill);
    });
  }

  function paintBets() {
    document.querySelectorAll(".bet-cell").forEach((btn) => {
      const pick = btn.dataset.pick;
      const amt = bets[pick] || 0;
      btn.classList.toggle("has-bet", amt > 0);
      let badge = btn.querySelector(".chip-badge");
      if (amt > 0) {
        if (!badge) {
          badge = document.createElement("span");
          badge.className = "chip-badge";
          btn.appendChild(badge);
        }
        badge.textContent = String(amt);
      } else if (badge) {
        badge.remove();
      }
    });
    paintTableTotal();
  }

  function addBet(pick) {
    if (spinning) return;
    if (!Bankroll.canBet(chip)) {
      status.textContent = "Not enough chips.";
      status.className = "status lose";
      return;
    }
    Bankroll.bet(chip);
    undoStack.push({ pick, amount: chip });
    bets[pick] = (bets[pick] || 0) + chip;
    status.textContent = "Ready to spin";
    status.className = "status";
    paintBets();
  }

  function payoutFor(pick) {
    if (pick.startsWith("n")) return 36;
    const all = [...OUTSIDE, ...DOZENS, ...COLUMNS];
    return all.find((o) => o.id === pick)?.payout || 2;
  }

  function hits(num, pick) {
    if (pick.startsWith("n")) return Number(pick.slice(1)) === num;
    if (num === 0) return false;
    if (pick === "red") return RED.has(num);
    if (pick === "black") return !RED.has(num);
    if (pick === "even") return num % 2 === 0;
    if (pick === "odd") return num % 2 === 1;
    if (pick === "low") return num >= 1 && num <= 18;
    if (pick === "high") return num >= 19 && num <= 36;
    if (pick === "d1") return num >= 1 && num <= 12;
    if (pick === "d2") return num >= 13 && num <= 24;
    if (pick === "d3") return num >= 25 && num <= 36;
    if (pick === "c1") return num % 3 === 1;
    if (pick === "c2") return num % 3 === 2;
    if (pick === "c3") return num % 3 === 0;
    return false;
  }

  // Build number grid in roulette order: rows of 3, bottom to... standard is 1-3 top? Use 3 columns ascending
  const numbersEl = $("numbers");
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 3; col++) {
      const n = row * 3 + col + 1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "bet-cell";
      btn.dataset.pick = `n${n}`;
      btn.textContent = String(n);
      if (RED.has(n)) btn.classList.add("red-num");
      btn.addEventListener("click", () => addBet(`n${n}`));
      numbersEl.appendChild(btn);
    }
  }

  document.querySelector(".bet-cell.zero").addEventListener("click", () => addBet("n0"));

  const columnsEl = $("columns");
  COLUMNS.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bet-cell";
    btn.dataset.pick = c.id;
    btn.textContent = c.label;
    btn.addEventListener("click", () => addBet(c.id));
    columnsEl.appendChild(btn);
  });

  const outsideEl = $("outside");
  OUTSIDE.forEach((o) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bet-cell";
    btn.dataset.pick = o.id;
    btn.textContent = o.label;
    btn.addEventListener("click", () => addBet(o.id));
    outsideEl.appendChild(btn);
  });

  const dozensEl = $("dozens");
  DOZENS.forEach((d) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "bet-cell";
    btn.dataset.pick = d.id;
    btn.textContent = d.label;
    btn.addEventListener("click", () => addBet(d.id));
    dozensEl.appendChild(btn);
  });

  function clearBets(refund) {
    if (spinning) return;
    if (refund) {
      Bankroll.payout(tableTotal());
    }
    bets = {};
    undoStack = [];
    paintBets();
    status.textContent = "Place chips on the table";
    status.className = "status";
  }

  function undo() {
    if (spinning || !undoStack.length) return;
    const last = undoStack.pop();
    bets[last.pick] -= last.amount;
    if (bets[last.pick] <= 0) delete bets[last.pick];
    Bankroll.payout(last.amount);
    paintBets();
  }

  function rebet() {
    if (spinning) return;
    if (!Object.keys(lastBets).length) {
      status.textContent = "Nothing to rebet.";
      status.className = "status lose";
      return;
    }
    clearBets(true);
    const total = Object.values(lastBets).reduce((a, b) => a + b, 0);
    if (!Bankroll.canBet(total)) {
      status.textContent = "Not enough chips to rebet.";
      status.className = "status lose";
      return;
    }
    Bankroll.bet(total);
    bets = { ...lastBets };
    undoStack = Object.entries(bets).map(([pick, amount]) => ({ pick, amount }));
    paintBets();
    status.textContent = "Ready to spin";
    status.className = "status";
  }

  function spin() {
    if (spinning) return;
    if (!tableTotal()) {
      status.textContent = "Place a bet first.";
      status.className = "status lose";
      return;
    }

    spinning = true;
    $("spin").disabled = true;
    status.textContent = "Spinning…";
    status.className = "status";
    lastBets = { ...bets };

    const index = Math.floor(Math.random() * WHEEL.length);
    const landed = WHEEL[index];
    const segment = 360 / WHEEL.length;
    rotation = 360 * 6 + (360 - index * segment) + (Math.random() * segment * 0.4 - segment * 0.2);
    wheel.style.transform = `rotate(${rotation}deg)`;

    window.setTimeout(() => {
      result.textContent = String(landed);
      result.style.color =
        landed === 0 ? "var(--win)" : RED.has(landed) ? "var(--red)" : "var(--ink)";

      history.unshift(landed);
      history = history.slice(0, 14);
      sessionStorage.setItem("roulette-history", JSON.stringify(history));
      paintHistory();

      let won = 0;
      Object.entries(bets).forEach(([pick, amount]) => {
        if (hits(landed, pick)) won += amount * payoutFor(pick);
      });

      if (won > 0) {
        Bankroll.payout(won);
        Bankroll.outcome("win");
        status.textContent = `Win +${won}`;
        status.className = "status win";
      } else {
        Bankroll.outcome("lose");
        status.textContent = "No win.";
        status.className = "status lose";
      }

      bets = {};
      undoStack = [];
      paintBets();
      spinning = false;
      $("spin").disabled = false;
    }, 4100);
  }

  $("spin").addEventListener("click", spin);
  $("clear").addEventListener("click", () => clearBets(true));
  $("undo").addEventListener("click", undo);
  $("rebet").addEventListener("click", rebet);
  paintHistory();
  paintBets();
})();
