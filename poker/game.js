(() => {
  const NAMES = ["Ace", "Bluff", "Chip", "Deal", "Edge", "Flush", "Grind", "Hex"];
  const SB = 5;
  const BB = 10;

  let seats = 4;
  let buyIn = 500;
  let players = [];
  let deck = [];
  let board = [];
  let pot = 0;
  let dealerIdx = 0;
  let street = "idle"; // idle | preflop | flop | turn | river | showdown
  let toAct = 0;
  let currentBet = 0;
  let minRaise = BB;
  let handOver = false;
  let heroStackHeld = 0; // chips locked in table from bankroll

  const $ = (id) => document.getElementById(id);
  const lobby = $("lobby");
  const tableView = $("table-view");
  const seatsEl = $("seats");
  const boardEl = $("board");
  const status = $("status");
  const lobbyStatus = $("lobby-status");
  const buyInUI = BetUI.mount($("buyin-mount"), {
    initial: 500,
    presets: [200, 500, 1000],
    label: "Buy-in",
    onChange: (n) => {
      buyIn = n;
    },
  });

  document.querySelectorAll("#seat-choices .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      seats = Number(btn.dataset.seats);
      document.querySelectorAll("#seat-choices .chip").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.seats) === seats);
      });
    });
  });
  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function handRank(cards) {
    // Best 5-card rank from 5–7 cards. Returns [category, ...tiebreakers] higher better.
    const vals = cards.map((c) => c.value);
    const suits = cards.map((c) => c.suit);
    const bySuit = {};
    cards.forEach((c) => {
      (bySuit[c.suit] ||= []).push(c.value);
    });
    let flushVals = null;
    Object.values(bySuit).forEach((arr) => {
      if (arr.length >= 5) {
        const sorted = [...arr].sort((a, b) => b - a);
        if (!flushVals || sorted.join() > flushVals.join()) flushVals = sorted;
      }
    });

    const uniq = [...new Set(vals)].sort((a, b) => b - a);
    function straightHigh(list) {
      const u = [...new Set(list)].sort((a, b) => b - a);
      if (u.includes(14)) u.push(1);
      let run = 1;
      for (let i = 0; i < u.length - 1; i++) {
        if (u[i] - u[i + 1] === 1) {
          run += 1;
          if (run >= 5) return u[i - 3] === 1 ? 5 : u[i - 3];
        } else if (u[i] !== u[i + 1]) run = 1;
      }
      return 0;
    }

    const counts = {};
    vals.forEach((v) => {
      counts[v] = (counts[v] || 0) + 1;
    });
    const groups = Object.entries(counts)
      .map(([v, n]) => ({ v: Number(v), n }))
      .sort((a, b) => b.n - a.n || b.v - a.v);

    const flushStraight = flushVals ? straightHigh(flushVals) : 0;
    if (flushStraight === 14) return [9, 14];
    if (flushStraight) return [8, flushStraight];
    if (groups[0].n === 4) {
      const kicker = groups.find((g) => g.n !== 4).v;
      return [7, groups[0].v, kicker];
    }
    if (groups[0].n === 3 && groups[1]?.n >= 2) return [6, groups[0].v, groups[1].v];
    if (flushVals) return [5, ...flushVals.slice(0, 5)];
    const sh = straightHigh(uniq);
    if (sh) return [4, sh];
    if (groups[0].n === 3) {
      const kickers = groups.filter((g) => g.n === 1).map((g) => g.v);
      return [3, groups[0].v, ...kickers.slice(0, 2)];
    }
    if (groups[0].n === 2 && groups[1]?.n === 2) {
      const high = Math.max(groups[0].v, groups[1].v);
      const low = Math.min(groups[0].v, groups[1].v);
      const kicker = groups.find((g) => g.n === 1)?.v || 0;
      return [2, high, low, kicker];
    }
    if (groups[0].n === 2) {
      const kickers = groups.filter((g) => g.n === 1).map((g) => g.v);
      return [1, groups[0].v, ...kickers.slice(0, 3)];
    }
    return [0, ...uniq.slice(0, 5)];
  }

  function cmpRank(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const d = (a[i] || 0) - (b[i] || 0);
      if (d) return d;
    }
    return 0;
  }

  function bestRank(hole, community) {
    return handRank([...hole, ...community]);
  }

  function rankName(r) {
    return [
      "High card",
      "Pair",
      "Two pair",
      "Three of a kind",
      "Straight",
      "Flush",
      "Full house",
      "Four of a kind",
      "Straight flush",
      "Royal flush",
    ][r[0]];
  }

  function openRoom() {
    if (!Bankroll.canBet(buyIn)) {
      lobbyStatus.textContent = "Not enough chips for that buy-in.";
      lobbyStatus.className = "status lose";
      return;
    }
    Bankroll.bet(buyIn);
    heroStackHeld = buyIn;
    players = [];
    seatsEl.replaceChildren();
    for (let i = 0; i < seats; i++) {
      const hero = i === 0;
      players.push({
        id: i,
        name: hero ? Bankroll.profile().name || "You" : NAMES[i - 1] || `Bot ${i}`,
        hero,
        stack: buyIn,
        hole: [],
        bet: 0,
        totalBet: 0,
        folded: false,
        allIn: false,
        acted: false,
      });
    }
    dealerIdx = seats - 1;
    lobby.classList.add("hidden");
    tableView.classList.remove("hidden");
    startHand();
  }

  function leaveTable() {
    const hero = players.find((p) => p.hero);
    if (hero && hero.stack > 0) {
      Bankroll.payout(hero.stack);
      if (hero.stack > heroStackHeld) Bankroll.outcome("win");
      else if (hero.stack < heroStackHeld) Bankroll.outcome("lose");
    }
    heroStackHeld = 0;
    players = [];
    tableView.classList.add("hidden");
    lobby.classList.remove("hidden");
    lobbyStatus.textContent = "";
    Bankroll.paint();
  }

  function alive() {
    return players.filter((p) => !p.folded && p.stack + p.bet > 0);
  }

  function inHand() {
    return players.filter((p) => !p.folded);
  }

  function nextSeat(from) {
    let i = from;
    for (let n = 0; n < players.length; n++) {
      i = (i + 1) % players.length;
      const p = players[i];
      if (!p.folded && !p.allIn && p.stack > 0) return i;
    }
    return -1;
  }

  function postBlind(idx, amount) {
    const p = players[idx];
    const pay = Math.min(amount, p.stack);
    p.stack -= pay;
    p.bet += pay;
    p.totalBet += pay;
    pot += pay;
    if (p.stack === 0) p.allIn = true;
  }

  function startHand() {
    handOver = false;
    board = [];
    pot = 0;
    street = "preflop";
    currentBet = BB;
    minRaise = BB;
    deck = Cards.freshDeck();
    players.forEach((p) => {
      p.hole = [];
      p.bet = 0;
      p.totalBet = 0;
      p.folded = false;
      p.allIn = false;
      p.acted = false;
    });

    dealerIdx = (dealerIdx + 1) % players.length;
    const sb = nextSeat(dealerIdx);
    const bb = nextSeat(sb);
    postBlind(sb, SB);
    postBlind(bb, BB);
    currentBet = Math.max(...players.map((p) => p.bet));

    players.forEach((p) => {
      p.hole = [deck.pop(), deck.pop()];
    });

    toAct = nextSeat(bb);
    $("next-hand").disabled = true;
    // Force card DOM refresh for the new hole cards
    [...seatsEl.children].forEach((s) => {
      delete s.dataset.handKey;
    });
    setActionButtons();
    paint();
    if (players[toAct]?.hero) setStatus("Your turn — preflop", "win");
    else setStatus("Preflop");
    if (!players[toAct]?.hero) window.setTimeout(botLoop, 450);
  }

  function setActionButtons() {
    const hero = players.find((p) => p.hero);
    const myTurn = !handOver && street !== "showdown" && players[toAct]?.hero;
    const toCall = hero ? Math.max(0, currentBet - hero.bet) : 0;
    $("fold").disabled = !myTurn;
    $("checkcall").disabled = !myTurn;
    $("raise").disabled = !myTurn || !hero || hero.stack <= toCall;
    $("checkcall").textContent =
      toCall === 0 ? "Check" : `Call ${Bankroll.fmt(toCall)}`;
    $("raise").textContent = `Raise ${Bankroll.fmt(
      Math.min(hero?.stack || 0, Math.max(minRaise, currentBet || BB))
    )}`;
    $("actions").classList.toggle("your-turn", myTurn);
    $("action-hint").textContent = myTurn
      ? toCall
        ? `Your turn · call ${Bankroll.fmt(toCall)} or raise · pot ${Bankroll.fmt(pot)}`
        : "Your turn · check or raise"
      : handOver
        ? "Hand over"
        : `Waiting on ${players[toAct]?.name || "opponents"}…`;
    if (myTurn && !status.textContent.toLowerCase().includes("your turn")) {
      setStatus(
        street === "preflop"
          ? "Your turn — preflop"
          : `Your turn — ${street}`,
        "win"
      );
    }
  }

  function everyoneActed() {
    const need = inHand().filter((p) => !p.allIn);
    return need.every((p) => p.acted && p.bet === currentBet);
  }

  function advanceStreet() {
    players.forEach((p) => {
      p.bet = 0;
      p.acted = false;
    });
    currentBet = 0;
    minRaise = BB;

    if (street === "preflop") {
      street = "flop";
      board.push(deck.pop(), deck.pop(), deck.pop());
    } else if (street === "flop") {
      street = "turn";
      board.push(deck.pop());
    } else if (street === "turn") {
      street = "river";
      board.push(deck.pop());
    } else if (street === "river") {
      showdown();
      return;
    }

    if (inHand().filter((p) => !p.allIn && p.stack > 0).length <= 1) {
      // run out board if needed then showdown
      while (board.length < 5) board.push(deck.pop());
      showdown();
      return;
    }

    toAct = nextSeat(dealerIdx);
    setStatus(street[0].toUpperCase() + street.slice(1));
    paint();
    setActionButtons();
    if (!players[toAct]?.hero) window.setTimeout(botLoop, 450);
  }

  function afterAction() {
    paint();
    if (inHand().length === 1) {
      winPot([inHand()[0]]);
      return;
    }
    if (everyoneActed()) {
      advanceStreet();
      return;
    }
    toAct = nextSeat(toAct);
    setActionButtons();
    if (!players[toAct]?.hero) window.setTimeout(botLoop, 450);
    else paint();
  }

  function playerFold() {
    if (!players[toAct]?.hero) return;
    players[toAct].folded = true;
    players[toAct].acted = true;
    afterAction();
  }

  function playerCheckCall() {
    const p = players[toAct];
    if (!p?.hero) return;
    const toCall = Math.max(0, currentBet - p.bet);
    const pay = Math.min(toCall, p.stack);
    p.stack -= pay;
    p.bet += pay;
    p.totalBet += pay;
    pot += pay;
    if (p.stack === 0) p.allIn = true;
    p.acted = true;
    afterAction();
  }

  function playerRaise() {
    const p = players[toAct];
    if (!p?.hero) return;
    const toCall = Math.max(0, currentBet - p.bet);
    const raiseBy = Math.max(minRaise, currentBet || BB);
    const need = toCall + raiseBy;
    const pay = Math.min(need, p.stack);
    p.stack -= pay;
    p.bet += pay;
    p.totalBet += pay;
    pot += pay;
    const raisedTo = p.bet;
    if (raisedTo > currentBet) {
      minRaise = raisedTo - currentBet;
      currentBet = raisedTo;
      players.forEach((o) => {
        if (o !== p && !o.folded && !o.allIn) o.acted = false;
      });
    }
    if (p.stack === 0) p.allIn = true;
    p.acted = true;
    afterAction();
  }

  function botLoop() {
    if (handOver || players[toAct]?.hero) return;
    const p = players[toAct];
    if (!p || p.folded || p.allIn) {
      afterAction();
      return;
    }

    const toCall = Math.max(0, currentBet - p.bet);
    const strength = roughStrength(p);
    let action = "call";
    if (toCall === 0) {
      action = strength > 0.55 && Math.random() < 0.35 ? "raise" : "check";
    } else if (strength < 0.28 && toCall > p.stack * 0.15) {
      action = Math.random() < 0.7 ? "fold" : "call";
    } else if (strength > 0.7 && Math.random() < 0.45) {
      action = "raise";
    } else {
      action = "call";
    }

    if (action === "fold") {
      p.folded = true;
      p.acted = true;
    } else if (action === "check" || action === "call") {
      const pay = Math.min(toCall, p.stack);
      p.stack -= pay;
      p.bet += pay;
      p.totalBet += pay;
      pot += pay;
      if (p.stack === 0) p.allIn = true;
      p.acted = true;
    } else {
      const raiseBy = Math.max(minRaise, currentBet || BB);
      const need = toCall + raiseBy;
      const pay = Math.min(need, p.stack);
      p.stack -= pay;
      p.bet += pay;
      p.totalBet += pay;
      pot += pay;
      if (p.bet > currentBet) {
        minRaise = p.bet - currentBet;
        currentBet = p.bet;
        players.forEach((o) => {
          if (o !== p && !o.folded && !o.allIn) o.acted = false;
        });
      }
      if (p.stack === 0) p.allIn = true;
      p.acted = true;
    }
    window.setTimeout(afterAction, 280);
  }

  function roughStrength(p) {
    if (board.length === 0) {
      const [a, b] = p.hole;
      let s = (a.value + b.value) / 40;
      if (a.value === b.value) s += 0.25;
      if (a.suit === b.suit) s += 0.08;
      return Math.min(1, s);
    }
    return Math.min(1, bestRank(p.hole, board)[0] / 9 + Math.random() * 0.1);
  }

  function showdown() {
    street = "showdown";
    const contenders = inHand();
    contenders.forEach((p) => {
      p._rank = bestRank(p.hole, board);
    });
    contenders.sort((a, b) => cmpRank(b._rank, a._rank));
    const best = contenders[0]._rank;
    const winners = contenders.filter((p) => cmpRank(p._rank, best) === 0);
    winPot(winners, true);
  }

  function winPot(winners, show = false) {
    handOver = true;
    const share = Math.floor(pot / winners.length);
    let rem = pot - share * winners.length;
    winners.forEach((w, i) => {
      w.stack += share + (i === 0 ? rem : 0);
    });
    pot = 0;
    const names = winners.map((w) => w.name).join(", ");
    const detail =
      show && winners[0]._rank ? ` · ${rankName(winners[0]._rank)}` : "";
    setStatus(`${names} win${winners.length > 1 ? "" : "s"}${detail}`, "win");
    $("next-hand").disabled = false;
    $("fold").disabled = true;
    $("checkcall").disabled = true;
    $("raise").disabled = true;
    paint(true);
  }

  function ensureSeats() {
    seatsEl.style.setProperty("--n", String(players.length));
    while (seatsEl.children.length > players.length) seatsEl.lastChild.remove();
    players.forEach((p, i) => {
      let seat = seatsEl.children[i];
      if (!seat) {
        seat = document.createElement("div");
        seat.className = "pseat";
        seat.dataset.seat = String(i);
        seat.innerHTML = `<div class="hand"></div><div class="pseat-info"></div><div class="turn-tag" hidden>Turn</div>`;
        seatsEl.appendChild(seat);
      }
      // Hero (i=0) sits middle-bottom; others fan clockwise.
      const angle = (360 / players.length) * i;
      seat.style.setProperty("--a", `${angle}deg`);
      seat.style.zIndex = p.hero ? "8" : String(2 + ((i + 3) % players.length));
    });
  }

  function paint(reveal = handOver || street === "showdown") {
    $("pot").textContent = Bankroll.fmt(pot);
    $("pot").title = Bankroll.fmtFull(pot);
    Cards.renderHand(boardEl, board, { animate: false });

    ensureSeats();

    players.forEach((p, i) => {
      const seat = seatsEl.children[i];
      const isActing = toAct === i && !handOver;
      seat.className = `pseat${p.hero ? " hero" : ""}${p.folded ? " folded" : ""}${
        isActing ? " acting" : ""
      }`;
      if (isActing) seat.style.zIndex = "12";
      else seat.style.zIndex = p.hero ? "8" : String(2 + ((i + 3) % players.length));

      const hand = seat.querySelector(".hand");
      const showCards = p.hero || reveal;
      const wantKey = `${showCards ? "up" : "down"}:${p.hole.map((c) => c._id).join(",")}:${p.folded}`;
      if (seat.dataset.handKey !== wantKey) {
        seat.dataset.handKey = wantKey;
        if (p.folded && !showCards) {
          hand.replaceChildren();
        } else if (showCards) {
          Cards.renderHand(hand, p.hole, { animate: false });
        } else {
          // Stable face-down backs — only rebuild when hole ids change
          hand.replaceChildren();
          hand.append(
            Cards.el(p.hole[0], { faceDown: true }),
            Cards.el(p.hole[1], { faceDown: true })
          );
        }
      } else if (showCards) {
        Cards.renderHand(hand, p.hole, { animate: false });
      }

      const info = seat.querySelector(".pseat-info");
      const dealer = i === dealerIdx ? " · D" : "";
      info.innerHTML = `<strong>${p.name}</strong>${dealer}<br/><span class="mono" title="${Bankroll.fmtFull(p.stack)}">${Bankroll.fmt(p.stack)}</span>${
        p.bet ? ` · bet ${Bankroll.fmt(p.bet)}` : ""
      }${p.folded ? " · fold" : ""}`;

      const tag = seat.querySelector(".turn-tag");
      tag.hidden = !isActing;
      tag.textContent = p.hero ? "Your turn" : "Turn";
    });

    setActionButtons();
  }

  $("start-room").addEventListener("click", openRoom);
  $("leave").addEventListener("click", leaveTable);
  $("fold").addEventListener("click", playerFold);
  $("checkcall").addEventListener("click", playerCheckCall);
  $("raise").addEventListener("click", playerRaise);
  $("next-hand").addEventListener("click", () => {
    const hero = players.find((p) => p.hero);
    if (!hero || hero.stack <= 0) {
      setStatus("You’re out of chips. Leave the table.", "lose");
      return;
    }
    if (players.filter((p) => p.stack > 0).length < 2) {
      setStatus("Not enough players left.", "lose");
      return;
    }
    startHand();
  });
})();
