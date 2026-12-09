(() => {
  let bet = 25;
  let side = "player"; // player | banker | tie
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("baccarat-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const playerHand = $("player-hand");
  const bankerHand = $("banker-hand");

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
  setSide("player");

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function bacValue(card) {
    if (card.rank === "A") return 1;
    const n = Number(card.rank);
    return Number.isFinite(n) ? n : 0;
  }

  function total(cards) {
    return cards.reduce((sum, card) => sum + bacValue(card), 0) % 10;
  }

  function bankerDraws(bankerTotal, playerThird) {
    if (bankerTotal <= 2) return true;
    if (bankerTotal === 3) return playerThird !== 8;
    if (bankerTotal === 4) return playerThird >= 2 && playerThird <= 7;
    if (bankerTotal === 5) return playerThird >= 4 && playerThird <= 7;
    if (bankerTotal === 6) return playerThird === 6 || playerThird === 7;
    return false;
  }

  function dealHand(deck) {
    const player = [deck.pop(), deck.pop()];
    const banker = [deck.pop(), deck.pop()];
    let playerThird = null;

    const p0 = total(player);
    const b0 = total(banker);
    if (p0 >= 8 || b0 >= 8) return { player, banker };

    if (p0 <= 5) {
      const card = deck.pop();
      player.push(card);
      playerThird = bacValue(card);
    }

    const b1 = total(banker);
    if (playerThird == null) {
      if (b1 <= 5) banker.push(deck.pop());
    } else if (bankerDraws(b1, playerThird)) {
      banker.push(deck.pop());
    }

    return { player, banker };
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 12).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h === "P" ? "high" : h === "B" ? "low" : ""}`;
      pill.textContent = h;
      row.appendChild(pill);
    });
  }

  function paint(player, banker) {
    Cards.renderHand(playerHand, player || [], { animate: false });
    Cards.renderHand(bankerHand, banker || [], { animate: false });
    $("player-score").textContent = player ? String(total(player)) : "";
    $("banker-score").textContent = banker ? String(total(banker)) : "";
  }

  function settle(player, banker) {
    const p = total(player);
    const b = total(banker);
    let result = "T";
    if (p > b) result = "P";
    else if (b > p) result = "B";

    history.unshift(result);
    history = history.slice(0, 12);
    sessionStorage.setItem("baccarat-history", JSON.stringify(history));
    paintHistory();

    if (side === "tie") {
      if (result === "T") {
        const win = bet * 9;
        Bankroll.payout(win);
        Bankroll.outcome("win");
        setStatus(`Tie ${p}–${b} · +${Bankroll.fmt(win)}`, "win");
      } else {
        Bankroll.outcome("lose");
        setStatus(`${result === "P" ? "Player" : "Banker"} ${p}–${b} · tie lost`, "lose");
      }
      return;
    }

    if (result === "T") {
      Bankroll.payout(bet);
      setStatus(`Tie ${p}–${b} · push`, "push");
      return;
    }

    const won =
      (side === "player" && result === "P") || (side === "banker" && result === "B");
    if (won) {
      const win =
        side === "banker" ? bet + Math.floor(bet * 0.95) : bet * 2;
      Bankroll.payout(win);
      Bankroll.outcome("win");
      setStatus(
        `${result === "P" ? "Player" : "Banker"} ${p}–${b} · +${Bankroll.fmt(win)}`,
        "win"
      );
    } else {
      Bankroll.outcome("lose");
      setStatus(`${result === "P" ? "Player" : "Banker"} ${p}–${b} · no win`, "lose");
    }
  }

  function deal() {
    if (busy) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    busy = true;
    $("deal").disabled = true;
    betUI.setDisabled(true);
    document.querySelectorAll(".chip[data-side]").forEach((b) => {
      b.disabled = true;
    });
    setStatus("Dealing…");

    const deck = Cards.freshDeck();
    const { player, banker } = dealHand(deck);
    paint(player, banker);
    settle(player, banker);

    busy = false;
    $("deal").disabled = false;
    betUI.setDisabled(false);
    document.querySelectorAll(".chip[data-side]").forEach((b) => {
      b.disabled = false;
    });
  }

  $("deal").addEventListener("click", deal);
  paintHistory();
  paint(null, null);
})();
