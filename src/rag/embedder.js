import { terms } from './tokenize.js';

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/**
 * Offline embedder: TF-IDF features hashed into a fixed-size vector (the "hashing trick").
 * It needs no API key, but it only captures word overlap, not meaning.
 * For real semantic search, switch to RemoteEmbedder (set EMBEDDINGS_URL).
 */
export class HashingEmbedder {
  constructor(dim = 1024) { this.dim = dim; this.idf = new Map(); }

  fit(texts) {
    const df = new Map();
    for (const t of texts) for (const w of new Set(terms(t))) df.set(w, (df.get(w) || 0) + 1);
    this.idf = new Map([...df].map(([w, n]) => [w, Math.log(1 + texts.length / n)]));
  }

  embed(text) {
    const toks = terms(text);
    const vec = new Float32Array(this.dim);
    const add = (feat, weight) => {
      const h = fnv1a(feat);
      vec[h % this.dim] += ((h >>> 31) ? -1 : 1) * weight;
    };
    for (const w of toks) add(w, this.idf.get(w) ?? 1);
    for (let i = 0; i < toks.length - 1; i++) add(toks[i] + '_' + toks[i + 1], 0.5);
    let norm = 0;
    for (let i = 0; i < vec.length; i++) { vec[i] = Math.sign(vec[i]) * Math.log1p(Math.abs(vec[i])); norm += vec[i] * vec[i]; }
    norm = Math.sqrt(norm) || 1;
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
    return vec;
  }

  async embedMany(texts) { return texts.map((t) => this.embed(t)); }
}

/** Any OpenAI-compatible embeddings endpoint (OpenAI, Voyage, a local server, ...). */
export class RemoteEmbedder {
  constructor({ url, key, model }) { Object.assign(this, { url, key, model }); }

  async embedMany(texts) {
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${this.key}` },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!res.ok) throw new Error(`Embeddings request failed (${res.status}): ${await res.text()}`);
    const { data } = await res.json();
    return data.map((d) => {
      const v = Float32Array.from(d.embedding);
      const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
      return v.map((x) => x / n);
    });
  }
}
