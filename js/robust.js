// Adversarial lab: a small neural net written from scratch (no libraries),
// attacked with FGSM and hardened with adversarial training.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  function moons(n, noise, seed) {
    const g = Lab.rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const y = i % 2, a = Math.PI * g();
      out.push({ x: [(y ? 1 - Math.cos(a) : Math.cos(a)) - 0.5 + g.gauss(0, noise), (y ? 0.5 - Math.sin(a) : Math.sin(a)) - 0.25 + g.gauss(0, noise)], y });
    }
    return out;
  }
  class Net {
    constructor(sizes, seed) {
      const g = Lab.rng(seed);
      this.W = []; this.b = []; this.t = 0;
      for (let l = 0; l < sizes.length - 1; l++) {
        this.W.push(Array.from({ length: sizes[l + 1] }, () => Array.from({ length: sizes[l] }, () => g.gauss(0, Math.sqrt(1 / sizes[l])))));
        this.b.push(Array(sizes[l + 1]).fill(0));
      }
      const zero = () => ({ W: this.W.map(m => m.map(r => r.map(() => 0))), b: this.b.map(r => r.map(() => 0)) });
      this.zero = zero; this.m = zero(); this.v = zero();
    }
    forward(x) {
      const a = [x];
      this.W.forEach((M, l) => {
        const p = a[l], last = l === this.W.length - 1;
        a.push(M.map((r, i) => { let s = this.b[l][i]; for (let j = 0; j < r.length; j++) s += r[j] * p[j]; return last ? 1 / (1 + Math.exp(-s)) : Math.tanh(s); }));
      });
      return a;
    }
    predict(x) { return this.forward(x).at(-1)[0]; }
    // Backprop for binary cross-entropy. Adds to `g` if given; returns dLoss/dInput.
    backward(a, y, g) {
      let d = [a.at(-1)[0] - y];
      for (let l = this.W.length - 1; l >= 0; l--) {
        const p = a[l], M = this.W[l];
        if (g) for (let i = 0; i < M.length; i++) { g.b[l][i] += d[i]; for (let j = 0; j < p.length; j++) g.W[l][i][j] += d[i] * p[j]; }
        d = p.map((v, j) => { let s = 0; for (let i = 0; i < M.length; i++) s += M[i][j] * d[i]; return l ? s * (1 - v * v) : s; });
      }
      return d;
    }
    // Fast Gradient Sign Method: step each input by eps in the direction that raises the loss.
    fgsm(x, y, eps) { const d = this.backward(this.forward(x), y); return x.map((v, i) => v + eps * Math.sign(d[i])); }
    step(data, lr, eps) {
      const g = this.zero(), n = data.length * (eps ? 2 : 1);
      for (const p of data) {
        this.backward(this.forward(p.x), p.y, g);
        if (eps) this.backward(this.forward(this.fgsm(p.x, p.y, eps)), p.y, g);
      }
      const k = ++this.t, c1 = 1 - 0.9 ** k, c2 = 1 - 0.999 ** k;
      const upd = (w, gr, m, v) => { for (let j = 0; j < w.length; j++) { const q = gr[j] / n; m[j] = 0.9 * m[j] + 0.1 * q; v[j] = 0.999 * v[j] + 0.001 * q * q; w[j] -= lr * (m[j] / c1) / (Math.sqrt(v[j] / c2) + 1e-8); } };
      this.W.forEach((M, l) => { M.forEach((r, i) => upd(r, g.W[l][i], this.m.W[l][i], this.v.W[l][i])); upd(this.b[l], g.b[l], this.m.b[l], this.v.b[l]); });
    }
    accuracy(data, eps = 0) { return data.filter(p => (this.predict(eps ? this.fgsm(p.x, p.y, eps) : p.x) > 0.5) === !!p.y).length / data.length; }
  }
  const api = { moons, Net };
  Lab.robust = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
