(() => {
  let unitBet = 25;
  let deck = [];
  let dealer = [];
  let hands = [];
  let active = 0;
  let phase = "idle"; // idle | insure | play | done
  let hideDealer = true;
  let insured = false;
  let history = JSON.parse(sessionStorage.getItem("bj-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const dealerHand = $("dealer-hand");
  const dealerScore = $("dealer-score");
  const seats = $("player-seats");

  function setBet(n) {
    unitBet = n;
    $("bet-amount").textContent = String(n);
    document.querySelectorAll(".chip").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.bet) === n);
    });
  }

  document.querySelectorAll(".chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase !== "idle" && phase !== "done") return;
      setBet(Number(btn.dataset.bet));
    });
  });
  setBet(25);

  function softLabel(hand) {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
      total += c.bj;
      if (c.rank === "A") aces += 1;
    }
    const hard = Cards.blackjackTotal(hand);
    if (aces > 0 && total !== hard && hard <= 21) return `Soft ${hard}`;
    return String(hard);
  }

  function canSplit(hand) {
    return (
      hand.cards.length === 2 &&
      hand.cards[0].rank === hand.cards[1].rank &&
      hands.length < 4 &&
      Bankroll.canBet(hand.bet)
    );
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
    sessionStorage.setItem("bj-history", JSON.stringify(history));
    paintHistory();
  }

  function ensureSeat(i) {
    let seat = seats.children[i];
    if (seat && seat.dataset.seat === String(i)) return seat;
    seat = document.createElement("section");
    seat.className = "seat player-hand";
    seat.dataset.seat = String(i);
    seat.innerHTML = `<div class="label"></div><div class="hand"></div><div class="score"></div>`;
    seats.appendChild(seat);
    return seat;
  }

  function paint() {
    Cards.renderHand(dealerHand, dealer, {
      hide: hideDealer && dealer.length > 1 ? [1] : [],
    });

    if (!dealer.length) {
      dealerScore.textContent = "";
      $("dealer-tag").textContent = "";
    } else if (hideDealer) {
      const up = dealer[0].bj === 11 ? 11 : dealer[0].bj;
      dealerScore.textContent = String(up);
      $("dealer-tag").textContent = "";
    } else {
      dealerScore.textContent = softLabel(dealer);
      const dt = Cards.blackjackTotal(dealer);
      $("dealer-tag").textContent = dt > 21 ? "· Bust" : "";
    }

    if (!hands.length) {
      while (seats.children.length > 1) seats.lastChild.remove();
      let seat = seats.children[0];
      if (!seat) {
        seat = document.createElement("section");
        seat.className = "seat";
        seat.dataset.seat = "empty";
        seat.innerHTML = `<div class="label">You</div><div class="hand"></div><div class="score"></div>`;
        seats.appendChild(seat);
      } else {
        seat.className = "seat";
        seat.dataset.seat = "empty";
        seat.querySelector(".label").textContent = "You";
        seat.querySelector(".score").textContent = "";
        Cards.renderHand(seat.querySelector(".hand"), []);
      }
    } else {
      [...seats.children].forEach((child) => {
        if (child.dataset.seat === "empty") child.remove();
      });
      while (seats.children.length > hands.length) seats.lastChild.remove();
      hands.forEach((hand, i) => {
        const seat = ensureSeat(i);
        seat.className = `seat player-hand${i === active && phase === "play" ? " active-hand" : ""}`;
        seat.dataset.seat = String(i);
        let label = `You · ${hand.bet}`;
        if (hands.length > 1) label = `Hand ${i + 1} · ${hand.bet}`;
        if (hand.result) label += ` · ${hand.result}`;
        seat.querySelector(".label").textContent = label;
        seat.querySelector(".score").textContent = hand.cards.length
          ? softLabel(hand.cards)
          : "";
        Cards.renderHand(seat.querySelector(".hand"), hand.cards);
        if (hand.result === "Win" || hand.result === "Blackjack") {
          seat.classList.add("seat-win");
        } else if (hand.result === "Lose" || hand.result === "Bust") {
          seat.classList.add("seat-lose");
        }
      });
    }

    const playing = phase === "play";
    const hand = hands[active];
    $("deal").disabled = playing;
    $("deal").textContent = phase === "insure" ? "No thanks" : "Deal";
    $("hit").disabled = !playing;
    $("stand").disabled = !playing;
    $("double").disabled = !playing || !hand || hand.cards.length !== 2;
    $("split").disabled = !playing || !hand || !canSplit(hand);
    $("insurance").disabled = phase !== "insure";
    document.querySelectorAll(".chip").forEach((b) => {
      b.disabled = playing || phase === "insure";
    });
  }

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function deal() {
    if (phase === "insure") {
      declineInsurance();
      return;
    }
    if (phase === "play") return;
    if (!Bankroll.canBet(unitBet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(unitBet);
    deck = Cards.freshDeck();
    // reshuffle feel: two decks worth when thin
    if (deck.length < 20) deck = Cards.freshDeck().concat(Cards.freshDeck());

    hands = [{ cards: [deck.pop(), deck.pop()], bet: unitBet, done: false, result: "" }];
    dealer = [deck.pop(), deck.pop()];
    active = 0;
    insured = false;
    hideDealer = true;
    dealerHand.replaceChildren();
    seats.replaceChildren();
    setStatus("");

    const p = Cards.blackjackTotal(hands[0].cards);
    const d = Cards.blackjackTotal(dealer);

    if (dealer[0].rank === "A" && p !== 21) {
      phase = "insure";
      setStatus("Insurance? Pays 2:1");
      paint();
      return;
    }

    phase = "play";
    paint();
    if (p === 21 || d === 21) finishNaturals();
  }

  function finishNaturals() {
    hideDealer = false;
    phase = "done";
    const p = Cards.blackjackTotal(hands[0].cards);
    const d = Cards.blackjackTotal(dealer);
    if (p === 21 && d === 21) {
      Bankroll.payout(hands[0].bet);
      hands[0].result = "Push";
      setStatus("Push — both blackjack.", "push");
      pushHistory("P");
    } else if (p === 21) {
      const pay = Math.floor(hands[0].bet * 2.5);
      Bankroll.payout(pay);
      Bankroll.outcome("win");
      hands[0].result = "Blackjack";
      setStatus("Blackjack!", "win");
      pushHistory("W");
    } else {
      Bankroll.outcome("lose");
      hands[0].result = "Lose";
      setStatus("Dealer blackjack.", "lose");
      pushHistory("L");
      if (insured) {
        Bankroll.payout(hands[0].bet); // insurance was half bet, pays 2:1 → full bet back
      }
    }
    paint();
  }

  function takeInsurance() {
    if (phase !== "insure") return;
    const cost = Math.floor(hands[0].bet / 2);
    if (!Bankroll.canBet(cost)) {
      setStatus("Not enough for insurance.", "lose");
      return;
    }
    Bankroll.bet(cost);
    insured = true;
    afterInsurance();
  }

  function declineInsurance() {
    if (phase !== "insure") return;
    insured = false;
    afterInsurance();
  }

  function afterInsurance() {
    const d = Cards.blackjackTotal(dealer);
    if (d === 21) {
      hideDealer = false;
      phase = "done";
      if (insured) {
        Bankroll.payout(hands[0].bet); // 2:1 on half bet
        setStatus("Dealer blackjack. Insurance pays.", "push");
      } else {
        setStatus("Dealer blackjack.", "lose");
      }
      Bankroll.outcome("lose");
      hands[0].result = "Lose";
      pushHistory("L");
      paint();
      return;
    }
    phase = "play";
    setStatus(insured ? "Insurance lost. Play on." : "");
    paint();
    if (Cards.blackjackTotal(hands[0].cards) === 21) stand();
  }

  function hit() {
    if (phase !== "play") return;
    const hand = hands[active];
    hand.cards.push(deck.pop());
    const total = Cards.blackjackTotal(hand.cards);
    paint();
    if (total > 21) {
      hand.done = true;
      hand.result = "Bust";
      nextHand();
    } else if (total === 21) {
      stand();
    }
  }

  function stand() {
    if (phase !== "play") return;
    hands[active].done = true;
    nextHand();
  }

  function double() {
    if (phase !== "play") return;
    const hand = hands[active];
    if (hand.cards.length !== 2) return;
    if (!Bankroll.canBet(hand.bet)) {
      setStatus("Not enough to double.", "lose");
      return;
    }
    Bankroll.bet(hand.bet);
    hand.bet *= 2;
    hand.cards.push(deck.pop());
    hand.done = true;
    if (Cards.blackjackTotal(hand.cards) > 21) hand.result = "Bust";
    paint();
    nextHand();
  }

  function split() {
    if (phase !== "play") return;
    const hand = hands[active];
    if (!canSplit(hand)) return;
    Bankroll.bet(hand.bet);
    const moved = hand.cards.pop();
    const neu = { cards: [moved, deck.pop()], bet: hand.bet, done: false, result: "" };
    hand.cards.push(deck.pop());
    hands.splice(active + 1, 0, neu);
    paint();
    if (hand.cards[0].rank === "A") {
      // split aces: one card each, auto stand
      hand.done = true;
      neu.done = true;
      active = hands.length - 1;
      nextHand();
    }
  }

  function nextHand() {
    const next = hands.findIndex((h, i) => i > active && !h.done);
    if (next !== -1) {
      active = next;
      paint();
      return;
    }
    const earlier = hands.findIndex((h) => !h.done);
    if (earlier !== -1) {
      active = earlier;
      paint();
      return;
    }
    dealerPlay();
  }

  function dealerPlay() {
    const anyAlive = hands.some((h) => Cards.blackjackTotal(h.cards) <= 21);
    hideDealer = false;
    if (anyAlive) {
      while (Cards.blackjackTotal(dealer) < 17) dealer.push(deck.pop());
    }
    settleAll();
  }

  function settleAll() {
    phase = "done";
    const d = Cards.blackjackTotal(dealer);
    let wins = 0;
    let losses = 0;
    let pushes = 0;

    hands.forEach((hand) => {
      const p = Cards.blackjackTotal(hand.cards);
      if (p > 21) {
        losses += 1;
        hand.result = hand.result || "Bust";
        return;
      }
      if (d > 21 || p > d) {
        Bankroll.payout(hand.bet * 2);
        wins += 1;
        hand.result = "Win";
      } else if (p < d) {
        losses += 1;
        hand.result = "Lose";
      } else {
        Bankroll.payout(hand.bet);
        pushes += 1;
        hand.result = "Push";
      }
    });

    if (wins) Bankroll.outcome("win");
    if (losses && !wins) Bankroll.outcome("lose");
    // one profile outcome per round: prefer win if any hand won, else loss if any lost

    if (wins && !losses && !pushes) {
      setStatus(hands.length > 1 ? "All hands win." : "You win.", "win");
      pushHistory("W");
    } else if (losses && !wins && !pushes) {
      const bustOnly =
        hands.length === 1 && Cards.blackjackTotal(hands[0].cards) > 21;
      setStatus(hands.length > 1 ? "All hands lose." : bustOnly ? "Bust." : "Dealer wins.", "lose");
      pushHistory("L");
    } else if (pushes && !wins && !losses) {
      setStatus("Push.", "push");
      pushHistory("P");
    } else {
      setStatus(`Split result · ${wins}W ${losses}L ${pushes}P`, wins ? "win" : "lose");
      pushHistory(wins ? "W" : "L");
    }
    paint();
  }

  $("deal").addEventListener("click", deal);
  $("hit").addEventListener("click", hit);
  $("stand").addEventListener("click", stand);
  $("double").addEventListener("click", double);
  $("split").addEventListener("click", split);
  $("insurance").addEventListener("click", takeInsurance);

  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea")) return;
    const k = e.key.toLowerCase();
    if (k === "h") hit();
    if (k === "s") stand();
    if (k === "d") double();
    if (k === "p") split();
    if (k === "i" && phase === "insure") takeInsurance();
    if (k === "enter" && (phase === "idle" || phase === "done")) deal();
    if (k === "n" && phase === "insure") declineInsurance();
  });

  paintHistory();
  paint();
})();
