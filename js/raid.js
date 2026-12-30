// Raid planner: browser port of github.com/Matiky/coc-attack-planner.
// Tick-based battle simulator + random search + hill climbing over deployments.
// Stats are rough placeholders, not real game values. No walls, no pathfinding.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  const MAP = 44, LIMIT = 180, DT = 0.2;
  const B = {
    cannon: { size: 3, hp: 3000, dmg: 180, every: 0.8, range: 9, hits: 'ground' },
    archer_tower: { size: 3, hp: 2600, dmg: 120, every: 0.5, range: 10, hits: 'both' },
    mortar: { size: 3, hp: 1900, dmg: 260, every: 5, range: 11, min: 4, splash: 1.5, hits: 'ground' },
    wizard_tower: { size: 3, hp: 3000, dmg: 170, every: 1.3, range: 7, splash: 1, hits: 'both' },
    air_defense: { size: 3, hp: 2200, dmg: 650, every: 1, range: 10, hits: 'air' },
    beam_tower: { size: 2, hp: 4500, dmg: 60, every: 0.128, range: 9, hits: 'both', ramp: true },
    crossbow: { size: 3, hp: 5000, dmg: 40, every: 0.128, range: 12, hits: 'both' },
    artillery: { size: 4, hp: 5500, dmg: 500, every: 10, range: 50, min: 7, splash: 2, hits: 'both', wakes: 200 },
    hall: { size: 4, hp: 9000 }, vault: { size: 3, hp: 4000 }, camp: { size: 4, hp: 900 },
    workshop: { size: 3, hp: 1500 }, hut: { size: 2, hp: 250 }
  };
  const T = {
    barbarian: { room: 1, hp: 300, dmg: 60, every: 1, range: 0.4, speed: 2 },
    archer: { room: 1, hp: 130, dmg: 50, every: 1, range: 3.5, speed: 2 },
    giant: { room: 5, hp: 3600, dmg: 200, every: 2, range: 1, speed: 1.4, defenseFirst: true },
    wizard: { room: 4, hp: 280, dmg: 280, every: 1.5, range: 3, speed: 1.6, splash: 0.4 },
    balloon: { room: 5, hp: 1400, dmg: 900, every: 3, range: 0.5, speed: 1.2, air: true, defenseFirst: true, splash: 1.2 },
    dragon: { room: 20, hp: 5200, dmg: 500, every: 1.25, range: 3, speed: 1.6, air: true, splash: 0.3 }
  };
  const ARMIES = {
    dragons: { label: 'Dragons', groups: [['dragon', 16]] },
    dragon_balloon: { label: 'Dragons and balloons', groups: [['dragon', 10], ['balloon', 24]] },
    balloons: { label: 'Balloons', groups: [['balloon', 64]] },
    giant_wizard: { label: 'Giants and wizards', groups: [['giant', 24], ['wizard', 50]] },
    swarm: { label: 'Giants, barbarians, archers', groups: [['giant', 20], ['barbarian', 100], ['archer', 120]] }
  };
  const L = 'hall 20 20,artillery 20 15,vault 20 25,beam_tower 17 17,beam_tower 25 17,beam_tower 17 25,beam_tower 25 25,crossbow 14 20,crossbow 27 20,vault 17 21,vault 24 21,vault 24 14,air_defense 14 14,air_defense 28 14,air_defense 14 28,air_defense 28 28,wizard_tower 20 11,wizard_tower 11 20,wizard_tower 31 20,wizard_tower 20 30,mortar 16 10,mortar 25 10,mortar 10 25,mortar 32 25,cannon 10 14,cannon 31 10,cannon 10 31,cannon 31 31,archer_tower 24 31,archer_tower 16 31,archer_tower 10 10,archer_tower 33 15,camp 5 5,camp 35 5,camp 5 35,camp 35 35,workshop 6 20,workshop 36 20,workshop 20 6,workshop 20 36,hut 14 6,hut 28 37';
  const BASE = L.split(',').map(s => { const [kind, x, y] = s.split(' '); return { kind, x: +x, y: +y }; });

  class Battle {
    constructor(base, record) {
      this.record = record; this.t = 0; this.frames = []; this.troops = []; this.queue = []; this.room = 0;
      this.b = base.map(o => { const s = B[o.kind]; return { ...o, s, hp: s.hp, cx: o.x + s.size / 2, cy: o.y + s.size / 2, cool: 0, target: null, lock: 0 }; });
      this.blocked = new Set();
      for (const o of this.b) for (let x = o.x - 1; x <= o.x + o.s.size; x++) for (let y = o.y - 1; y <= o.y + o.s.size; y++) this.blocked.add(x * 100 + y);
    }
    canDeploy(x, y) { return x >= 0 && y >= 0 && x < MAP && y < MAP && !this.blocked.has(Math.floor(x) * 100 + Math.floor(y)); }
    edge(o, x, y) { const h = o.s.size / 2; return Math.hypot(Math.max(Math.abs(x - o.cx) - h, 0), Math.max(Math.abs(y - o.cy) - h, 0)); }
    pick(u) {
      let pool = this.b.filter(o => o.hp > 0);
      if (u.s.defenseFirst) { const d = pool.filter(o => o.s.dmg); if (d.length) pool = d; }
      let best = null, bd = 1e9;
      for (const o of pool) { const d = this.edge(o, u.x, u.y); if (d < bd) { bd = d; best = o; } }
      return best;
    }
    canHit(o, u) { return o.s.hits === 'both' || (o.s.hits === 'air') === !!u.s.air; }
    inRange(o, u) { const d = Math.hypot(u.x - o.cx, u.y - o.cy); return d >= (o.s.min || 0) && d <= o.s.range + o.s.size / 2; }
    step() {
      while (this.queue.length && this.queue[0].t <= this.t) {
        const q = this.queue.shift(), s = T[q.kind];
        this.troops.push({ kind: q.kind, x: q.x, y: q.y, s, hp: s.hp, cool: 0, target: null }); this.room += s.room;
      }
      for (const u of this.troops) {
        if (u.hp <= 0) continue;
        if (!u.target || u.target.hp <= 0) { u.target = this.pick(u); if (!u.target) continue; }
        const o = u.target, d = this.edge(o, u.x, u.y);
        if (d > u.s.range) {
          const dx = o.cx - u.x, dy = o.cy - u.y, n = Math.hypot(dx, dy) || 1, m = Math.min(u.s.speed * DT, d - u.s.range + 0.01);
          u.x += dx / n * m; u.y += dy / n * m;
        } else if ((u.cool -= DT) <= 0) {
          u.cool = u.s.every;
          if (u.s.splash) { for (const p of this.b) if (p.hp > 0 && this.edge(p, o.cx, o.cy) <= u.s.splash) p.hp -= u.s.dmg; }
          else o.hp -= u.s.dmg;
        }
      }
      const shots = [];
      for (let i = 0; i < this.b.length; i++) {
        const o = this.b[i];
        if (o.hp <= 0 || !o.s.dmg || (o.s.wakes && this.room < o.s.wakes)) continue;
        if (!o.target || o.target.hp <= 0 || !this.inRange(o, o.target)) {
          let best = null, bd = 1e9;
          for (const u of this.troops) if (u.hp > 0 && this.canHit(o, u) && this.inRange(o, u)) { const d = Math.hypot(u.x - o.cx, u.y - o.cy); if (d < bd) { bd = d; best = u; } }
          if (best !== o.target) o.lock = 0;
          o.target = best;
        }
        const u = o.target; if (!u) continue;
        o.cool -= DT; if (o.s.ramp) o.lock += DT;
        if (o.cool <= 0) {
          o.cool = o.s.every;
          const dmg = o.s.dmg * (o.s.ramp ? 1 + Math.min(o.lock, 6) * 1.5 : 1);
          if (o.s.splash) { const { x, y } = u; for (const v of this.troops) if (v.hp > 0 && this.canHit(o, v) && Math.hypot(v.x - x, v.y - y) <= o.s.splash) v.hp -= dmg; }
          else u.hp -= dmg;
          if (this.record) shots.push([i, u.x, u.y, u.s.air ? 1 : 0]);
        }
      }
      if (this.record) this.frames.push({ t: this.t, p: this.percent(), b: this.b.map(o => Math.max(o.hp, 0) / o.s.hp), u: this.troops.map((u, i) => [u.kind, u.x, u.y, i, u.hp]).filter(q => q[4] > 0), s: shots });
      this.t += DT;
    }
    percent() { return 100 * this.b.filter(o => o.hp <= 0).length / this.b.length; }
    stars() { const p = this.percent(); return (p >= 50) + this.b.some(o => o.kind === 'hall' && o.hp <= 0) + (p >= 100); }
    done() { return this.t >= LIMIT || this.b.every(o => o.hp <= 0) || (!this.queue.length && this.troops.length > 0 && this.troops.every(u => u.hp <= 0)); }
    run() { while (!this.done()) this.step(); return { percent: this.percent(), stars: this.stars(), time: this.t, frames: this.frames }; }
  }
  function simulate(base, plan, record) {
    const bt = new Battle(base, record);
    const cx = bt.b.reduce((a, o) => a + o.cx, 0) / bt.b.length, cy = bt.b.reduce((a, o) => a + o.cy, 0) / bt.b.length;
    const r = Math.max(...bt.b.map(o => Math.hypot(o.cx - cx, o.cy - cy) + o.s.size));
    ARMIES[plan.army].groups.forEach(([kind, n], g) => {
      for (let i = 0; i < n; i++) {
        const a = (plan.angle - plan.spread / 2 + (n === 1 ? 0.5 : i / (n - 1)) * plan.spread) * Math.PI / 180;
        let x, y;
        for (let q = r * 0.6; q < MAP; q += 0.5) {
          x = Math.min(Math.max(cx + Math.cos(a) * q, 0.5), MAP - 0.5); y = Math.min(Math.max(cy + Math.sin(a) * q, 0.5), MAP - 0.5);
          if (bt.canDeploy(x, y)) break;
        }
        bt.queue.push({ t: g * plan.delay + i * 0.1, kind, x, y });
      }
    });
    bt.queue.sort((a, b) => a.t - b.t);
    return bt.run();
  }
  const score = r => r.stars * 100 + r.percent;
  // Generator: yields after every simulated battle so the page stays responsive.
  function* search(base, { seed = 1, army = null, random = 60, refine = 60, top = 4 } = {}) {
    const g = Lab.rng(seed), names = army ? [army] : Object.keys(ARMIES);
    let c = [];
    for (let i = 0; i < random; i++) {
      const plan = { army: names[i % names.length], angle: g.range(0, 360), spread: g.range(10, 160), delay: g.range(0, 12) };
      c.push({ plan, s: score(simulate(base, plan)) });
      yield { done: i + 1, total: random + refine, best: c.reduce((a, b) => b.s > a.s ? b : a) };
    }
    c.sort((a, b) => b.s - a.s); c = c.slice(0, top);
    for (let i = 0; i < refine; i++) {
      const k = g.int(c.length), p = c[k].plan;
      const plan = { army: p.army, angle: (p.angle + g.gauss(0, 20) + 360) % 360, spread: Math.min(Math.max(p.spread + g.gauss(0, 15), 5), 220), delay: Math.min(Math.max(p.delay + g.gauss(0, 2), 0), 20) };
      const s = score(simulate(base, plan));
      if (s > c[k].s) c[k] = { plan, s };
      yield { done: random + i + 1, total: random + refine, best: c.reduce((a, b) => b.s > a.s ? b : a) };
    }
  }
  const api = { MAP, B, T, ARMIES, BASE, simulate, search, score };
  Lab.raid = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
