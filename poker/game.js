(() => {
  // Multipliers per coin; 5-coin royal is 800× coin (classic 4000 on $1 machine at 5 coins with coin=1 → we use 800)
  const HANDS = [
    ["Royal Flush", [250, 500, 750, 1000, 4000]],
    ["Straight Flush", [50, 100, 150, 200, 250]],
    ["Four of a Kind", [25, 50, 75, 100, 125]],
    ["Full House", [9, 18, 27, 36, 45]],
    ["Flush", [6, 12, 18, 24, 30]],
    ["Straight", [4, 8, 12, 16, 20]],
    ["Three of a Kind", [3, 6, 9, 12, 15]],
    ["Two Pair", [2, 4, 6, 8, 10]],
    ["Jacks or Better", [1, 2, 3, 4, 5]],
  ];

  let coinValue = 5;
  let coins = 5;
  let deck = [];
  let hand = [];
  let held = [false, false, false, false, false];
  let winners = [false, false, false, false, false];
  let phase = "idle";

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const handEl = $("hand");
  const payBody = $("pay-body");

  function betTotal() {
    return coinValue * coins;
  }

  function paintPaytable() {
    payBody.replaceChildren();
    HANDS.forEach(([name, pays]) => {
      const tr = document.createElement("tr");
      if (name === lastWin) tr.classList.add("hit");
      const cells = pays
        .map(
          (p, i) =>
            `<td class="${i === coins - 1 ? "active-col" : ""}">${(p * coinValue).toLocaleString()}</td>`
        )
        .join("");
      tr.innerHTML = `<td>${name}</td>${cells}`;
      payBody.appendChild(tr);
    });
    for (let i = 1; i <= 5; i++) {
      $(`pay-h${i}`).classList.toggle("active-col", i === coins);
    }
  }

  let lastWin = "";

  function setCoins(n) {
    coins = n;
    $("coins-label").textContent = String(n);
    $("bet-amount").textContent = String(betTotal());
    document.querySelectorAll(".chip[data-coins]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.coins) === n);
    });
    paintPaytable();
  }

  function setCoinValue(n) {
    coinValue = n;
    $("coin-value").textContent = String(n);
    $("bet-amount").textContent = String(betTotal());
    document.querySelectorAll(".chip[data-value]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.value) === n);
    });
    paintPaytable();
  }

  document.querySelectorAll(".chip[data-coins]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase === "hold") return;
      setCoins(Number(btn.dataset.coins));
    });
  });
  document.querySelectorAll(".chip[data-value]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase === "hold") return;
      setCoinValue(Number(btn.dataset.value));
    });
  });

  setCoinValue(5);
  setCoins(5);

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = `status ${kind}`;
  }

  function paint() {
    Cards.renderHand(handEl, hand, {
      held: phase === "hold" ? held : null,
      onClick: phase === "hold" ? toggleHold : null,
    });
    // mark winners after draw
    if (phase === "done") {
      [...handEl.children].forEach((el, i) => {
        if (winners[i]) el.classList.add("winner");
      });
    }
    $("deal").disabled = phase === "hold";
    $("deal").textContent = phase === "done" || phase === "idle" ? "Deal" : "Deal";
    $("draw").disabled = phase !== "hold";
    $("hold-all").disabled = phase !== "hold";
    document.querySelectorAll(".chip").forEach((b) => {
      b.disabled = phase === "hold";
    });
  }

  function toggleHold(i) {
    held[i] = !held[i];
    paint();
  }

  function deal() {
    if (phase === "hold") return;
    const bet = betTotal();
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    deck = Cards.freshDeck();
    hand = [deck.pop(), deck.pop(), deck.pop(), deck.pop(), deck.pop()];
    held = [false, false, false, false, false];
    winners = [false, false, false, false, false];
    lastWin = "";
    phase = "hold";
    setStatus("Hold cards, then draw.");
    paintPaytable();
    paint();
  }

  function draw() {
    if (phase !== "hold") return;
    for (let i = 0; i < 5; i++) {
      if (!held[i]) hand[i] = deck.pop();
    }
    phase = "done";
    const result = evaluate(hand);
    lastWin = result.mult > 0 ? result.name : "";
    winners = result.indexes;
    if (result.mult > 0) {
      const pay = result.pays[coins - 1] * coinValue;
      Bankroll.payout(pay);
      Bankroll.outcome("win");
      setStatus(`${result.name} — +${pay}`, "win");
    } else {
      Bankroll.outcome("lose");
      setStatus("No win.", "lose");
    }
    held = [false, false, false, false, false];
    paintPaytable();
    paint();
  }

  function evaluate(cards) {
    const values = cards.map((c) => c.value).sort((a, b) => a - b);
    const suits = cards.map((c) => c.suit);
    const counts = {};
    values.forEach((v) => {
      counts[v] = (counts[v] || 0) + 1;
    });
    const groups = Object.entries(counts)
      .map(([v, n]) => ({ v: Number(v), n }))
      .sort((a, b) => b.n - a.n || b.v - a.v);
    const flush = suits.every((s) => s === suits[0]);
    const unique = [...new Set(values)];
    let straight = false;
    let wheel = false;
    if (unique.length === 5) {
      straight = unique[4] - unique[0] === 4;
      if (unique.join(",") === "2,3,4,5,14") {
        straight = true;
        wheel = true;
      }
    }

    const indexesFor = (pred) => cards.map((c, i) => (pred(c, i) ? true : false));

    const isRoyal =
      flush &&
      straight &&
      !wheel &&
      values.includes(14) &&
      values.includes(13) &&
      values.includes(12) &&
      values.includes(11) &&
      values.includes(10);

    const all = () => [true, true, true, true, true];

    function pack(name, pays, idxs) {
      return { name, pays, mult: pays[0], indexes: idxs };
    }

    if (isRoyal) return pack("Royal Flush", HANDS[0][1], all());
    if (flush && straight) return pack("Straight Flush", HANDS[1][1], all());
    if (groups[0].n === 4) {
      return pack(
        "Four of a Kind",
        HANDS[2][1],
        indexesFor((c) => c.value === groups[0].v)
      );
    }
    if (groups[0].n === 3 && groups[1]?.n === 2) return pack("Full House", HANDS[3][1], all());
    if (flush) return pack("Flush", HANDS[4][1], all());
    if (straight) return pack("Straight", HANDS[5][1], all());
    if (groups[0].n === 3) {
      return pack(
        "Three of a Kind",
        HANDS[6][1],
        indexesFor((c) => c.value === groups[0].v)
      );
    }
    if (groups[0].n === 2 && groups[1]?.n === 2) {
      return pack(
        "Two Pair",
        HANDS[7][1],
        indexesFor((c) => c.value === groups[0].v || c.value === groups[1].v)
      );
    }
    if (groups[0].n === 2 && groups[0].v >= 11) {
      return pack(
        "Jacks or Better",
        HANDS[8][1],
        indexesFor((c) => c.value === groups[0].v)
      );
    }
    return { name: "Nothing", pays: [0, 0, 0, 0, 0], mult: 0, indexes: [false, false, false, false, false] };
  }

  $("deal").addEventListener("click", deal);
  $("draw").addEventListener("click", draw);
  $("hold-all").addEventListener("click", () => {
    if (phase !== "hold") return;
    held = [true, true, true, true, true];
    paint();
  });

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (phase === "hold") draw();
      else deal();
    }
    if (e.key >= "1" && e.key <= "5" && phase === "hold") {
      toggleHold(Number(e.key) - 1);
    }
  });

  paint();
})();
