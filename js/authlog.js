// Login watch: parses sshd auth logs and raises alerts for common attack patterns.
(function (root) {
  const Lab = typeof require !== 'undefined' ? require('./util.js') : root.Lab;
  const RE = /^(\w{3})\s+(\d+)\s(\d\d):(\d\d):(\d\d)\s\S+\ssshd\[\d+\]:\s(Failed|Accepted)\s(\S+)\sfor\s(invalid user )?(\S+)\sfrom\s([\da-fA-F.:]+)/;
  const MON = 'JanFebMarAprMayJunJulAugSepOctNovDec';
  function parse(text) {
    const events = []; let skipped = 0;
    text.split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      const m = RE.exec(line.trim()); if (!m) { skipped++; return; }
      events.push({ line: i + 1, t: ((MON.indexOf(m[1]) / 3) * 31 + +m[2]) * 86400 + +m[3] * 3600 + +m[4] * 60 + +m[5], clock: `${m[3]}:${m[4]}:${m[5]}`, ok: m[6] === 'Accepted', method: m[7], unknown: !!m[8], user: m[9], ip: m[10] });
    });
    return { events, skipped };
  }
  // Largest group of events that fits inside a sliding window of `span` seconds.
  function burst(ev, span) { let best = [], a = 0; for (let b = 0; b < ev.length; b++) { while (ev[b].t - ev[a].t > span) a++; if (b - a + 1 > best.length) best = ev.slice(a, b + 1); } return best; }
  function detect(events, { fails = 5, span = 300, sprayUsers = 4 } = {}) {
    const alerts = [], by = {};
    events.forEach(e => (by[e.ip] = by[e.ip] || []).push(e));
    for (const [ip, all] of Object.entries(by)) {
      const ev = [...all].sort((a, b) => a.t - b.t), bad = ev.filter(e => !e.ok), w = burst(bad, span), users = new Set(w.map(e => e.user));
      const loud = w.length >= fails;
      if (loud && users.size >= sprayUsers) alerts.push({ level: 2, rule: 'Password spraying', ip, detail: `${w.length} failures across ${users.size} accounts within ${Math.ceil((w.at(-1).t - w[0].t) / 60) || 1} min`, lines: w.map(e => e.line), mitre: 'T1110.003' });
      else if (loud) alerts.push({ level: 2, rule: 'Brute force', ip, detail: `${w.length} failures against ${[...users].join(', ')} within ${Math.ceil((w.at(-1).t - w[0].t) / 60) || 1} min`, lines: w.map(e => e.line), mitre: 'T1110.001' });
      const hit = loud && ev.find(e => e.ok && e.t >= w[0].t && bad.filter(f => f.t <= e.t && e.t - f.t <= 3600).length >= fails);
      if (hit) alerts.push({ level: 3, rule: 'Likely compromised account', ip, detail: `${hit.user} logged in at ${hit.clock} right after the failures`, lines: [hit.line], mitre: 'T1078' });
      const rootIn = ev.find(e => e.ok && e.user === 'root');
      if (rootIn) alerts.push({ level: 2, rule: 'Direct root login', ip, detail: `root signed in with ${rootIn.method} at ${rootIn.clock}`, lines: [rootIn.line], mitre: 'T1078.003' });
    }
    return alerts.sort((a, b) => b.level - a.level || a.lines[0] - b.lines[0]);
  }
  const row = (t, pid, what, user, ip, m = 'password') => `Dec 14 ${t} web01 sshd[${pid}]: ${what} ${m} for ${user} from ${ip} port ${40000 + pid} ssh2`;
  const SAMPLE = [
    row('08:58:11', 2101, 'Accepted', 'dana', '192.0.2.14', 'publickey'), row('09:02:40', 2107, 'Failed', 'omar', '192.0.2.31'), row('09:02:52', 2107, 'Accepted', 'omar', '192.0.2.31'),
    row('09:14:03', 2120, 'Failed', 'deploy', '203.0.113.77'), row('09:14:06', 2121, 'Failed', 'deploy', '203.0.113.77'), row('09:14:09', 2122, 'Failed', 'deploy', '203.0.113.77'), row('09:14:13', 2123, 'Failed', 'deploy', '203.0.113.77'), row('09:14:16', 2124, 'Failed', 'deploy', '203.0.113.77'), row('09:14:20', 2125, 'Failed', 'deploy', '203.0.113.77'), row('09:14:27', 2126, 'Accepted', 'deploy', '203.0.113.77'),
    row('09:31:00', 2140, 'Failed', 'invalid user admin', '198.51.100.9'), row('09:31:22', 2141, 'Failed', 'invalid user test', '198.51.100.9'), row('09:31:45', 2142, 'Failed', 'dana', '198.51.100.9'), row('09:32:07', 2143, 'Failed', 'omar', '198.51.100.9'), row('09:32:30', 2144, 'Failed', 'invalid user oracle', '198.51.100.9'),
    row('10:05:18', 2160, 'Accepted', 'root', '192.0.2.50'), row('10:20:44', 2171, 'Accepted', 'dana', '192.0.2.14', 'publickey')
  ].join('\n');
  const api = { parse, detect, SAMPLE };
  Lab.authlog = api; if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
