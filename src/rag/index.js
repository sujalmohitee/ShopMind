import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { chunkDocument } from './chunker.js';
import { HashingEmbedder, RemoteEmbedder } from './embedder.js';
import { Retriever } from './retriever.js';

export function defaultEmbedder() {
  return config.embeddingsUrl
    ? new RemoteEmbedder({ url: config.embeddingsUrl, key: config.embeddingsKey, model: config.embeddingsModel })
    : new HashingEmbedder();
}

export function loadChunks(dir = config.kbDir, chunkSize = config.chunkSize) {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
    .flatMap((f) => chunkDocument(path.basename(f, '.md'), fs.readFileSync(path.join(dir, f), 'utf8'), chunkSize));
}

export async function buildKnowledgeBase({ dir, chunkSize, embedder } = {}) {
  return Retriever.build(loadChunks(dir, chunkSize), embedder || defaultEmbedder());
}
