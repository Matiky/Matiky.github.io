// Rack planner: packs servers into racks under both a space (U) and a power (kW) limit.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  const KINDS = { gpu: { label: 'GPU server', u: 4, w: 2400 }, storage: { label: 'Storage', u: 4, w: 700 }, compute: { label: 'Compute', u: 1, w: 450 }, network: { label: 'Switch', u: 1, w: 200 } };
  function order(seed, n = 90) { const g = Lab.rng(seed); return Array.from({ length: n }, (_, i) => { const r = g(); return { id: i, kind: r < 0.18 ? 'gpu' : r < 0.45 ? 'storage' : r < 0.9 ? 'compute' : 'network' }; }); }
  function place(list, lim, choose) {
    const racks = [];
    for (const s of list) {
      const fit = racks.filter(r => r.u + s.u <= lim.units && r.w + s.w <= lim.watts);
      let r = choose(fit, racks);
      if (!r) racks.push(r = { u: 0, w: 0, items: [] });
      r.items.push(s); r.u += s.u; r.w += s.w;
    }
    return racks;
  }
  function pack(items, { units = 42, watts = 10000 } = {}, method = 'planned') {
    const lim = { units, watts }, list = items.map(i => ({ ...i, ...KINDS[i.kind] }));
    const first = fit => fit[0], last = (fit, racks) => fit.includes(racks.at(-1)) ? racks.at(-1) : null;
    const fullest = fit => fit.length ? fit.reduce((a, b) => b.u / units + b.w / watts > a.u / units + a.w / watts ? b : a) : null;
    const by = f => [...list].sort((a, b) => f(b) - f(a));
    const tight = s => Math.max(s.u / units, s.w / watts), sum = s => s.u / units + s.w / watts;
    // Arrival order: fill one rack, then open the next.
    // Planned: run four packing heuristics and keep the one that needs the fewest racks.
    // First-fit in arrival order is one of them, so planned can never be worse than arrival.
    const racks = method === 'arrival' ? place(list, lim, last)
      : [place(by(tight), lim, first), place(by(sum), lim, first), place(by(tight), lim, fullest), place(list, lim, first)].reduce((a, b) => b.length < a.length ? b : a);
    const U = list.reduce((a, s) => a + s.u, 0), W = list.reduce((a, s) => a + s.w, 0);
    return { racks, floor: Math.max(Math.ceil(U / units), Math.ceil(W / watts)) };
  }
  const api = { KINDS, order, pack };
  Lab.racks = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
