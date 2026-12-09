const Cards = (() => {
  const SUITS = [
    { id: "s", symbol: "♠", color: "black" },
    { id: "h", symbol: "♥", color: "red" },
    { id: "d", symbol: "♦", color: "red" },
    { id: "c", symbol: "♣", color: "black" },
  ];

  const RANKS = [
    { id: "A", value: 14, bj: 11 },
    { id: "K", value: 13, bj: 10 },
    { id: "Q", value: 12, bj: 10 },
    { id: "J", value: 11, bj: 10 },
    { id: "10", value: 10, bj: 10 },
    { id: "9", value: 9, bj: 9 },
    { id: "8", value: 8, bj: 8 },
    { id: "7", value: 7, bj: 7 },
    { id: "6", value: 6, bj: 6 },
    { id: "5", value: 5, bj: 5 },
    { id: "4", value: 4, bj: 4 },
    { id: "3", value: 3, bj: 3 },
    { id: "2", value: 2, bj: 2 },
  ];

  function freshDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({
          rank: rank.id,
          suit: suit.id,
          symbol: suit.symbol,
          color: suit.color,
          value: rank.value,
          bj: rank.bj,
        });
      }
    }
    return shuffle(deck);
  }

  function shuffle(deck) {
    const a = deck.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function el(card, opts = {}) {
    const div = document.createElement("div");
    div.className = `card ${card.color}${opts.held ? " held" : ""}${opts.clickable ? " clickable" : ""}`;
    if (opts.faceDown) {
      div.className = "card back";
      return div;
    }
    const rank = document.createElement("span");
    rank.textContent = card.rank;
    const suit = document.createElement("span");
    suit.className = "suit";
    suit.textContent = card.symbol;
    div.append(rank, suit);
    return div;
  }

  function renderHand(container, cards, opts = {}) {
    container.replaceChildren();
    cards.forEach((card, i) => {
      const faceDown = opts.hide && opts.hide.includes(i);
      const held = opts.held && opts.held[i];
      const node = el(card, {
        faceDown,
        held,
        clickable: !!opts.onClick,
      });
      if (opts.onClick) {
        node.addEventListener("click", () => opts.onClick(i));
      }
      container.appendChild(node);
    });
  }

  function blackjackTotal(hand) {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
      total += c.bj;
      if (c.rank === "A") aces += 1;
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces -= 1;
    }
    return total;
  }

  return { freshDeck, shuffle, el, renderHand, blackjackTotal, SUITS, RANKS };
})();
