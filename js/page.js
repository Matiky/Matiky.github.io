// Connects each project module to its controls and canvas.
const $ = id => document.getElementById(id), Lab = window.Lab;
const INK = '#141922', SUN = '#ffbe3d', HOT = '#ff5a36', LILAC = '#93afe1', PALE = '#f2f5fa';
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const pct = v => Math.round(v * 100) + '%';

// Sizes a canvas for the screen and redraws it when its box changes.
// With `live`, it also redraws every frame while on screen (never for people who prefer less motion).
const live = [];
function stage(id, draw, move) {
  const c = $(id), g = c.getContext('2d'), me = { w: 0, h: 0, seen: false }; let d = 1;
  me.paint = (t = 0, dt = 0) => { if (!me.w) return; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, me.w, me.h); draw(g, me.w, me.h, t, dt); };
  if (c.hasAttribute('height')) c.style.height = c.getAttribute('height') + 'px';
  new ResizeObserver(() => { me.w = c.clientWidth; me.h = c.clientHeight; d = Math.min(devicePixelRatio || 1, 2); c.width = me.w * d; c.height = me.h * d; me.paint(); }).observe(c);
  if (move && !calm) { live.push(me); new IntersectionObserver(e => { me.seen = e.at(-1).isIntersecting; }).observe(c); }
  return () => me.paint();
}
let before = 0;
requestAnimationFrame(function tick(t) { const dt = Math.min(t - before, 60); before = t; if (!document.documentElement.classList.contains('still')) for (const m of live) if (m.seen) m.paint(t, dt); requestAnimationFrame(tick); });
const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); for (const q of p) g.lineTo(q[0], q[1]); g.closePath(); g.fill(); };
// Draws a block in isometric view. P maps (x, y, height) to the screen.
function block(g, P, x, y, s, z0, z1, top, left, right) {
  const e = x + s, f = y + s;
  poly(g, left, P(x, f, z0), P(e, f, z0), P(e, f, z1), P(x, f, z1)); poly(g, right, P(e, f, z0), P(e, y, z0), P(e, y, z1), P(e, f, z1)); poly(g, top, P(x, y, z1), P(e, y, z1), P(e, f, z1), P(x, f, z1));
}
const mix = (a, b, t) => { const n = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = n(a), B = n(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t))})`; };
const along = (path, t) => { const i = Math.min(Math.floor(t), path.length - 1), a = path[i], b = path[Math.min(i + 1, path.length - 1)], k = t - i; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
function picker(box, options, value, change) {
  box.innerHTML = options.map(([k, l]) => `<button data-k="${k}" aria-pressed="${k === value}">${l}</button>`).join('');
  box.onclick = e => { const k = e.target.dataset?.k; if (!k) return; for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.k === k); change(k); };
}
function section(name, start) { try { start(); } catch (e) { console.error(name, e); } }

// Shows the page that holds the section named in the address, then scrolls to it.
section('pages', () => {
  const views = [$('home'), $('projects')]; let first = true;
  const go = () => {
    const el = $(location.hash.slice(1)) || $('home'), view = views.find(v => v.contains(el));
    if (view) { for (const v of views) v.hidden = v !== view; for (const a of document.querySelectorAll('nav [data-v]')) a.dataset.v === view.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); }
    if (views.includes(el)) { if (!first) scrollTo(0, 0); } else el.scrollIntoView();
    first = false;
  };
  addEventListener('hashchange', go); go();
});

// Floating shapes follow the pointer and the scroll, and cards tilt under the pointer.
section('motion', () => {
  const root = document.documentElement;
  $('motion').onclick = e => { const on = root.classList.toggle('still'); e.target.setAttribute('aria-pressed', on); e.target.textContent = on ? 'Motion paused' : 'Pause all motion'; };
  if (calm) return;
  const parts = [...document.querySelectorAll('.par')]; let mx = 0, my = 0, due = false;
  const move = () => { due = false; if (root.classList.contains('still') || $('home').hidden) return; for (const p of parts) { const d = +p.dataset.d; p.style.transform = `translate(${mx * d}px,${my * d - scrollY * d / 260}px)`; } };
  const ask = () => { if (!due) { due = true; requestAnimationFrame(move); } };
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; ask(); }); addEventListener('scroll', ask, { passive: true });
  if (matchMedia('(hover:hover)').matches) for (const c of document.querySelectorAll('.tilt')) {
    c.onpointermove = e => { if (root.classList.contains('still')) return; const b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5; c.style.transform = `perspective(700px) rotateY(${x * 14}deg) rotateX(${-y * 14}deg) scale(1.03)`; };
    c.onpointerleave = () => { c.style.transform = ''; };
  }
});

// Copies the email address, with an older method for browsers that block the clipboard.
section('email', () => {
  const b = $('email'), note = $('email-note'), mail = b.dataset.email; let timer;
  const old = () => {
    const a = document.createElement('textarea'); a.value = mail; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0'; document.body.append(a); a.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {} a.remove(); b.focus({ preventScroll: true }); return ok;
  };
  b.onclick = async () => {
    let ok = true; try { await navigator.clipboard.writeText(mail); } catch { ok = old(); }
    note.textContent = ok ? 'Copied' : "Couldn't copy, select it instead"; note.classList.add('show');
    clearTimeout(timer); timer = setTimeout(() => note.classList.remove('show'), ok ? 1800 : 6000);
  };
});

section('raid', () => {
  const R = Lab.raid;
  let plan = { army: 'giant_wizard', angle: 34.33, spread: 131.09, delay: 4.85 }, run, f = 0, playing = !calm, busy = false, seed = 20, parts = [], hold = 0, shown = -1;
  for (const [k, a] of Object.entries(R.ARMIES)) $('raid-army').add(new Option(a.label, k));
  const COL = { hall: ['#f0472e', '#a8231a', '#ff8a66'], camp: ['#8c5a4a', '#5f3638', '#b98063'], hut: ['#a5704d', '#6f4136', '#d09a69'], workshop: ['#7797d2', '#3e5c96', '#afc8f4'], vault: ['#ffd561', '#d08a1c', '#fff2b0'] }, DEF = ['#395589', '#192b4d', '#7f9acc'];
  const HIGH = { hall: 3.6, artillery: 2.2, archer_tower: 4.4, wizard_tower: 3.8, beam_tower: 5, camp: 0.35, hut: 1.2, workshop: 1.8, vault: 2, cannon: 1.1, mortar: 1, air_defense: 1.8, crossbow: 1.4 };
  // A building falling sends out one soft ring and a little dust.
  const boom = (x, y, z, n, big) => {
    parts.push({ k: 'ring', x, y, z: 0, age: 0, life: 600, r: 3 * big });
    for (let i = 0; i < Math.min(n, 5); i++) { const a = Math.random() * 7; parts.push({ k: 'dust', x, y, z: .3, vx: Math.cos(a) * 1.4, vy: Math.sin(a) * 1.4, vz: 1.6, age: 0, life: 700, r: .5 * big }); }
  };
  const draw = (g, w, h, t, dt) => {
    if (!run) return;
    const last = run.frames.length - 1;
    if (dt && playing) { if (f >= last) { hold += dt; if (hold > 2600) { hold = 0; f = 0; shown = -1; parts = []; } } else f = Math.min(last, f + dt * 0.012); }
    const n = Math.min(Math.floor(f), last), k = f - n, fr = run.frames[n], nx = run.frames[Math.min(n + 1, last)];
    if (n !== shown) {
      if (dt && n > shown && shown >= 0) {
        const was = run.frames[shown];
        fr.b.forEach((hp, i) => { if (hp <= 0 && was.b[i] > 0) { const b = R.BASE[i], s = R.B[b.kind].size, big = b.kind === 'hall' ? 2.4 : s / 3; boom(b.x + s / 2, b.y + s / 2, 1.5, 22 * big, big); } });
      }
      shown = n; say();
    }
    const u = Math.min(w / 88, h / 50);
    const ox = w / 2, oy = (h - 44 * u) / 2 + 1.2 * u, P = (x, y, z = 0) => [ox + (x - y) * u, oy + (x + y) * u / 2 - z * u], S = R.MAP;
    poly(g, '#262b35', P(0, S), P(S, S), P(S, S, -3.4), P(0, S, -3.4)); poly(g, '#1a1e26', P(S, S), P(S, 0), P(S, 0, -3.4), P(S, S, -3.4));
    const sand = g.createLinearGradient(0, oy, 0, oy + S * u); sand.addColorStop(0, '#4a5262'); sand.addColorStop(1, '#38404e'); g.fillStyle = sand; g.beginPath(); for (const q of [P(0, 0), P(S, 0), P(S, S), P(0, S)]) g.lineTo(...q); g.fill();
    for (let x = 0; x < S; x += 4) for (let y = x % 8 ? 0 : 4; y < S; y += 8) poly(g, '#ffffff0b', P(x, y), P(x + 4, y), P(x + 4, y + 4), P(x, y + 4));
    const next = new Map(nx.u.map(q => [q[3], q]));
    const things = R.BASE.map((b, i) => ({ d: b.x + b.y + R.B[b.kind].size, b, i })).concat(fr.u.map(q => { const m = next.get(q[3]) || q, x = q[1] + (m[1] - q[1]) * k, y = q[2] + (m[2] - q[2]) * k; return { d: x + y, q, x, y }; })).sort((a, b) => a.d - b.d);
    for (const o of things) {
      if (o.b) {
        const { b, i } = o, s = R.B[b.kind].size, hp = fr.b[i], m = 0.25, z = HIGH[b.kind], e = /tower/.test(b.kind) ? 0.6 : 0, a = m + e, q = s - 2 * a, X = b.x + a, Y = b.y + a, cx = b.x + s / 2, cy = b.y + s / 2;
        if (hp <= 0) {
          poly(g, '#262b35', P(b.x + m, b.y + m), P(b.x + s - m, b.y + m), P(b.x + s - m, b.y + s - m), P(b.x + m, b.y + s - m));
          continue;
        }
        poly(g, '#0e111866', P(b.x + s, b.y), P(b.x + s + z * .8, b.y - z * .2), P(b.x + s + z * .8, b.y + s - z * .2), P(b.x + s, b.y + s), P(b.x, b.y + s), P(b.x, b.y));
        const [l, r, top] = COL[b.kind] || DEF; if (e) block(g, P, b.x + m, b.y + m, s - 2 * m, 0, .5, '#97b1df', l, r);
        block(g, P, X, Y, q, e ? .5 : 0, z, top, l, r);
        if (b.kind === 'hall' || b.kind === 'hut') { const big = s > 3, A = P(cx, cy, z + (big ? 3 : 1.5)); poly(g, '#ffbe3d', P(X - .2, Y + q + .2, z), P(X + q + .2, Y + q + .2, z), A); poly(g, '#c9681a', P(X + q + .2, Y + q + .2, z), P(X + q + .2, Y - .2, z), A); if (big) { g.fillStyle = INK; const d = P(cx, Y + q, 0); poly(g, INK, P(cx - .6, Y + q), P(cx + .6, Y + q), P(cx + .6, Y + q, 1.7), P(cx - .6, Y + q, 1.7)); const [fx, fy] = A; g.fillRect(fx - 1, fy - u * 2, 2, u * 2); poly(g, PALE, [fx, fy - u * 2], [fx + u * 1.8, fy - u * 1.5], [fx, fy - u]); } }
        else if (R.B[b.kind].dmg) {
          const [px, py] = P(cx, cy, z + .5), glow = { beam_tower: HOT, wizard_tower: '#a4c3fa', air_defense: '#fff', archer_tower: SUN }[b.kind];
          if (glow) { g.fillStyle = glow + '44'; g.beginPath(); g.arc(px, py, u * (1.3 + (calm ? 0 : .25 * Math.sin(t / 200 + i))), 0, 7); g.fill(); g.fillStyle = glow; g.beginPath(); g.arc(px, py, u * .7, 0, 7); g.fill(); }
          else { const big = b.kind === 'artillery' ? 1.6 : 1, sh = fr.s.find(v => v[0] === i) || run.frames.slice(Math.max(0, n - 25), n).findLast(v => v.s.some(z => z[0] === i))?.s.find(z => z[0] === i), aim = sh ? P(sh[1], sh[2], .7) : [px - 2, py + 1], an = Math.atan2(aim[1] - py, aim[0] - px); g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = u * .85 * big; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(an) * u * 1.6 * big, py + Math.sin(an) * u * 1.2 * big); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(px, py, u * .8 * big, 0, 7); g.fill(); }
        } else if (b.kind === 'vault') { const [px, py] = P(cx, cy, z); g.fillStyle = '#e8861c'; g.beginPath(); g.ellipse(px, py, u * 1.15, u * .58, 0, 0, 7); g.fill(); g.fillStyle = '#fff2b0'; g.beginPath(); g.ellipse(px, py - u * .2, u * .8, u * .4, 0, 0, 7); g.fill(); }
        if (hp < 1) { const [px, py] = P(cx, cy, z + 3); g.fillStyle = INK; g.fillRect(px - u * 1.6, py, u * 3.2, u * .6); g.fillStyle = hp > .4 ? PALE : HOT; g.fillRect(px - u * 1.5, py + u * .1, u * 3 * hp, u * .4); }
      } else {
        const { q: [kind,,, id], x, y } = o, air = R.T[kind].air, hop = calm ? 0 : Math.abs(Math.sin(t / 110 + id)) * .35, [gx, gy] = P(x, y), [px, py] = P(x, y, air ? 4.5 + hop : hop), r = u * ({ giant: .85, dragon: 1.3, balloon: 1.1 }[kind] || .52), col = { giant: '#ffe0b8', wizard: '#3f8cff', archer: '#ff5fae', barbarian: '#fff3a0', dragon: '#d8304f', balloon: '#d8304f' }[kind];
        g.fillStyle = '#0e111866'; g.beginPath(); g.ellipse(gx, gy, r, r / 2, 0, 0, 7); g.fill();
        if (kind === 'dragon') { const fl = calm ? 0 : Math.sin(t / 120 + id) * r; poly(g, '#8c1838', [px, py + r * .4], [px - r * 2.4, py - r + fl], [px - r * .5, py - r * .5], [px, py - r * .2], [px + r * .5, py - r * .5], [px + r * 2.4, py - r + fl]); }
        if (kind === 'balloon') { g.fillStyle = INK; g.fillRect(px - r * .35, py + r, r * .7, r * .6); }
        if (air) { g.fillStyle = col; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.fillStyle = '#ffffff55'; g.beginPath(); g.arc(px - r * .3, py - r * .35, r * .35, 0, 7); g.fill(); }
        else { g.fillStyle = kind === 'giant' ? '#7a3b2a' : col; g.beginPath(); g.roundRect(px - r * .75, py - r * 2, r * 1.5, r * 2, r * .6); g.fill(); g.fillStyle = '#ffe0b8'; g.beginPath(); g.arc(px, py - r * 2.2, r * .75, 0, 7); g.fill(); if (kind === 'wizard') { poly(g, '#1f4fc0', [px - r, py - r * 2.5], [px + r, py - r * 2.5], [px + r * .2, py - r * 4.2]); } }
      }
    }
    g.lineCap = 'round'; const flick = !dt || k < .75;
    if (flick) for (const [i, x, y, air] of fr.s) { const b = R.BASE[i], s = R.B[b.kind].size / 2, c = b.kind === 'beam_tower' ? '#ff7a59' : '#e1e9f6', A = P(b.x + s, b.y + s, HIGH[b.kind] + .5), Z = P(x, y, air ? 4.5 : 1); for (const [lw, al] of [[.26, 'cc']]) { g.strokeStyle = c + al; g.lineWidth = u * lw; g.beginPath(); g.moveTo(...A); g.lineTo(...Z); g.stroke(); } }
    parts = parts.filter(p => (p.age += dt) < p.life);
    for (const p of parts) {
      const a = p.age / p.life, sec = dt / 1000;
      if (p.vx !== undefined) { p.x += p.vx * sec; p.y += p.vy * sec; p.z += p.vz * sec; p.vz -= 1 * sec; if (p.z < 0) { p.z = 0; p.vx = p.vy = 0; } }
      const [px, py] = P(p.x, p.y, p.z); g.globalAlpha = 1 - a;
      if (p.k === 'ring') { g.strokeStyle = '#ffffff'; g.lineWidth = u * .25 * (1 - a); g.beginPath(); g.ellipse(px, py, p.r * u * a, p.r * u * a / 2, 0, 0, 7); g.stroke(); }
      else { g.globalAlpha = (1 - a) * .3; g.fillStyle = '#aab4c8'; g.beginPath(); g.arc(px, py, u * p.r * (1 + a), 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  };
  const say = () => { if (busy) return; const fr = run.frames[Math.min(Math.floor(f), run.frames.length - 1)]; $('raid-out').textContent = `${R.ARMIES[plan.army].label} take ${Math.round(run.percent)}% and ${run.stars} of 3 stars in ${Math.round(run.time)} seconds. Now ${Math.round(fr.t)} s in, ${Math.round(fr.p)}% destroyed.`; };
  const load = () => { run = R.simulate(R.BASE, plan, true); f = calm ? run.frames.length * .3 : 34; shown = -1; parts = []; say(); };
  load(); const paint = stage('field', draw, true);
  const label = () => { $('raid-play').textContent = playing ? 'Pause' : 'Play'; }; if (calm) $('raid-play').hidden = true;
  $('raid-play').onclick = () => { playing = !playing; label(); };
  $('raid-plan').onclick = () => {
    busy = true; $('raid-plan').disabled = true; const it = R.search(R.BASE, { seed: seed++, army: $('raid-army').value || null }); let found;
    (function chunk() {
      const end = performance.now() + 14; let s;
      while (performance.now() < end) { const n = it.next(); if (n.done) { busy = false; plan = found; $('raid-plan').disabled = false; load(); if (!calm) { f = 0; playing = true; } label(); say(); paint(); return; } s = n.value; found = s.best.plan; }
      if (s) { const r = s.best.s, stars = Math.min(3, Math.floor((r - .01) / 100)); $('raid-out').textContent = `Simulated ${s.done} of ${s.total} battles. Best so far: ${stars} of 3 stars with ${R.ARMIES[found.army].label.toLowerCase()}.`; }
      setTimeout(chunk, 0);
    })();
  };
  label();
});

section('nn', () => {
  const { moons, Net } = Lab.robust, train = moons(200, 0.12, 1), test = moons(300, 0.12, 2), nets = [new Net([2, 16, 16, 1], 1), new Net([2, 16, 16, 1], 1)];
  let maps = [], step = 0, push = []; const eps = () => +$('nn-eps').value, shown = test.slice(0, 170);
  const paint = stage('nn', (g, w, h, t) => {
    const tall = w < 560, gap = 12, W = tall ? w : (w - gap) / 2, H = tall ? (h - gap) / 2 : h, k = Math.max(W / 3.9, H / 5.9), wave = calm || !t ? 1 : Math.min(1, Math.max(0, 1.3 * Math.sin(t / 900) + .5));
    nets.forEach((net, n) => {
      const X = tall ? 0 : n * (W + gap), Y = tall ? n * (H + gap) : 0; g.save(); g.beginPath(); g.roundRect(X, Y, W, H, 16); g.clip(); g.fillStyle = INK; g.fillRect(X, Y, W, H); g.translate(X + W / 2, Y + H / 2);
      if (maps[n]) { g.imageSmoothingEnabled = true; g.drawImage(maps[n], -3 * k, -3 * k, 6 * k, 6 * k); }
      shown.forEach((p, i) => {
        const q = push[n]?.[i] || p.x, x = p.x[0] + (q[0] - p.x[0]) * wave, y = p.x[1] + (q[1] - p.x[1]) * wave, bad = push[n] && wave > .6 && (net.predict([x, y]) > .5) !== !!p.y;
        g.strokeStyle = '#0c152788'; g.lineWidth = 2; g.beginPath(); g.moveTo(p.x[0] * k, -p.x[1] * k); g.lineTo(x * k, -y * k); g.stroke();
        g.beginPath(); g.arc(x * k, -y * k, k * (bad ? .075 : .05), 0, 7); g.fillStyle = bad ? '#fff' : p.y ? '#fff3dc' : '#4a1244'; g.fill(); if (bad) { g.strokeStyle = '#e02410'; g.lineWidth = k * .035; g.stroke(); }
      });
      g.restore(); g.fillStyle = INK; g.font = '600 16px Geist,system-ui,sans-serif'; const s = ['Standard', 'Hardened'][n]; g.beginPath(); g.roundRect(X + 12, Y + 12, g.measureText(s).width + 28, 38, 19); g.fill(); g.fillStyle = PALE; g.fillText(s, X + 26, Y + 38);
    });
  }, true);
  const BANDS = ['#ff9a2e', '#ffbe3d', '#ffdc7a', '#9ab7ec', '#5580d0', '#335eb1'].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  const map = () => { maps = nets.map(n => { const c = document.createElement('canvas'); c.width = 240; c.height = 240; const q = c.getContext('2d'), im = q.createImageData(240, 240); for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++) { const v = n.predict([-3 + x / 40, 3 - y / 40]), b = BANDS[v < .02 ? 0 : v < .25 ? 1 : v < .5 ? 2 : v < .75 ? 3 : v < .98 ? 4 : 5], o = (y * 240 + x) * 4; im.data.set([...b, 255], o); } q.putImageData(im, 0, 0); return c; }); };
  const aim = () => { push = step < 500 ? [] : nets.map(n => shown.map(p => n.fgsm(p.x, p.y, eps()))); };
  const say = () => { const e = eps(); $('nn-epsv').textContent = e.toFixed(2); $('nn-out').textContent = step < 500 ? `Training both networks, ${Math.round(step / 5)}% done.` : `Correct under attack: standard ${pct(nets[0].accuracy(test, e))}, hardened ${pct(nets[1].accuracy(test, e))}. Dots ringed in red are fooled.`; };
  (function go() { const end = performance.now() + 14; while (step < 500 && performance.now() < end) { nets[0].step(train, .02, 0); nets[1].step(train, .02, .2); step++; } if (step >= 500) { map(); aim(); } say(); paint(); if (step < 500) setTimeout(go, 12); })();
  $('nn-eps').oninput = () => { say(); aim(); paint(); };
});

section('robot', () => {
  const { World, Agent, MAP, MOVES } = Lab.robot; let ag, job = 0;
  let path = [], drive = 0;
  const paint = stage('rb', (g, w, h, t, dt) => {
    if (!ag) return;
    const W = ag.world, u = Math.min(w / (W.w + W.h), h / ((W.w + W.h) / 2 + 2.6)), ox = w / 2 - (W.w - W.h) * u / 2, oy = 2.1 * u, P = (x, y, z = 0) => [ox + (x - y) * u, oy + (x + y) * u / 2 - z * u];
    const best = ag.Q.map(r => r.map(q => Math.max(...q))), all = best.flat(), lo = Math.min(...all), hi = Math.max(...all, lo + 1), tall = (x, y) => W.g[y][x] === 'o' ? -.5 : W.g[y][x] === '#' ? 1.7 : W.g[y][x] === 'G' ? 1.3 : .1 + 1.2 * (best[y][x] - lo) / (hi - lo);
    if (dt) { drive += dt * .0035; if (drive > path.length + 1) drive = 0; } const at = along(path, calm ? 5 : Math.min(drive, path.length - 1)), on = new Set(path.map(p => p.join()));
    for (let d = 0; d < W.w + W.h; d++) for (let y = 0; y < W.h; y++) {
      const x = d - y, c = W.g[y][x]; if (!c) continue; const z = tall(x, y), v = Math.max(0, Math.min(1, (z - .1) / 1.2));
      if (c === 'o') { const p = calm ? .5 : .5 + .5 * Math.sin(t / 380 + x * 1.3 + y); block(g, P, x, y, 1, -1.1, -.45 + p * .1, mix('#ff4a1c', '#ffc23d', p), '#ff7a2a', '#d93a12'); if (p > .8) { const [a, b] = P(x + .5, y + .5, -.2 + p * .5); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(a, b, u * .09, 0, 7); g.fill(); } }
      else { const wall = c === '#', top = wall ? '#6b4a63' : c === 'G' ? SUN : on.has(x + ',' + y) ? mix('#ff7d5c', '#ffd9a0', v) : mix('#2b4678', '#94b4ee', v); block(g, P, x + .03, y + .03, .94, -1.1, z, top, wall ? '#4a2f48' : mix('#182b50', '#4a6dad', v), wall ? '#202939' : mix('#0f1d37', '#2d4a81', v)); }
      if (c === '.' || c === 'S') { const [dx, dy] = MOVES[ag.best(x, y)], m = x + .5, n = y + .5, q = .2; poly(g, '#0c152788', P(m + dx * q, n + dy * q, z), P(m - dx * q - dy * q, n - dy * q - dx * q, z), P(m - dx * q + dy * q, n - dy * q + dx * q, z)); }
      if (c === 'G') { const [a, b] = P(x + .5, y + .5, z), s = calm ? 0 : Math.sin(t / 250) * u * .06; g.strokeStyle = PALE; g.lineWidth = u * .07; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - u * 1.2); g.stroke(); poly(g, HOT, [a, b - u * 1.2], [a + u * .7, b - u * .95 + s], [a, b - u * .65]); }
      if (Math.round(at[0]) === x && Math.round(at[1]) === y) {
        const [a, b] = P(at[0] + .5, at[1] + .5, z + (calm ? 0 : Math.abs(Math.sin(drive * Math.PI)) * .22)), r = u * .34; g.fillStyle = '#0c152777'; g.beginPath(); g.ellipse(...P(at[0] + .5, at[1] + .5, z), r, r / 2, 0, 0, 7); g.fill();
        g.fillStyle = HOT; g.fillRect(a - 1.5, b - r * 3, 3, r); g.beginPath(); g.arc(a, b - r * 3, r * .24, 0, 7); g.fill(); g.fillStyle = PALE; g.beginPath(); g.roundRect(a - r, b - r * 2.1, r * 2, r * 1.9, r * .5); g.fill(); g.fillStyle = INK; g.beginPath(); g.roundRect(a - r * .75, b - r * 1.75, r * 1.5, r * .85, r * .35); g.fill(); g.fillStyle = SUN; for (const e of [-1, 1]) { g.beginPath(); g.arc(a + e * r * .35, b - r * 1.33, r * .2, 0, 7); g.fill(); }
      }
    }
  }, true);
  const start = () => {
    const id = ++job, slip = +$('rb-slip').value; $('rb-slipv').textContent = pct(slip); ag = new Agent(new World(MAP, slip)); path = [ag.world.start]; drive = 0;
    (function go() { if (id !== job) return; ag.train(150); path = ag.path(); paint(); const done = ag.episodes >= 6000; if (!done) { $('rb-out').textContent = `Practice run ${ag.episodes} of 6000.`; return setTimeout(go, 16); } const e = ag.evaluate(), n = ag.path().length - 1; $('rb-out').textContent = `Learned a ${n}-step route. Reached the flag in ${pct(e.won)} of 500 test runs.`; })();
  };
  $('rb-slip').oninput = start; $('rb-go').onclick = start; start();
});

section('route', () => {
  const { find, terrain } = Lab.route, W = 24, H = 14, S = [1, 7], G = [22, 7], NAMES = { astar: 'A*', dijkstra: 'Dijkstra', bfs: 'Breadth-first' };
  let seed = 11, map, res, how = 'astar', drawing = false;
  let wave = 0, view;
  const paint = stage('rt', (g, w, h, t, dt) => {
    if (!res) return;
    const u = Math.min(w / (W + H), h / ((W + H) / 2 + 2.4)), ox = w / 2 - (W - H) * u / 2, oy = 1.5 * u, P = (x, y, z = 0) => [ox + (x - y) * u, oy + (x + y) * u / 2 - z * u]; view = { u, ox, oy };
    const { order, path } = res[how], N = order.length; if (dt) { wave += dt * .13; if (wave > N + path.length * 9 + 260) wave = 0; } const reach = calm ? N : wave, rank = new Map(order.map((p, i) => [p.join(), i])), car = calm ? path.length - 1 : (wave - N) / 7;
    poly(g, '#262b35', P(0, H), P(W, H), P(W, H, -.9), P(0, H, -.9)); poly(g, '#1a1e26', P(W, H), P(W, 0), P(W, 0, -.9), P(W, H, -.9)); poly(g, '#2e3440', P(0, 0), P(W, 0), P(W, H), P(0, H));
    const at = along(path.length ? path : [S], Math.max(0, Math.min(car, path.length - 1))), step = new Map(path.map((p, i) => [p.join(), i]));
    for (let d = 0; d < W + H; d++) for (let y = 0; y < H; y++) {
      const x = d - y, c = map[y][x]; if (c === undefined) continue; const key = x + ',' + y, i = rank.get(key), hit = i < reach, age = hit ? Math.min(1, (reach - i) / 14) : 0;
      if (!c) block(g, P, x + .04, y + .04, .92, 0, 1.25, '#4b71ba', '#26447c', '#14284f');
      else if (c > 1) block(g, P, x + .02, y + .02, .96, -.02, .06, hit ? mix('#ffd98a', '#7d5a3a', age) : '#5c4a3c', '#4a3b30', '#3d3028');
      else poly(g, hit ? mix('#ffd98a', '#a87b4a', age) : '#444c5b', P(x + .04, y + .04), P(x + .96, y + .04), P(x + .96, y + .96), P(x + .04, y + .96));
      const j = step.get(key); if (j !== undefined && (calm || (reach > N && j <= car + 1))) poly(g, '#ffffff', P(x + .26, y + .26, .1), P(x + .74, y + .26, .1), P(x + .74, y + .74, .1), P(x + .26, y + .74, .1));
      if (x === G[0] && y === G[1]) { const [a, b] = P(x + .5, y + .5); g.strokeStyle = PALE; g.lineWidth = u * .12; g.beginPath(); g.moveTo(a, b); g.lineTo(a, b - u * 1.9); g.stroke(); poly(g, '#e02410', [a, b - u * 1.9], [a + u * 1.1, b - u * 1.5], [a, b - u * 1.1]); }
      if (Math.round(at[0]) === x && Math.round(at[1]) === y) block(g, P, at[0] + .15, at[1] + .15, .7, .1, .75, '#ff8a6b', '#e8492b', '#b5301a');
    }
  }, true);
  const solve = () => { map[S[1]][S[0]] = map[G[1]][G[0]] = 1; res = Object.fromEntries(Object.keys(NAMES).map(m => [m, find(map, S, G, m)])); const r = res[how]; if (!drawing) wave = 0; else wave = res[how].order.length; $('rt-out').textContent = r.path.length ? `${NAMES[how]}: route cost ${r.cost}, checked ${r.explored} squares.` + (how === 'astar' ? ` Dijkstra checked ${res.dijkstra.explored}.` : ` A* gets cost ${res.astar.cost} with ${res.astar.explored}.`) : 'No way through. Erase a wall to open a route.'; paint(); };
  const cv = $('rt'), at = e => { const b = cv.getBoundingClientRect(), a = (e.clientX - b.left - view.ox) / view.u, c = (e.clientY - b.top - view.oy) / view.u * 2, x = Math.floor((a + c) / 2), y = Math.floor((c - a) / 2); if (map[y]?.[x] !== undefined && map[y][x] !== +$('rt-brush').value) { map[y][x] = +$('rt-brush').value; solve(); } };
  cv.onpointerdown = e => { drawing = true; cv.setPointerCapture(e.pointerId); at(e); }; cv.onpointermove = e => drawing && at(e); cv.onpointerup = cv.onpointercancel = () => { drawing = false; };
  picker($('rt-m'), Object.entries(NAMES), how, k => { how = k; solve(); });
  const fresh = () => { do map = terrain(W, H, seed++); while ((map[7][1] = map[7][22] = 1, !find(map, S, G, 'bfs').path.length)); solve(); };
  $('rt-new').onclick = fresh; fresh();
});

section('login', () => {
  const { parse, detect, SAMPLE } = Lab.authlog; let ev = [], al = [];
  const paint = stage('lv', (g, w, h, t) => {
    g.fillStyle = '#26324a'; g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fill();
    const ips = [...new Set(ev.map(e => e.ip))].sort((a, b) => Math.max(0, ...al.filter(x => x.ip === b).map(x => x.level)) - Math.max(0, ...al.filter(x => x.ip === a).map(x => x.level))).slice(0, 6), H = h / Math.max(ips.length, 1), x0 = 22, sweep = calm ? 2 : (t / 4200) % 1.25, X = i => x0 + (i + .5) * (w - x0 * 2) / ev.length;
    ips.forEach((ip, r) => {
      const y = r * H + H * .66, bad = al.filter(x => x.ip === ip), col = bad.length ? HOT : '#6283c0'; if (bad.length) { g.fillStyle = '#ff5a3626'; g.fillRect(0, r * H, w, H - 2); }
      g.strokeStyle = col + '88'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y); g.lineTo(w - x0, y); g.stroke(); g.font = '600 14px Geist,sans-serif'; g.fillStyle = PALE; g.fillText(ip, x0, r * H + 20); if (bad.length) { g.textAlign = 'right'; g.fillStyle = SUN; g.fillText(bad[0].rule, w - x0, r * H + 20); g.textAlign = 'left'; }
      ev.forEach((e, i) => { if (e.ip !== ip) return; const x = X(i), k = x / w - sweep, near = Math.max(0, 1 - Math.abs(k) * 9), q = Math.min(9, (w - 44) / ev.length / 2.4) * (1 + near * .8); if (near && !e.ok) { g.fillStyle = '#ff5a3655'; g.beginPath(); g.arc(x, y, q * 2.3, 0, 7); g.fill(); } if (e.ok) { g.fillStyle = bad.length ? SUN : PALE; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); } else { g.strokeStyle = HOT; g.lineWidth = q * .6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - q * .8, y - q * .8); g.lineTo(x + q * .8, y + q * .8); g.moveTo(x + q * .8, y - q * .8); g.lineTo(x - q * .8, y + q * .8); g.stroke(); } });
    });
    if (!calm) { const x = sweep * w, q = g.createLinearGradient(x - 90, 0, x, 0); q.addColorStop(0, '#ffbe3d00'); q.addColorStop(1, '#ffbe3d55'); g.fillStyle = q; g.fillRect(x - 90, 0, 90, h); }
  }, true);
  const run = () => {
    const { events, skipped } = parse($('lg').value), a = detect(events); ev = events; al = a; paint();
    $('lg-sum').textContent = `${a.length} ${a.length === 1 ? 'alert' : 'alerts'} from ${events.length} logins.` + (skipped ? ` Skipped ${skipped} lines it couldn't read.` : '') + ' Crosses are failed logins, dots got in.';
    $('lg-out').innerHTML = a.map(x => `<li class="${x.level > 2 ? 'hi' : ''}"><b>${x.rule}</b>${esc(x.ip)}. ${esc(x.detail)}. <span>${x.lines.length > 1 ? `Lines ${x.lines[0]} to ${x.lines.at(-1)}` : `Line ${x.lines[0]}`}, ${x.mitre}</span></li>`).join('');
  };
  $('lg').value = SAMPLE; $('lg').oninput = run; $('lg-reset').onclick = () => { $('lg').value = SAMPLE; run(); }; run();
});

section('access', () => {
  const { ROLES, PEOPLE, review } = Lab.access, people = PEOPLE.map(p => ({ ...p, roles: [...p.roles] })), ks = Object.keys(ROLES);
  let found = [];
  const paint = stage('ag', (g, w, h, t) => {
    const small = w < 520, L = small ? 74 : 130, Rr = w - (small ? 122 : 190), py = i => (i + .5) * h / people.length, ry = j => (j + .5) * h / ks.length; g.lineCap = 'round';
    people.forEach((p, i) => { const hot = found.some(f => f.who === p.name && f.level > 2); p.roles.forEach(k => { const a = py(i), b = ry(ks.indexOf(k)), m = (L + Rr) / 2; g.beginPath(); g.moveTo(L, a); g.bezierCurveTo(m, a, m, b, Rr, b); g.strokeStyle = hot ? '#f0563c' : '#7ea6ff'; g.lineWidth = hot ? 11 : 7; g.stroke(); if (!calm) { g.setLineDash([2, 26]); g.lineDashOffset = -t / 22; g.strokeStyle = PALE; g.lineWidth = 4; g.stroke(); g.setLineDash([]); } }); });
    people.forEach((p, i) => { const f = found.filter(q => q.who === p.name), top = Math.max(0, ...f.map(q => q.level)), y = py(i), r = 24, c = top > 2 ? '#e0361c' : top ? SUN : '#7ea6ff'; if (top > 2 && !calm) { g.fillStyle = '#e0361c33'; g.beginPath(); g.arc(L, y, r + 5 + 5 * Math.sin(t / 220), 0, 7); g.fill(); } g.save(); g.fillStyle = c; g.beginPath(); g.arc(L, y, r, 0, 7); g.fill(); g.clip(); g.fillStyle = INK; g.beginPath(); g.ellipse(L, y + r, r * .8, r * .72, 0, 0, 7); g.fill(); g.fillStyle = ['#ffe0b8', '#b87a56', '#8a5238', '#f2c79c', '#d99a6c', '#a86a48'][i]; g.beginPath(); g.arc(L, y - 3, r * .42, 0, 7); g.fill(); g.restore(); g.fillStyle = PALE; g.font = '600 16px Geist,sans-serif'; g.textAlign = 'right'; g.fillText(p.name, L - r - 9, y + 5); });
    ks.forEach((k, j) => { const y = ry(j), W = w - Rr; g.fillStyle = '#4a5a7d'; g.beginPath(); g.roundRect(Rr, y - 21, W, 42, 21); g.fill(); g.fillStyle = PALE; g.textAlign = 'center'; g.font = `600 ${small ? 14 : 16}px Geist,sans-serif`; g.fillText(ROLES[k].label, Rr + W / 2, y + 5); }); g.textAlign = 'left';
  }, true);
  const run = () => { const f = review(people); found = f; paint(); $('ac-sum').textContent = f.length ? `${f.length} ${f.length === 1 ? 'finding' : 'findings'}` : 'No findings. Everyone has only what they need.'; $('ac-out').innerHTML = f.map(x => `<li class="${x.level > 2 ? 'hi' : ''}"><b>${x.rule}</b>${x.text} <span>${x.control}</span></li>`).join(''); };
  $('ac').innerHTML = `<thead><tr><th>Person</th>${ks.map(k => `<th>${ROLES[k].label}</th>`).join('')}</tr></thead><tbody>` + people.map((p, i) => `<tr><th>${p.name}</th>${ks.map(k => `<td><label><input type="checkbox" id="ac-${i}-${k}" data-i="${i}" data-k="${k}" aria-label="${p.name}, ${ROLES[k].label}"${p.roles.includes(k) ? ' checked' : ''}></label></td>`).join('')}</tr>`).join('') + '</tbody>';
  $('ac').onchange = e => { const { i, k } = e.target.dataset, p = people[i]; p.roles = ks.filter(r => r === k ? e.target.checked : p.roles.includes(r)); run(); }; run();
});

section('racks', () => {
  const { KINDS, order, pack } = Lab.racks, items = order(4, 120), COL = { gpu: HOT, storage: LILAC, compute: SUN, network: '#7fe0ff' }; let how = 'planned', out;
  const paint = stage('rk', (g, w, h, t) => {
    if (!out) return;
    const n = out.racks.length, watts = $('rk-w').value * 1000, gap = Math.min(16, w / n / 5), side = Math.min(12, w / n / 5), W = Math.min((w - gap * n - side) / n, 74), top = 56, foot = 66, U = (h - top - foot) / 42, x0 = (w - n * (W + gap)) / 2, H = U * 42;
    g.font = '600 14px Geist,sans-serif'; let lx = 0; for (const k in KINDS) { g.fillStyle = COL[k]; g.beginPath(); g.arc(lx + 7, 14, 6, 0, 7); g.fill(); g.fillStyle = PALE; g.fillText(KINDS[k].label, lx + 16, 19); lx += g.measureText(KINDS[k].label).width + (w < 420 ? 24 : 34); }
    poly(g, '#050b19', [0, h - foot + 14], [w, h - foot + 14], [w, h], [0, h]);
    out.racks.forEach((r, i) => {
      const x = x0 + i * (W + gap); poly(g, '#050b19', [x + W, top], [x + W + side, top - side], [x + W + side, top + H - side], [x + W, top + H]); poly(g, '#334c7c', [x, top], [x + side, top - side], [x + W + side, top - side], [x + W, top]); g.fillStyle = '#1b2d4f'; g.fillRect(x, top, W, H + 3);
      let y = top + H; for (const s of r.items) { const sh = s.u * U; y -= sh; g.fillStyle = COL[s.kind]; g.fillRect(x + 2, y + .8, W - 4, sh - 1.6); if (s.u > 1) { g.fillStyle = '#0c152755'; for (let v = 0; v < 3; v++) g.fillRect(x + W * .3, y + sh * (.28 + v * .2), W * .55, Math.max(1, sh * .07)); } const lit = calm || Math.sin(t / (130 + s.id % 7 * 40) + s.id * 1.7) > -.1; g.fillStyle = lit ? '#fff' : '#0c1527'; g.fillRect(x + 5, y + sh / 2 - 1.5, 3, 3); }
      const p = r.w / watts; g.fillStyle = '#030712'; g.fillRect(x, h - 38, W, 12); g.fillStyle = p > .95 ? HOT : SUN; g.fillRect(x, h - 38, W * p, 12);
    });
  }, true);
  const run = () => { const kw = +$('rk-w').value; $('rk-wv').textContent = kw + ' kW'; const all = { arrival: pack(items, { watts: kw * 1000 }, 'arrival'), planned: pack(items, { watts: kw * 1000 }) }; out = all[how]; const s = all.arrival.racks.length - all.planned.racks.length; $('rk-out').textContent = `${out.racks.length} racks. No plan could use fewer than ${out.floor}. ` + (how === 'planned' ? (s ? `Filling in arrival order needs ${s} more.` : 'Arrival order does just as well here.') : (s ? `Planning saves ${s}.` : 'Planning saves nothing here.')) + ' The bars underneath show power used.'; paint(); };
  picker($('rk-m'), [['planned', 'Planned'], ['arrival', 'Arrival order']], how, k => { how = k; run(); }); $('rk-w').oninput = run; run();
});

section('clap', () => {
  const { record, detect, grade, RATE } = Lab.clap, WHAT = { double: 'a double clap', single: 'one clap', slow: 'two slow claps', thud: 'two door thuds' }, KINDS = ['double', 'thud', 'double', 'slow', 'single']; let n = 0, rec, d, timer;
  let head = 0;
  const paint = stage('cl', (g, w, h, t, dt) => {
    if (!rec) return;
    if (dt) { head += dt / 1000; if (head > 4.6) head = 0; } const now = calm || !dt && !head ? 4 : head, on = !!d.pair && now >= d.pair[1]; $('clap').classList.toggle('on', on);
    const ink = on ? INK : PALE, lamp = Math.min(150, w * .3), L = w - lamp, mid = h / 2, N = rec.x.length, bw = 6;
    for (let p = 0; p < L; p += bw + 3) { let m = 0; for (let i = Math.floor(p / L * N); i < (p + bw) / L * N && i < N; i++) m = Math.max(m, Math.abs(rec.x[i])); const T = p / L * 4, H = Math.max(5, Math.min(m, 1) * h * .92), hit = d.hits.some(q => T > q - .05 && T < q + .07); g.globalAlpha = T <= now ? 1 : .28; g.fillStyle = hit ? on ? '#b3240f' : HOT : ink; g.beginPath(); g.roundRect(p, mid - H / 2, bw, H, 3); g.fill(); }
    g.globalAlpha = 1; if (!calm) { g.fillStyle = on ? '#b3240f' : SUN; g.fillRect(Math.min(now, 4) / 4 * L, 0, 3, h); }
    const x = w - lamp / 2, r = lamp * .24, y = mid - r * .2; g.strokeStyle = ink; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y - r * 1.7); g.stroke();
    if (on) { g.strokeStyle = PALE; g.lineCap = 'round'; g.lineWidth = r * .18; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + (calm ? 0 : t / 2500), q = r * (1.35 + (i % 2 ? .1 : 0)); g.beginPath(); g.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); g.lineTo(x + Math.cos(a) * q * 1.35, y + Math.sin(a) * q * 1.35); g.stroke(); } }
    g.fillStyle = on ? '#fff' : '#32425f'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = on ? '#fff' : '#32425f'; g.fillRect(x - r * .45, y - r * 1.2, r * .9, r * .6); g.fillStyle = ink; g.fillRect(x - r * .5, y - r * 1.75, r, r * .6);
  }, true);
  const run = () => {
    const noise = +$('cl-n').value, sensitivity = +$('cl-s').value; $('cl-nv').textContent = noise.toFixed(2); $('cl-sv').textContent = sensitivity;
    rec = record(300 + n, noise, KINDS[n % 5]); d = detect(rec.x, { sensitivity }); head = 0; const right = !!d.pair === (rec.kind === 'double'), line = `Heard ${WHAT[rec.kind]}. Light ${d.pair ? 'on' : 'stays off'}, ${right ? 'which is right' : 'which is wrong'}.`;
    $('cl-out').textContent = line; paint(); clearTimeout(timer);
    timer = setTimeout(() => { const g = grade(noise, { sensitivity }, 100); $('cl-out').textContent = `${line} Over 100 recordings it caught ${g.tp} of ${g.tp + g.fn} double claps, with ${g.fp} false ${g.fp === 1 ? 'alarm' : 'alarms'}.`; }, 150);
  };
  $('cl-n').oninput = $('cl-s').oninput = run; $('cl-new').onclick = () => { n++; run(); }; run();
});
