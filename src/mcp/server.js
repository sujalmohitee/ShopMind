// MCP server (stdio). Any MCP client (this repo's agent, Claude Desktop, ...) can call these tools.
// Everything here is read-only on purpose: the assistant can look things up but cannot place or change orders.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { config } from '../config.js';
import { buildKnowledgeBase } from '../rag/index.js';
import { createShop } from '../shop/index.js';

const shop = createShop();
const kb = await buildKnowledgeBase();
const server = new McpServer({ name: 'shopmind', version: '1.0.0' });

const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });
const fail = (message) => ({ isError: true, content: [{ type: 'text', text: message }] });
const guard = (fn) => async (args) => { try { return await fn(args); } catch (e) { return fail(e.message); } };
const view = (p) => ({ id: p.id, name: p.name, price_inr: p.price, in_stock: p.stock > 0, units_left: p.stock });

server.registerTool('search_products', {
  description: 'Search the product catalog by keyword. Returns name, price in INR and stock. Use an empty query to list everything.',
  inputSchema: { query: z.string().max(80) },
}, guard(async ({ query }) => ok((await shop.searchProducts(query)).map(view))));

server.registerTool('get_product', {
  description: 'Get one product by id (e.g. "p3") or by name (e.g. "usb-c hub"), including live stock.',
  inputSchema: { product: z.string().max(80) },
}, guard(async ({ product }) => { const p = await shop.getProduct(product); return p ? ok(view(p)) : ok({ found: false }); }));

server.registerTool('recommend_products', {
  description: 'Suggest up to 3 products that go well with the given product (id or name).',
  inputSchema: { product: z.string().max(80) },
}, guard(async ({ product }) => { const r = await shop.recommendations(product); return r ? ok(r.map(view)) : ok({ found: false }); }));

server.registerTool('get_order_status', {
  description: 'Look up an order by its id (format ORD-1234). Returns status, courier, ETA and items.',
  inputSchema: { order_id: z.string().regex(/^ORD-\d{3,8}$/i, 'Order ids look like ORD-1234') },
}, guard(async ({ order_id }) => { const o = await shop.orderStatus(order_id); return o ? ok(o) : ok({ found: false }); }));

server.registerTool('search_knowledge_base', {
  description: 'Search store policies (shipping, returns, warranty, payments, orders) and product guides (specs, battery, compatibility). Returns passages with ids to cite.',
  inputSchema: { query: z.string().max(200), k: z.number().int().min(1).max(5).optional() },
}, guard(async ({ query, k }) => {
  const hits = await kb.search(query, { k: k ?? 3, mode: config.retrievalMode });
  return ok(hits.map(({ chunk, score }) => ({ id: chunk.id, source: chunk.doc, text: chunk.text, score: Number(score.toFixed(4)) })));
}));

await server.connect(new StdioServerTransport());
console.error(`[shopmind-mcp] ready (${config.catalogUrl ? 'Desk Supply catalog' : 'demo shop'}, retrieval=${config.retrievalMode})`);
