(() => {
  const MOVES = ["rock", "paper", "scissors"];
  const LABEL = { rock: "Rock", paper: "Paper", scissors: "Scissors" };
  const GLYPH = { rock: "R", paper: "P", scissors: "S" };
  const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };

  let bet = 25;
  let move = "rock";
  let busy = false;
  let history = JSON.parse(sessionStorage.getItem("rps-history") || "[]");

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
      if (busy) return;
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

  function throwDown() {
    if (busy) return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    busy = true;
    $("throw").disabled = true;
    betUI.setDisabled(true);
    document.querySelectorAll(".chip[data-move]").forEach((b) => {
      b.disabled = true;
    });

    showHouse("");
    houseEl.classList.remove("reveal");
    void houseEl.offsetWidth;
    houseEl.classList.add("shaking");
    setStatus("Throwing…");

    const house = MOVES[Math.floor(Math.random() * MOVES.length)];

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

      history.unshift(mark);
      history = history.slice(0, 12);
      sessionStorage.setItem("rps-history", JSON.stringify(history));
      paintHistory();

      busy = false;
      $("throw").disabled = false;
      betUI.setDisabled(false);
      document.querySelectorAll(".chip[data-move]").forEach((b) => {
        b.disabled = false;
      });
    }, 700);
  }

  $("throw").addEventListener("click", throwDown);
  showHouse("");
  paintHistory();
})();
