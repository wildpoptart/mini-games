const Sfx = (() => {
  let ctx = null;

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone({ freq = 440, dur = 0.05, type = "square", gain = 0.04, slide = 0 }) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function tick(strength = 1) {
    tone({
      freq: 1800 + Math.random() * 400,
      dur: 0.018,
      type: "square",
      gain: 0.025 * strength,
    });
  }

  function plinkoPeg() {
    tone({
      freq: 600 + Math.random() * 500,
      dur: 0.03,
      type: "triangle",
      gain: 0.03,
    });
  }

  function plinkoLand(hot) {
    tone({
      freq: hot ? 520 : 220,
      dur: 0.12,
      type: "sine",
      gain: 0.05,
      slide: hot ? 180 : -40,
    });
  }

  function unlock() {
    ac();
  }

  document.addEventListener(
    "pointerdown",
    () => {
      unlock();
    },
    { once: true }
  );

  return { tick, plinkoPeg, plinkoLand, unlock, tone };
})();
