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

  function stopLightStep(mult = 0, strength = 1) {
    const hot = mult >= 5;
    const cold = mult === 0;
    tone({
      freq: cold ? 240 + Math.random() * 40 : hot ? 880 + Math.random() * 120 : 420 + mult * 70,
      dur: cold ? 0.022 : 0.028,
      type: cold ? "square" : "triangle",
      gain: (cold ? 0.02 : hot ? 0.04 : 0.028) * strength,
    });
  }

  function stopLightStart() {
    tone({ freq: 320, dur: 0.06, type: "sine", gain: 0.035, slide: 160 });
    window.setTimeout(() => {
      tone({ freq: 480, dur: 0.05, type: "triangle", gain: 0.03 });
    }, 40);
  }

  function stopLightResult(mult) {
    if (mult <= 0) {
      tone({ freq: 180, dur: 0.18, type: "sawtooth", gain: 0.045, slide: -90 });
      window.setTimeout(() => {
        tone({ freq: 120, dur: 0.22, type: "sine", gain: 0.04, slide: -40 });
      }, 70);
      return;
    }
    if (mult >= 5) {
      tone({ freq: 440, dur: 0.1, type: "sine", gain: 0.05, slide: 220 });
      window.setTimeout(() => tone({ freq: 660, dur: 0.12, type: "triangle", gain: 0.045, slide: 180 }), 80);
      window.setTimeout(() => tone({ freq: 880, dur: 0.16, type: "sine", gain: 0.04 }), 160);
      return;
    }
    tone({
      freq: 360 + mult * 40,
      dur: 0.14,
      type: "sine",
      gain: 0.045,
      slide: 90,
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

  return {
    tick,
    plinkoPeg,
    plinkoLand,
    stopLightStep,
    stopLightStart,
    stopLightResult,
    unlock,
    tone,
  };
})();
