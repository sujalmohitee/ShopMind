import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkDocument } from '../src/rag/chunker.js';
import { terms } from '../src/rag/tokenize.js';
import { BM25 } from '../src/rag/bm25.js';
import { buildKnowledgeBase } from '../src/rag/index.js';
import { HashingEmbedder } from '../src/rag/embedder.js';

const doc = '# Guide\n## A\nFirst section text.\n## B\nSecond section text.\n## C\nThird section text.';

test('chunker keeps headings, ids and the size limit', () => {
  const small = chunkDocument("guide", doc, 40);
  assert.equal(small.length, 3);
  assert.equal(small[0].id, 'guide#1');
  assert.match(small[1].text, /B: Second section/);
  assert.equal(chunkDocument('guide', doc, 5000).length, 1);
});

test('tokenizer drops filler words and stems plurals / -ing', () => {
  assert.deepEqual(terms('Shipping the headphones'), ['ship', 'headphone']);
  assert.ok(terms('₹999 free').includes('999'));
});

test('BM25 ranks the document containing the rare term first', () => {
  const bm = new BM25([['cat', 'sat'], ['dog', 'barked', 'loud'], ['cat', 'dog']]);
  const s = bm.scores(['barked']);
  assert.ok(s[1] > s[0] && s[1] > s[2]);
});

test('embedder gives unit vectors and similar text scores higher', () => {
  const e = new HashingEmbedder(); e.fit(['red apple pie', 'blue car engine']);
  const [a, b, q] = [e.embed('red apple pie'), e.embed('blue car engine'), e.embed('apple pie recipe')];
  const dot = (x, y) => x.reduce((s, v, i) => s + v * y[i], 0);
  assert.ok(Math.abs(dot(a, a) - 1) < 1e-5);
  assert.ok(dot(q, a) > dot(q, b));
});

test('hybrid retrieval finds the shipping policy first', async () => {
  const kb = await buildKnowledgeBase({ chunkSize: 400 });
  const [top] = await kb.search('how long does standard delivery take', { k: 1 });
  assert.equal(top.chunk.doc, 'shipping');
  assert.match(top.chunk.text, /4 to 6 business days/);
});
