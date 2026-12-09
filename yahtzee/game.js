(() => {
  const FACES = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };

  const UPPER = [
    { id: "ones", label: "Aces", face: 1 },
    { id: "twos", label: "Twos", face: 2 },
    { id: "threes", label: "Threes", face: 3 },
    { id: "fours", label: "Fours", face: 4 },
    { id: "fives", label: "Fives", face: 5 },
    { id: "sixes", label: "Sixes", face: 6 },
  ];

  const LOWER = [
    { id: "threeKind", label: "3 of a kind" },
    { id: "fourKind", label: "4 of a kind" },
    { id: "fullHouse", label: "Full house" },
    { id: "smallStraight", label: "Sm. straight" },
    { id: "largeStraight", label: "Lg. straight" },
    { id: "yahtzee", label: "Yahtzee" },
    { id: "chance", label: "Chance" },
  ];

  const CATEGORIES = [...UPPER, ...LOWER];
  const PAR = 200;

  let bet = 50;
  let buyIn = 0;
  let phase = "lobby"; // lobby | turn | done
  let rollsLeft = 3;
  let dice = [0, 0, 0, 0, 0];
  let held = [false, false, false, false, false];
  let scores = emptyScores();
  let yahtzeeBonus = 0;
  let history = JSON.parse(sessionStorage.getItem("yahtzee-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const diceRow = $("dice");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 50,
    onChange: (n) => {
      bet = n;
    },
  });

  function emptyScores() {
    const s = {};
    CATEGORIES.forEach((c) => {
      s[c.id] = null;
    });
    return s;
  }

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function counts(vals) {
    const c = [0, 0, 0, 0, 0, 0, 0];
    vals.forEach((v) => {
      c[v] += 1;
    });
    return c;
  }

  function sum(vals) {
    return vals.reduce((a, b) => a + b, 0);
  }

  function hasStraight(vals, len) {
    const uniq = [...new Set(vals)].sort((a, b) => a - b);
    let run = 1;
    for (let i = 1; i < uniq.length; i++) {
      if (uniq[i] === uniq[i - 1] + 1) {
        run += 1;
        if (run >= len) return true;
      } else {
        run = 1;
      }
    }
    return run >= len;
  }

  function isYahtzee(vals) {
    return vals.every((v) => v === vals[0]) && vals[0] > 0;
  }

  function preview(id, vals) {
    if (!vals.every((v) => v > 0)) return 0;
    const c = counts(vals);
    const total = sum(vals);
    const upper = UPPER.find((u) => u.id === id);
    if (upper) return c[upper.face] * upper.face;
    if (id === "threeKind") return c.some((n) => n >= 3) ? total : 0;
    if (id === "fourKind") return c.some((n) => n >= 4) ? total : 0;
    if (id === "fullHouse") {
      const faces = c.filter((n) => n > 0).sort((a, b) => a - b);
      return faces.length === 2 && faces[0] === 2 && faces[1] === 3 ? 25 : 0;
    }
    if (id === "smallStraight") return hasStraight(vals, 4) ? 30 : 0;
    if (id === "largeStraight") return hasStraight(vals, 5) ? 40 : 0;
    if (id === "yahtzee") return isYahtzee(vals) ? 50 : 0;
    if (id === "chance") return total;
    return 0;
  }

  function upperTotal() {
    return UPPER.reduce((a, u) => a + (scores[u.id] || 0), 0);
  }

  function upperBonus() {
    return upperTotal() >= 63 ? 35 : 0;
  }

  function grandTotal() {
    const lower = LOWER.reduce((a, u) => a + (scores[u.id] || 0), 0);
    return upperTotal() + upperBonus() + lower + yahtzeeBonus;
  }

  function turnsLeft() {
    return CATEGORIES.filter((c) => scores[c.id] == null).length;
  }

  function paintDie(el, n, heldFlag) {
    el.replaceChildren();
    el.classList.toggle("held", !!heldFlag);
    el.classList.toggle("blank", !n);
    if (!n) return;
    for (let i = 0; i < 9; i++) {
      const pip = document.createElement("span");
      pip.className = `pip${FACES[n].includes(i) ? " on" : ""}`;
      el.appendChild(pip);
    }
  }

  function ensureDice() {
    if (diceRow.children.length === 5) return;
    diceRow.replaceChildren();
    for (let i = 0; i < 5; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "die";
      btn.dataset.index = String(i);
      btn.setAttribute("aria-label", `Die ${i + 1}`);
      btn.addEventListener("click", () => toggleHold(i));
      diceRow.appendChild(btn);
    }
  }

  function paintDice() {
    ensureDice();
    [...diceRow.children].forEach((el, i) => {
      paintDie(el, dice[i], held[i]);
      el.disabled = phase !== "turn" || rollsLeft === 3 || !dice[i];
    });
  }

  function paintRolls() {
    $("rolls-left").textContent =
      phase === "lobby"
        ? "Buy in to start"
        : phase === "done"
          ? "Sheet complete"
          : `Rolls left · ${rollsLeft}`;
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 8).forEach((score) => {
      const pill = document.createElement("span");
      pill.className = `pill ${score >= PAR ? "high" : "low"}`;
      pill.textContent = String(score);
      row.appendChild(pill);
    });
  }

  function paintScorecard() {
    const root = $("scorecard");
    root.replaceChildren();

    const sections = [
      { title: "Upper", rows: UPPER },
      { title: "Lower", rows: LOWER },
    ];

    sections.forEach((section) => {
      const h = document.createElement("div");
      h.className = "yahtzee-section";
      h.textContent = section.title;
      root.appendChild(h);

      section.rows.forEach((cat) => {
        const filled = scores[cat.id] != null;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `yahtzee-row${filled ? " filled" : ""}`;
        btn.disabled = phase !== "turn" || filled || rollsLeft === 3 || !dice[0];

        const name = document.createElement("span");
        name.textContent = cat.label;

        const val = document.createElement("span");
        val.className = "yahtzee-val";
        if (filled) val.textContent = String(scores[cat.id]);
        else if (phase === "turn" && rollsLeft < 3 && dice[0]) {
          val.textContent = String(preview(cat.id, dice));
          val.classList.add("preview");
        } else val.textContent = "—";

        btn.append(name, val);
        btn.addEventListener("click", () => scoreCategory(cat.id));
        root.appendChild(btn);
      });
    });

    const bonus = document.createElement("div");
    bonus.className = "yahtzee-row meta";
    bonus.innerHTML = `<span>Upper bonus</span><span class="yahtzee-val">${
      upperBonus() || (upperTotal() ? `${upperTotal()}/63` : "—")
    }</span>`;
    root.appendChild(bonus);

    if (yahtzeeBonus) {
      const yb = document.createElement("div");
      yb.className = "yahtzee-row meta";
      yb.innerHTML = `<span>Yahtzee bonus</span><span class="yahtzee-val">${yahtzeeBonus}</span>`;
      root.appendChild(yb);
    }

    $("total-score").textContent = String(grandTotal());
  }

  function paintControls() {
    const canRoll = phase === "turn" && rollsLeft > 0;
    $("roll").disabled = !canRoll;
    $("roll").textContent =
      rollsLeft === 3 && phase === "turn" ? "Roll" : `Roll (${rollsLeft})`;
    $("start").textContent =
      phase === "lobby" ? "New sheet" : phase === "done" ? "Play again" : "Quit sheet";
    betUI.setDisabled(phase === "turn");
  }

  function paint() {
    paintDice();
    paintRolls();
    paintScorecard();
    paintControls();
  }

  function toggleHold(i) {
    if (phase !== "turn" || rollsLeft === 3 || !dice[i]) return;
    held[i] = !held[i];
    paintDice();
  }

  function rollDice() {
    if (phase !== "turn" || rollsLeft <= 0) return;
    for (let i = 0; i < 5; i++) {
      if (!held[i]) dice[i] = 1 + Math.floor(Math.random() * 6);
    }
    rollsLeft -= 1;
    if (isYahtzee(dice) && scores.yahtzee === 50) {
      setStatus("Yahtzee! Bonus locked in when you score.", "win");
    } else if (isYahtzee(dice)) {
      setStatus("Yahtzee!", "win");
    } else {
      setStatus(rollsLeft ? `Pick a box or roll again (${rollsLeft} left)` : "Pick a score box");
    }
    paint();
  }

  function finishSheet() {
    phase = "done";
    held = [false, false, false, false, false];
    const score = grandTotal();
    const payout = Math.floor((buyIn * score) / PAR);
    history.unshift(score);
    history = history.slice(0, 8);
    sessionStorage.setItem("yahtzee-history", JSON.stringify(history));
    paintHistory();

    if (payout > 0) Bankroll.payout(payout);
    if (payout > buyIn) Bankroll.outcome("win");
    else if (payout < buyIn) Bankroll.outcome("lose");

    const delta = payout - buyIn;
    const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
    setStatus(
      `Score ${score} · paid ${Bankroll.fmt(payout)} (${sign}${Bankroll.fmt(Math.abs(delta))})`,
      delta > 0 ? "win" : delta < 0 ? "lose" : "push"
    );
    buyIn = 0;
    paint();
  }

  function scoreCategory(id) {
    if (phase !== "turn" || scores[id] != null || rollsLeft === 3 || !dice[0]) return;

    if (isYahtzee(dice) && scores.yahtzee === 50) {
      yahtzeeBonus += 100;
    }

    scores[id] = preview(id, dice);
    dice = [0, 0, 0, 0, 0];
    held = [false, false, false, false, false];
    rollsLeft = 3;

    if (turnsLeft() === 0) {
      finishSheet();
      return;
    }

    setStatus(`Scored ${scores[id]} in ${CATEGORIES.find((c) => c.id === id).label}. Roll again.`);
    paint();
  }

  function startSheet() {
    if (phase === "turn") {
      // abandon: stake already taken, no payout
      Bankroll.outcome("lose");
      setStatus("Sheet abandoned.", "lose");
      phase = "lobby";
      buyIn = 0;
      scores = emptyScores();
      yahtzeeBonus = 0;
      dice = [0, 0, 0, 0, 0];
      held = [false, false, false, false, false];
      rollsLeft = 3;
      paint();
      return;
    }

    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    buyIn = bet;
    scores = emptyScores();
    yahtzeeBonus = 0;
    dice = [0, 0, 0, 0, 0];
    held = [false, false, false, false, false];
    rollsLeft = 3;
    phase = "turn";
    setStatus("Roll to start your turn.");
    paint();
  }

  $("roll").addEventListener("click", rollDice);
  $("start").addEventListener("click", startSheet);
  paintHistory();
  paint();
})();
