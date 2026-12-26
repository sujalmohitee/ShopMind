import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  kbDir: process.env.KB_DIR || path.join(ROOT, 'data/kb'),
  chunkSize: Number(process.env.CHUNK_SIZE || 800),
  retrievalMode: process.env.RETRIEVAL_MODE || 'hybrid', // bm25 | vector | hybrid
  catalogUrl: process.env.CATALOG_URL || '',             // Desk Supply catalog-api, e.g. http://localhost:4000
  embeddingsUrl: process.env.EMBEDDINGS_URL || '',       // OpenAI-compatible /v1/embeddings endpoint (optional)
  embeddingsKey: process.env.EMBEDDINGS_API_KEY || '',
  embeddingsModel: process.env.EMBEDDINGS_MODEL || 'text-embedding-3-small',
  anthropicKey: process.env.ANTHROPIC_API_KEY || '',
  model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
  port: Number(process.env.PORT || 3000),
};
