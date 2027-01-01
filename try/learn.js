// What WildWard Listen does after every answer (engine.Survey.suggest), in the visitor's browser: each recording is 1,536 numbers from Perch 2.0 and seven
// measurements, which count three times. Every column is put on the same scale by the named examples, then a logistic regression with a strong brake (C = 0.05)
// learns from them, and every kind weighs the same however many examples it has. Checked against scikit-learn, see batlab/tools/check_try_page.py.
function learn(rows, labels, ask, { C = 0.05, weight = 3, steps = 4000 } = {}) {   // rows: numbers of every recording (null = could not be measured). labels: Map(row -> kind). Gives Map(row -> {kind: chance})
  const named = [...labels.keys()], kinds = [...new Set(labels.values())], n = named.length, K = kinds.length, width = rows[0].length;
  const scaled = [...named, ...ask].map(() => new Float64Array(width)), all = [...named, ...ask];
  for (let c = 0; c < width; c++) {
    const known = named.map(r => rows[r][c]).filter(v => v !== null).sort((a, b) => a - b), m = known.length;
    const middle = !m ? 0 : m % 2 ? known[m >> 1] : (known[(m >> 1) - 1] + known[m >> 1]) / 2, at = r => rows[r][c] ?? middle;
    let mean = 0, spread = 0;
    for (const r of named) mean += at(r) / n;
    for (const r of named) spread += (at(r) - mean) ** 2 / n;
    spread = Math.sqrt(spread);
    if (spread < 1e-9 * (1 + Math.abs(mean))) spread = 1;   // the same number in every example: nothing to learn from
    all.forEach((r, i) => { scaled[i][c] = (at(r) - mean) / spread; });
  }
  // The answer is a mix of the named examples, so it is enough to know how alike each pair is: a small table instead of 1,557 columns.
  const alike = scaled.map(a => scaled.slice(0, n).map(b => { let s = 0; for (let c = 0; c < width; c++) s += a[c] * b[c]; return s; }));
  const many = kinds.map(k => named.filter(r => labels.get(r) === k).length), pull = named.map(r => C * weight * n / (K * many[kinds.indexOf(labels.get(r))]));
  const mix = named.map(() => new Float64Array(K)), shift = new Float64Array(K);
  const chances = like => { const s = Array.from(shift, (b, k) => b + like.reduce((t, v, j) => t + v * mix[j][k], 0)), top = Math.max(...s), e = s.map(v => Math.exp(v - top)), sum = e.reduce((a, b) => a + b); return e.map(v => v / sum); };
  let largest = 1e-9;
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += Math.abs(alike[i][j]) * pull[j]; largest = Math.max(largest, s); }
  const pace = 1 / (1 + largest / 2), paceShift = 1 / pull.reduce((a, b) => a + b);
  for (let t = 0; t < steps; t++) {
    const off = named.map((r, i) => chances(alike[i]).map((p, k) => pull[i] * (p - (labels.get(r) === kinds[k] ? 1 : 0)))); let moved = 0;
    for (let k = 0; k < K; k++) {
      let s = 0;
      for (let i = 0; i < n; i++) { const d = pace * (mix[i][k] + off[i][k]); mix[i][k] -= d; moved = Math.max(moved, Math.abs(d)); s += off[i][k]; }
      shift[k] -= paceShift * s; moved = Math.max(moved, Math.abs(paceShift * s) * 1e-2);
    }
    if (moved < 1e-9) break;
  }
  return new Map(ask.map((r, i) => [r, Object.fromEntries(chances(alike[n + i]).map((p, k) => [kinds[k], p]))]));
}
if (typeof module !== "undefined") module.exports = { learn };
