// Robot trainer: tabular Q-learning in a slippery grid world.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  const MOVES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // . floor, # wall, o pit, S start, G goal
  const MAP = ['............', '............', '....##......', '............', 'S.oooooooo.G'];
  class World {
    constructor(rows = MAP, slip = 0) {
      this.g = rows.map(r => [...r]); this.h = rows.length; this.w = rows[0].length; this.slip = slip;
      this.g.forEach((r, y) => r.forEach((c, x) => { if (c === 'S') this.start = [x, y]; if (c === 'G') this.goal = [x, y]; }));
    }
    step([x, y], a, rnd) {
      if (rnd() < this.slip) a = (a + (rnd() < 0.5 ? 1 : 3)) % 4;    // wheels slip sideways
      const nx = x + MOVES[a][0], ny = y + MOVES[a][1], c = this.g[ny]?.[nx];
      if (!c || c === '#') return { s: [x, y], r: -1, end: false };
      if (c === 'o') return { s: [nx, ny], r: -60, end: true, fell: true };
      if (c === 'G') return { s: [nx, ny], r: 40, end: true, won: true };
      return { s: [nx, ny], r: -1, end: false };
    }
  }
  const argmax = q => q.indexOf(Math.max(...q));
  class Agent {
    constructor(world, seed = 1) { this.world = world; this.rnd = Lab.rng(seed); this.Q = world.g.map(r => r.map(() => [0, 0, 0, 0])); this.n = world.g.map(r => r.map(() => [0, 0, 0, 0])); this.episodes = 0; this.history = []; }
    train(episodes) {
      const { world: W, rnd, Q } = this;
      for (let e = 0; e < episodes; e++) {
        const eps = Math.max(0.05, 0.9 * 0.999 ** this.episodes);
        let s = W.start, total = 0;
        for (let t = 0; t < 150; t++) {
          const q = Q[s[1]][s[0]], a = rnd() < eps ? rnd.int(4) : argmax(q), o = W.step(s, a, rnd);
          const lr = Math.max(0.03, 1 / (1 + 0.1 * this.n[s[1]][s[0]][a]++));
          q[a] += lr * (o.r + (o.end ? 0 : 0.98 * Math.max(...Q[o.s[1]][o.s[0]])) - q[a]);
          total += o.r; s = o.s; if (o.end) break;
        }
        this.episodes++; this.history.push(total);
      }
    }
    best(x, y) { return argmax(this.Q[y][x]); }
    // One run of the learned policy with no slipping, for drawing.
    path() { const slip = this.world.slip; this.world.slip = 0; let s = this.world.start; const p = [s]; for (let t = 0; t < 60; t++) { const o = this.world.step(s, this.best(...s), () => 1); s = o.s; p.push(s); if (o.end) break; } this.world.slip = slip; return p; }
    evaluate(n = 500, seed = 99) {
      const rnd = Lab.rng(seed); let won = 0, fell = 0;
      for (let i = 0; i < n; i++) { let s = this.world.start; for (let t = 0; t < 200; t++) { const o = this.world.step(s, this.best(...s), rnd); s = o.s; if (o.end) { o.won ? won++ : fell++; break; } } }
      return { won: won / n, fell: fell / n };
    }
  }
  const api = { MAP, MOVES, World, Agent };
  Lab.robot = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
