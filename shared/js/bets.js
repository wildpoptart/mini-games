/** Shared chip-size controls: presets, custom, ¼ / ½ / ALL IN */
const BetUI = (() => {
  function mount(root, opts = {}) {
    const {
      initial = 25,
      presets = [10, 25, 50, 100],
      label = "Bet",
      onChange = () => {},
      getBank = () => (typeof Bankroll !== "undefined" ? Bankroll.get() : 0),
    } = opts;

    let amount = initial;

    root.innerHTML = `
      <div class="bet-bar bet-bar-ext" data-bet-ui>
        <div class="bet-presets"></div>
        <div class="bet-quick">
          <button type="button" class="chip ghost" data-frac="0.25">¼</button>
          <button type="button" class="chip ghost" data-frac="0.5">½</button>
          <button type="button" class="chip ghost" data-frac="1">ALL IN</button>
        </div>
        <label class="bet-custom">
          <span class="label">Custom</span>
          <input type="number" min="1" step="1" inputmode="numeric" />
        </label>
        <div class="bet-display">${label} <strong data-bet-val>${amount}</strong></div>
      </div>
    `;

    const presetsEl = root.querySelector(".bet-presets");
    presets.forEach((n) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.dataset.bet = String(n);
      btn.textContent = String(n);
      presetsEl.appendChild(btn);
    });

    const input = root.querySelector(".bet-custom input");
    const valEl = root.querySelector("[data-bet-val]");

    function setAmount(n, syncInput = true) {
      const bank = getBank();
      amount = Math.max(1, Math.floor(Number(n) || 1));
      if (bank > 0) amount = Math.min(amount, bank);
      valEl.textContent = Bankroll.fmt(amount);
      valEl.title = Bankroll.fmtFull(amount);
      if (syncInput) input.value = String(amount);
      root.querySelectorAll(".chip[data-bet]").forEach((btn) => {
        btn.classList.toggle("active", Number(btn.dataset.bet) === amount);
      });
      onChange(amount);
    }

    presetsEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-bet]");
      if (!btn || btn.disabled) return;
      setAmount(Number(btn.dataset.bet));
    });

    root.querySelector(".bet-quick").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-frac]");
      if (!btn || btn.disabled) return;
      const bank = getBank();
      const frac = Number(btn.dataset.frac);
      setAmount(Math.max(1, Math.floor(bank * frac)));
    });

    input.addEventListener("change", () => setAmount(input.value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        setAmount(input.value);
        input.blur();
      }
    });

    setAmount(initial);

    return {
      get: () => amount,
      set: setAmount,
      setDisabled(disabled) {
        root.querySelectorAll("button, input").forEach((el) => {
          el.disabled = disabled;
        });
      },
    };
  }

  return { mount };
})();
