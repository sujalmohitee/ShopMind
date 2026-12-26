import { BM25 } from './bm25.js';
import { terms } from './tokenize.js';

const rankBy = (scores) => scores.map((s, i) => [s, i]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).map(([, i]) => i);

export class Retriever {
  constructor(chunks, embedder, vectors, bm25) { Object.assign(this, { chunks, embedder, vectors, bm25 }); }

  static async build(chunks, embedder) {
    embedder.fit?.(chunks.map((c) => c.text));
    const vectors = await embedder.embedMany(chunks.map((c) => c.text));
    const bm25 = new BM25(chunks.map((c) => terms(c.text)));
    return new Retriever(chunks, embedder, vectors, bm25);
  }

  /** mode: 'bm25' (keywords), 'vector' (embeddings) or 'hybrid' (reciprocal rank fusion of both). */
  async search(query, { k = 3, mode = 'hybrid' } = {}) {
    const keywordScores = this.bm25.scores(terms(query));
    const keywordRank = rankBy(keywordScores);
    let vectorRank = [];
    if (mode !== 'bm25') {
      const [q] = await this.embedder.embedMany([query]);
      vectorRank = rankBy(this.vectors.map((v) => { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * q[i]; return s; }));
    }
    if (mode === 'bm25') return keywordRank.slice(0, k).map((i) => ({ chunk: this.chunks[i], score: keywordScores[i] }));
    if (mode === 'vector') return vectorRank.slice(0, k).map((i) => ({ chunk: this.chunks[i], score: 0 }));
    const fused = new Map();
    for (const ranking of [keywordRank, vectorRank]) ranking.forEach((i, r) => fused.set(i, (fused.get(i) || 0) + 1 / (60 + r + 1)));
    return [...fused].sort((a, b) => b[1] - a[1]).slice(0, k).map(([i, score]) => ({ chunk: this.chunks[i], score }));
  }
}
