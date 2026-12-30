// Clap switch: finds a double clap in audio by looking for two short, sharp energy spikes.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  const RATE = 8000, FRAME = 80;                                // 10 ms frames
  // Synthetic 4-second recording with claps and distractors.
  function record(seed, noise = 0.05, kind) {
    const g = Lab.rng(seed), n = RATE * 4, x = new Float32Array(n), marks = [];
    kind = kind || ['double', 'double', 'single', 'thud', 'slow'][g.int(5)];
    for (let i = 0; i < n; i++) x[i] = g.gauss(0, noise * 0.5);
    const clap = t => { const amp = g.range(0.5, 0.9), s = Math.floor(t * RATE); for (let i = 0; i < 900 && s + i < n; i++) x[s + i] += amp * g.gauss(0, 0.6) * Math.exp(-i / 110); marks.push({ t, what: 'clap' }); };
    const t0 = g.range(0.6, 1.8);
    if (kind === 'double') { clap(t0); clap(t0 + g.range(0.2, 0.5)); }
    if (kind === 'single') clap(t0);
    if (kind === 'slow') { clap(t0); clap(t0 + g.range(0.95, 1.4)); }
    if (kind === 'thud') for (const t of [t0, t0 + 0.35]) { const s = Math.floor(t * RATE); for (let i = 0; i < 4800 && s + i < n; i++) x[s + i] += 0.7 * Math.sin(2 * Math.PI * 70 * i / RATE) * Math.exp(-i / 1300); marks.push({ t, what: 'thud' }); }
    return { x, kind, marks };
  }
  function detect(x, { sensitivity = 8 } = {}) {
    const e = [];
    // First difference removes low rumble, so thuds and footsteps mostly vanish.
    for (let f = 0; (f + 1) * FRAME <= x.length; f++) { let s = 0; for (let i = Math.max(1, f * FRAME); i < (f + 1) * FRAME; i++) { const d = x[i] - x[i - 1]; s += d * d; } e.push(Math.sqrt(s / FRAME)); }
    const base = [...e].sort((a, b) => a - b)[e.length >> 1], gate = Math.max(base * (1 + 20 / sensitivity), 0.04), hits = [];
    for (let f = 2; f < e.length; f++) {
      if (e[f] < gate || e[f] < 2 * e[f - 2] || (hits.length && f - hits.at(-1) < 10)) continue;
      const after = e[Math.min(f + 9, e.length - 1)];
      if (after < Math.max(e[f], e[f + 1] || 0) * 0.6) hits.push(f);  // a clap dies away within 90 ms
    }
    const times = hits.map(f => f * FRAME / RATE); let pair = null;
    for (let i = 1; i < times.length; i++) { const d = times[i] - times[i - 1]; if (d >= 0.15 && d <= 0.65) { pair = [times[i - 1], times[i]]; break; } }
    return { env: e, gate, hits: times, pair };
  }
  function grade(noise, opts, n = 200) {
    let tp = 0, fp = 0, fn = 0, tn = 0;
    for (let i = 0; i < n; i++) { const r = record(5000 + i, noise), d = !!detect(r.x, opts).pair; r.kind === 'double' ? (d ? tp++ : fn++) : (d ? fp++ : tn++); }
    return { tp, fp, fn, tn, n };
  }
  const api = { RATE, record, detect, grade };
  Lab.clap = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
