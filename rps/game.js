(() => {
  const MOVES = ["rock", "paper", "scissors"];
  const LABEL = { rock: "Rock", paper: "Paper", scissors: "Scissors" };
  const GLYPH = { rock: "R", paper: "P", scissors: "S" };
  const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
  const COUNTER = { rock: "paper", paper: "scissors", scissors: "rock" };
  const MEMORY_KEY = "rps-memory";

  let bet = 25;
  let move = "rock";
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("rps-history") || "[]");
  let memory = loadMemory(); // last up to 3 player throws, newest last

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const houseEl = $("house-move");
  const playerEl = $("player-move");

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function loadMemory() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(MEMORY_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw.filter((m) => MOVES.includes(m)).slice(-3);
    } catch {
      return [];
    }
  }

  function saveMemory() {
    sessionStorage.setItem(MEMORY_KEY, JSON.stringify(memory.slice(-3)));
  }

  function remember(playerMove) {
    memory.push(playerMove);
    memory = memory.slice(-3);
    saveMemory();
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function counts(list) {
    const c = { rock: 0, paper: 0, scissors: 0 };
    list.forEach((m) => {
      c[m] += 1;
    });
    return c;
  }

  function mostCommon(list) {
    const c = counts(list);
    let best = list[list.length - 1];
    let n = -1;
    MOVES.forEach((m) => {
      if (c[m] > n) {
        n = c[m];
        best = m;
      }
    });
    return best;
  }

  /** Predict the player's next throw from the last ≤3 hands, then mind-game it. */
  function houseThrow(playerNow) {
    // Cold open: no history yet — slight bias against a first-hand rock habit.
    if (!memory.length) {
      return Math.random() < 0.55 ? COUNTER.rock : pickRandom(MOVES);
    }

    const last = memory[memory.length - 1];
    const freq = mostCommon(memory);
    let predicted = freq;

    // Detect simple cycling (R→P→S→R…) over the window.
    if (memory.length === 3) {
      const [a, b, c] = memory;
      if (COUNTER[a] === b && COUNTER[b] === c) predicted = COUNTER[c];
      else if (BEATS[a] === b && BEATS[b] === c) predicted = BEATS[c];
      // Double-tap then switch: A A B → lean toward repeating B or beating A.
      else if (a === b && b !== c) predicted = Math.random() < 0.6 ? c : a;
    } else if (memory.length === 2) {
      const [a, b] = memory;
      if (a === b) predicted = a; // streak — expect another
      else predicted = Math.random() < 0.55 ? b : a;
    }

    // Win/lose psychology from last result pill if available.
    const lastMark = history[0];
    if (lastMark === "W") {
      // Player just won — many repeat the hot hand.
      predicted = Math.random() < 0.65 ? last : predicted;
    } else if (lastMark === "L") {
      // Player just lost — often switch away from last throw.
      const alts = MOVES.filter((m) => m !== last);
      predicted = Math.random() < 0.6 ? pickRandom(alts) : predicted;
    }

    // Mind games: usually counter the prediction; sometimes mirror (bait);
    // rarely throw what loses to the prediction (double-bluff).
    const roll = Math.random();
    let choice;
    if (roll < 0.62) choice = COUNTER[predicted];
    else if (roll < 0.82) choice = predicted;
    else choice = BEATS[predicted];

    // Tiny noise so it never feels fully solved.
    if (Math.random() < 0.12) choice = pickRandom(MOVES);

    // Soft anti-exploit: if player locked the same throw 3 times, hard-counter it.
    if (memory.length === 3 && memory.every((m) => m === memory[0])) {
      choice = COUNTER[memory[0]];
    }

    // The house "reads" after you lock in — it can react to this throw a little,
    // but not always, so it still feels like mind games rather than cheating.
    if (Math.random() < 0.28) choice = COUNTER[playerNow];

    return choice;
  }

  function setMove(m) {
    move = m;
    playerEl.textContent = GLYPH[m];
    playerEl.dataset.move = m;
    document.querySelectorAll(".chip[data-move]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.move === m);
    });
  }

  document.querySelectorAll(".chip[data-move]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (busy || autoplay.isRunning()) return;
      setMove(btn.dataset.move);
    });
  });
  setMove("rock");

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
    history.slice(0, 12).forEach((h) => {
      const pill = document.createElement("span");
      pill.className = `pill ${h === "W" ? "high" : h === "L" ? "low" : ""}`;
      pill.textContent = h;
      row.appendChild(pill);
    });
  }

  function showHouse(m) {
    houseEl.textContent = m ? GLYPH[m] : "?";
    houseEl.dataset.move = m || "";
  }

  function setLocked(locked) {
    betUI.setDisabled(locked);
    $("throw").disabled = locked;
    document.querySelectorAll(".chip[data-move]").forEach((b) => {
      b.disabled = locked;
    });
    if (!autoplay.isRunning()) autoplay.setDisabled(locked);
  }

  function playRound() {
    if (busy) return Promise.resolve(false);
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return Promise.resolve(false);
    }
    Bankroll.bet(bet);
    busy = true;
    setLocked(true);

    showHouse("");
    houseEl.classList.remove("reveal");
    void houseEl.offsetWidth;
    houseEl.classList.add("shaking");
    setStatus(
      memory.length
        ? `Reading your last ${memory.length} throw${memory.length > 1 ? "s" : ""}…`
        : "Throwing…"
    );

    const house = houseThrow(move);

    return new Promise((resolve) => {
      window.setTimeout(() => {
        houseEl.classList.remove("shaking");
        showHouse(house);
        houseEl.classList.add("reveal");

        let mark = "T";
        if (move === house) {
          Bankroll.payout(bet);
          setStatus(`Tie · ${LABEL[move]} · push`, "push");
          mark = "T";
        } else if (BEATS[move] === house) {
          const win = Math.floor(bet * 1.95);
          Bankroll.payout(win);
          Bankroll.outcome("win");
          setStatus(`${LABEL[move]} beats ${LABEL[house]} · +${Bankroll.fmt(win)}`, "win");
          mark = "W";
        } else {
          Bankroll.outcome("lose");
          setStatus(`${LABEL[house]} beats ${LABEL[move]} · no win`, "lose");
          mark = "L";
        }

        remember(move);
        history.unshift(mark);
        history = history.slice(0, 12);
        sessionStorage.setItem("rps-history", JSON.stringify(history));
        paintHistory();

        busy = false;
        if (!autoplay.isRunning()) setLocked(false);
        resolve(true);
      }, 700);
    });
  }

  const autoplay = Autoplay.mount($("auto-mount"), {
    defaultCount: 10,
    gapMs: 320,
    playRound,
    onRunningChange(running) {
      if (!running && !busy) setLocked(false);
      if (running) setLocked(true);
    },
  });

  $("throw").addEventListener("click", () => {
    if (autoplay.isRunning()) return;
    playRound();
  });
  showHouse("");
  paintHistory();
})();
