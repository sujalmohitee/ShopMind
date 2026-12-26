export class BM25 {
  constructor(docsTokens, { k1 = 1.5, b = 0.75 } = {}) {
    this.k1 = k1; this.b = b; this.N = docsTokens.length;
    this.len = docsTokens.map((d) => d.length);
    this.avg = this.len.reduce((a, c) => a + c, 0) / Math.max(1, this.N);
    this.tf = docsTokens.map((d) => { const m = new Map(); for (const t of d) m.set(t, (m.get(t) || 0) + 1); return m; });
    this.df = new Map();
    for (const m of this.tf) for (const t of m.keys()) this.df.set(t, (this.df.get(t) || 0) + 1);
  }

  scores(queryTokens) {
    return this.tf.map((m, i) => {
      let s = 0;
      for (const t of new Set(queryTokens)) {
        const f = m.get(t);
        if (!f) continue;
        const n = this.df.get(t);
        const idf = Math.log(1 + (this.N - n + 0.5) / (n + 0.5));
        s += idf * (f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + this.b * this.len[i] / this.avg));
      }
      return s;
    });
  }
}
