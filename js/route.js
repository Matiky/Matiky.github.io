// Route finder: breadth-first search, Dijkstra and A* on a weighted grid.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  class Heap {
    constructor() { this.a = []; }
    push(k, v) { const a = this.a; let i = a.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
    pop() { const a = this.a, top = a[0], end = a.pop(); if (a.length) { a[0] = end; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= a.length) break; if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++; if (a[i][0] <= a[c][0]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } } return top; }
    get size() { return this.a.length; }
  }
  // cost[y][x]: 0 = wall, 1 = road, 5 = mud. Costs are paid on entering a cell.
  function find(cost, start, goal, method) {
    const h = cost.length, w = cost[0].length, id = (x, y) => y * w + x;
    const G = id(...goal), S = id(...start), dist = Array(w * h).fill(Infinity), from = Array(w * h).fill(-1), closed = Array(w * h).fill(false), order = [];
    const est = i => method === 'astar' ? Math.abs(i % w - goal[0]) + Math.abs(Math.floor(i / w) - goal[1]) : 0;
    const q = new Heap(); let n = 0;
    dist[S] = 0; q.push(est(S), S);
    while (q.size) {
      const i = q.pop()[1]; if (closed[i]) continue;
      closed[i] = true; order.push(i); if (i === G) break;
      const x = i % w, y = Math.floor(i / w);
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const c = cost[y + dy]?.[x + dx]; if (!c) continue;
        const j = id(x + dx, y + dy), d = dist[i] + (method === 'bfs' ? 1 : c);
        if (d < dist[j]) { dist[j] = d; from[j] = i; q.push(d + est(j) + (++n) * 1e-9, j); }
      }
    }
    const path = [];
    if (closed[G]) for (let i = G; i !== -1; i = from[i]) path.unshift([i % w, Math.floor(i / w)]);
    return { path, order: order.map(i => [i % w, Math.floor(i / w)]), explored: order.length, cost: path.length ? path.slice(1).reduce((a, [x, y]) => a + cost[y][x], 0) : Infinity };
  }
  function terrain(w, h, seed) {
    const g = Lab.rng(seed), c = Array.from({ length: h }, () => Array(w).fill(1));
    for (let k = 0; k < 5; k++) { const cx = g.int(w), cy = g.int(h), r = g.range(1.6, 3.2); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, y - cy) < r) c[y][x] = 5; }
    for (let k = 0; k < 9; k++) { let x = g.int(w), y = g.int(h); const v = g() < 0.6, n = 3 + g.int(4); for (let i = 0; i < n; i++) { if (c[y]?.[x] !== undefined) c[y][x] = 0; v ? y++ : x++; } }
    return c;
  }
  const api = { find, terrain };
  Lab.route = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
