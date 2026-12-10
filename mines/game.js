(() => {
  const SIZE = 5;
  const CELLS = SIZE * SIZE;
  const RTP = 0.97;

  let bet = 25;
  let mines = 5;
  let phase = "lobby"; // lobby | play | done
  let mineSet = new Set();
  let revealed = new Set();
  let stake = 0;
  let history = JSON.parse(sessionStorage.getItem("mines-history") || "[]");

  const $ = (id) => document.getElementById(id);
  const status = $("status");
  const grid = $("grid");
  const cells = [];

  const betUI = BetUI.mount($("bet-mount"), {
    initial: 25,
    onChange: (n) => {
      bet = n;
    },
  });

  function setStatus(text, kind = "") {
    status.textContent = text;
    status.className = "status";
    if (text) {
      void status.offsetWidth;
      status.className = `status ${kind} status-pop`.trim();
    }
  }

  function gemsLeft() {
    return CELLS - mines - revealed.size;
  }

  function currentMult() {
    if (!revealed.size) return 1;
    let mult = 1;
    for (let i = 0; i < revealed.size; i++) {
      const safeLeft = CELLS - mines - i;
      const totalLeft = CELLS - i;
      mult *= (totalLeft / safeLeft) * RTP;
    }
    return Math.floor(mult * 100) / 100;
  }

  function paintHistory() {
    const row = $("history");
    row.replaceChildren();
    history.slice(0, 10).forEach((h) => {
      const pill = document.createElement("span");
      const ok = typeof h === "number" ? h >= 1.5 : String(h).startsWith("+");
      pill.className = `pill ${ok ? "high" : "low"}`;
      pill.textContent = typeof h === "number" ? `${h.toFixed(2)}×` : h;
      row.appendChild(pill);
    });
  }

  function paintMeta() {
    const mult = currentMult();
    $("mult").textContent = `${mult.toFixed(2)}×`;
    $("safe").textContent = String(revealed.size);
    $("payout-preview").textContent =
      phase === "play" ? `Cash ${Bankroll.fmt(Math.floor(stake * mult))}` : "—";
  }

  function buildGrid() {
    grid.replaceChildren();
    cells.length = 0;
    for (let i = 0; i < CELLS; i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "mines-cell";
      btn.dataset.index = String(i);
      btn.addEventListener("click", () => reveal(i));
      grid.appendChild(btn);
      cells.push(btn);
    }
  }

  function paintGrid(showMines = false) {
    cells.forEach((cell, i) => {
      cell.className = "mines-cell";
      cell.disabled = phase !== "play";
      if (revealed.has(i)) {
        cell.classList.add("gem");
        cell.textContent = "◆";
        cell.disabled = true;
      } else if (showMines && mineSet.has(i)) {
        cell.classList.add("mine");
        cell.textContent = "●";
        cell.disabled = true;
      } else {
        cell.textContent = "";
      }
    });
  }

  function setControls() {
    $("start").disabled = phase === "play";
    $("start").textContent = phase === "play" ? "In round" : "Start";
    $("cashout").disabled = phase !== "play" || revealed.size === 0;
    betUI.setDisabled(phase === "play");
    document.querySelectorAll("#mine-bar .chip").forEach((b) => {
      b.disabled = phase === "play";
    });
  }

  function start() {
    if (phase === "play") return;
    if (!Bankroll.canBet(bet)) {
      setStatus("Not enough chips.", "lose");
      return;
    }
    Bankroll.bet(bet);
    stake = bet;
    mineSet = new Set();
    while (mineSet.size < mines) mineSet.add(Math.floor(Math.random() * CELLS));
    revealed = new Set();
    phase = "play";
    setStatus("Reveal gems — avoid mines");
    paintGrid();
    paintMeta();
    setControls();
  }

  function bust(index) {
    phase = "done";
    Bankroll.outcome("lose");
    history.unshift("X");
    history = history.slice(0, 10);
    sessionStorage.setItem("mines-history", JSON.stringify(history));
    paintHistory();
    paintGrid(true);
    cells[index].classList.add("hit");
    setStatus("Mine · round over", "lose");
    stake = 0;
    setControls();
    paintMeta();
  }

  function reveal(index) {
    if (phase !== "play" || revealed.has(index)) return;
    if (mineSet.has(index)) {
      bust(index);
      return;
    }
    revealed.add(index);
    paintGrid();
    paintMeta();
    if (gemsLeft() === 0) {
      cashout(true);
      return;
    }
    setStatus(`Safe · ${currentMult().toFixed(2)}×`);
    setControls();
  }

  function cashout(cleared = false) {
    if (phase !== "play" || !revealed.size) return;
    const mult = currentMult();
    const win = Math.floor(stake * mult);
    Bankroll.payout(win);
    if (win > stake) Bankroll.outcome("win");
    else if (win < stake) Bankroll.outcome("lose");
    history.unshift(mult);
    history = history.slice(0, 10);
    sessionStorage.setItem("mines-history", JSON.stringify(history));
    paintHistory();
    phase = "done";
    paintGrid(true);
    setStatus(
      cleared
        ? `Cleared board · +${Bankroll.fmt(win)}`
        : `Cashed ${mult.toFixed(2)}× · +${Bankroll.fmt(win)}`,
      win >= stake ? "win" : "lose"
    );
    stake = 0;
    setControls();
    paintMeta();
  }

  document.querySelectorAll("#mine-bar .chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase === "play") return;
      mines = Number(btn.dataset.mines);
      document.querySelectorAll("#mine-bar .chip").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.mines) === mines);
      });
    });
  });

  $("start").addEventListener("click", start);
  $("cashout").addEventListener("click", () => cashout(false));
  buildGrid();
  paintHistory();
  paintMeta();
  setControls();
})();
