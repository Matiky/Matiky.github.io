// Shared helpers. Every module works in the browser (window.Lab) and in Node (require).
(function (root) {
  const Lab = root.Lab = root.Lab || {};
  // Seeded random numbers, so every run can be reproduced.
  Lab.rng = function (seed) {
    let a = seed >>> 0;
    const r = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.range = (lo, hi) => lo + (hi - lo) * r();
    r.int = n => Math.floor(r() * n);
    r.gauss = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
    return r;
  };
  if (typeof module !== 'undefined') module.exports = Lab;
})(typeof window !== 'undefined' ? window : globalThis);
