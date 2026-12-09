const Cards = (() => {
  let seq = 0;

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

  function stamp(card) {
    if (!card._id) card._id = `c${++seq}`;
    return card;
  }

  function freshDeck() {
    const deck = [];
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push(
          stamp({
            rank: rank.id,
            suit: suit.id,
            symbol: suit.symbol,
            color: suit.color,
            value: rank.value,
            bj: rank.bj,
          })
        );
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

  function fillFace(div, card) {
    div.replaceChildren();
    const rank = document.createElement("span");
    rank.textContent = card.rank;
    const suit = document.createElement("span");
    suit.className = "suit";
    suit.textContent = card.symbol;
    div.append(rank, suit);
  }

  function el(card, opts = {}) {
    stamp(card);
    const div = document.createElement("div");
    const faceDown = !!opts.faceDown;
    div.dataset.id = card._id;
    div.className = faceDown
      ? "card back"
      : `card ${card.color}${opts.held ? " held" : ""}${opts.clickable ? " clickable" : ""}${
          opts.winner ? " winner" : ""
        }`;
    if (!faceDown) fillFace(div, card);
    return div;
  }

  function playIn(node, delayMs) {
    node.classList.add("deal-in");
    node.style.animationDelay = `${delayMs}ms`;
    const clear = () => {
      node.classList.remove("deal-in");
      node.style.animationDelay = "";
      node.removeEventListener("animationend", clear);
    };
    node.addEventListener("animationend", clear);
  }

  function flipReveal(node, card, opts) {
    node.classList.add("flipping");
    window.setTimeout(() => {
      node.classList.remove("back", "flipping");
      node.classList.add(card.color);
      if (opts.held) node.classList.add("held");
      if (opts.clickable) node.classList.add("clickable");
      if (opts.winner) node.classList.add("winner");
      fillFace(node, card);
      node.classList.add("flip-in");
      const clear = () => {
        node.classList.remove("flip-in");
        node.removeEventListener("animationend", clear);
      };
      node.addEventListener("animationend", clear);
    }, 160);
  }

  /**
   * Incremental hand render — animates only new or flipped cards.
   * opts: hide[], held[], winners[], onClick, animate (default true)
   */
  function renderHand(container, cards, opts = {}) {
    const animate = opts.animate !== false;
    const byId = new Map();
    [...container.children].forEach((node) => {
      if (node.dataset.id) byId.set(node.dataset.id, node);
    });

    const nextIds = new Set(cards.map((c) => stamp(c)._id));
    byId.forEach((node, id) => {
      if (!nextIds.has(id)) node.remove();
    });

    let newIndex = 0;
    cards.forEach((card, i) => {
      stamp(card);
      const faceDown = !!(opts.hide && opts.hide.includes(i));
      const held = !!(opts.held && opts.held[i]);
      const winner = !!(opts.winners && opts.winners[i]);
      let node = byId.get(card._id);

      if (!node) {
        node = el(card, { faceDown, held, clickable: !!opts.onClick, winner });
        container.appendChild(node);
        if (animate) {
          playIn(node, newIndex * 70);
          newIndex += 1;
        }
      } else {
        const wasDown = node.classList.contains("back");
        if (wasDown && !faceDown) {
          if (animate) flipReveal(node, card, { held, clickable: !!opts.onClick, winner });
          else {
            node.className = `card ${card.color}`;
            fillFace(node, card);
          }
        } else if (!wasDown && faceDown) {
          node.className = "card back";
          node.replaceChildren();
        } else if (!faceDown) {
          node.classList.toggle("held", held);
          node.classList.toggle("clickable", !!opts.onClick);
          node.classList.toggle("winner", winner);
          node.classList.toggle("red", card.color === "red");
          node.classList.toggle("black", card.color === "black");
        }
        // keep DOM order
        if (container.children[i] !== node) {
          container.insertBefore(node, container.children[i] || null);
        }
      }

      node.onclick = null;
      if (opts.onClick) {
        node.onclick = () => opts.onClick(i);
      }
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

  return { freshDeck, shuffle, el, renderHand, blackjackTotal, stamp, SUITS, RANKS };
})();
