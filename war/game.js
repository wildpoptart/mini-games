(() => {
  let bet = 25;
  let deck = [];
  let player = null;
  let dealer = null;
  let phase = "idle"; // idle | tie | done
  let history = JSON.parse(sessionStorage.getItem("war-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const playerHand = $("player-hand");
  const dealerHand = $("dealer-hand");

  function setBet(n) {
    bet = n;
    $("bet-amount").textContent = String(n);
    document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.bet) === n);
    });
  }

  document.querySelectorAll(".chip[data-bet]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase === "tie") return;
      setBet(Number(btn.dataset.bet));
    });
  });
  setBet(25);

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
    history.slice(0, 10).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h === "W" ? "high" : h === "L" ? "low" : ""}`;
      pill.textContent = h;
      row.appendChild(pill);
    });
  }

  function pushHistory(mark) {
    history.unshift(mark);
    history = history.slice(0, 10);
    sessionStorage.setItem("war-history", JSON.stringify(history));
    paintHistory();
  }

  function paint() {
    Cards.renderHand(dealerHand, dealer ? [dealer] : []);
    Cards.renderHand(playerHand, player ? [player] : []);
    $("dealer-score").textContent = dealer ? dealer.rank : "";
    $("player-score").textContent = player ? player.rank : "";
    $("deal").disabled = phase === "tie";
    $("war").disabled = phase !== "tie";
    $("surrender").disabled = phase !== "tie";
    document.querySelectorAll(".chip[data-bet]").forEach((b) => {
      b.disabled = phase === "tie";
    });
  }

  function deal() {
    if (phase === "tie") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    deck = Cards.freshDeck();
    playerHand.replaceChildren();
    dealerHand.replaceChildren();
    player = deck.pop();
    dealer = deck.pop();
    paint();

    if (player.value > dealer.value) {
      Bankroll.payout(bet * 2);
      Bankroll.outcome("win");
      setStatus("You win.", "win");
      pushHistory("W");
      phase = "done";
    } else if (player.value < dealer.value) {
      Bankroll.outcome("lose");
      setStatus("Dealer wins.", "lose");
      pushHistory("L");
      phase = "done";
    } else {
      phase = "tie";
      setStatus("War! Match bet or surrender half.");
    }
    paint();
  }

  function goToWar() {
    if (phase !== "tie") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough to go to war.", "lose");
      return;
    }
    Bankroll.bet(bet); // war stake
    // burn three each, then one up
    for (let i = 0; i < 3; i++) {
      deck.pop();
      deck.pop();
    }
    player = deck.pop();
    dealer = deck.pop();
    paint();

    if (player.value >= dealer.value) {
      // casino war: win even money on original ante only (war bet returned as push of war stake + win ante)
      Bankroll.payout(bet * 3); // ante win 1:1 + war stake returned
      Bankroll.outcome("win");
      setStatus(player.value === dealer.value ? "War tie — you win." : "War won.", "win");
      pushHistory("W");
    } else {
      Bankroll.outcome("lose");
      setStatus("War lost.", "lose");
      pushHistory("L");
    }
    phase = "done";
    paint();
  }

  function surrender() {
    if (phase !== "tie") return;
    Bankroll.payout(Math.floor(bet / 2));
    Bankroll.outcome("lose");
    setStatus("Surrendered half.", "lose");
    pushHistory("L");
    phase = "done";
    paint();
  }

  $("deal").addEventListener("click", deal);
  $("war").addEventListener("click", goToWar);
  $("surrender").addEventListener("click", surrender);
  paintHistory();
  paint();
})();
