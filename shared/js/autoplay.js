/** Shared autoplay: run N rounds, stop on demand or when a round fails. */
const Autoplay = (() => {
  function mount(root, opts = {}) {
    const {
      defaultCount = 10,
      min = 1,
      max = 100,
      gapMs = 420,
      playRound = async () => false,
      onRunningChange = () => {},
    } = opts;

    let running = false;
    let left = 0;
    let timer = 0;
    let generation = 0;

    root.innerHTML = `
      <div class="autoplay-bar" data-autoplay>
        <label class="autoplay-count">
          <span class="label">Auto</span>
          <input type="number" min="${min}" max="${max}" step="1" inputmode="numeric" value="${defaultCount}" />
        </label>
        <button type="button" class="btn" data-auto-start>Autoplay</button>
        <button type="button" class="btn danger ghost" data-auto-stop hidden>Stop</button>
        <span class="autoplay-left" data-auto-left hidden></span>
      </div>
    `;

    const countInput = root.querySelector(".autoplay-count input");
    const startBtn = root.querySelector("[data-auto-start]");
    const stopBtn = root.querySelector("[data-auto-stop]");
    const leftEl = root.querySelector("[data-auto-left]");

    function clampCount(v) {
      const n = Math.floor(Number(v) || defaultCount);
      return Math.min(max, Math.max(min, n));
    }

    function paintLeft() {
      if (!running) {
        leftEl.hidden = true;
        leftEl.textContent = "";
        return;
      }
      leftEl.hidden = false;
      leftEl.textContent = `${left} left`;
    }

    function setRunning(next) {
      running = next;
      startBtn.hidden = running;
      stopBtn.hidden = !running;
      countInput.disabled = running;
      paintLeft();
      onRunningChange(running);
    }

    function stop() {
      generation += 1;
      if (timer) {
        window.clearTimeout(timer);
        timer = 0;
      }
      left = 0;
      setRunning(false);
    }

    async function tick(gen) {
      if (gen !== generation || !running) return;
      if (left <= 0) {
        stop();
        return;
      }

      let ok = false;
      try {
        ok = await playRound();
      } catch {
        ok = false;
      }

      if (gen !== generation || !running) return;
      if (ok === false) {
        stop();
        return;
      }

      left -= 1;
      paintLeft();
      if (left <= 0) {
        stop();
        return;
      }

      timer = window.setTimeout(() => tick(gen), gapMs);
    }

    function start() {
      if (running) return;
      const count = clampCount(countInput.value);
      countInput.value = String(count);
      left = count;
      generation += 1;
      const gen = generation;
      setRunning(true);
      tick(gen);
    }

    startBtn.addEventListener("click", start);
    stopBtn.addEventListener("click", stop);
    countInput.addEventListener("change", () => {
      countInput.value = String(clampCount(countInput.value));
    });

    return {
      isRunning: () => running,
      stop,
      setDisabled(disabled) {
        if (running) return;
        startBtn.disabled = disabled;
        countInput.disabled = disabled;
      },
    };
  }

  return { mount };
})();
