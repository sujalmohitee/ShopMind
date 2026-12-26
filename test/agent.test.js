import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ShopAgent } from '../src/agent/agent.js';
import { MockLLM } from '../src/agent/llm.js';

let agent;
before(async () => { agent = await new ShopAgent(new MockLLM()).connect(); });
after(async () => { await agent.close(); });

test('MCP server exposes the five tools', () => {
  assert.deepEqual(agent.tools.map((t) => t.name).sort(),
    ['get_order_status', 'get_product', 'recommend_products', 'search_knowledge_base', 'search_products']);
});

test('MCP tool call round trip: order status', async () => {
  const r = await agent.client.callTool({ name: 'get_order_status', arguments: { order_id: 'ORD-1001' } });
  const data = JSON.parse(r.content[0].text);
  assert.equal(data.status, 'DISPATCHED');
});

test('MCP server rejects a malformed order id (input validation)', async () => {
  const r = await agent.client.callTool({ name: 'get_order_status', arguments: { order_id: "x'; DROP TABLE" } });
  assert.equal(r.isError, true);
});

test('unknown order returns found:false instead of inventing one', async () => {
  const r = await agent.client.callTool({ name: 'get_order_status', arguments: { order_id: 'ORD-9999' } });
  assert.equal(JSON.parse(r.content[0].text).found, false);
});

test('agent loop: stock question calls a product tool and answers from it', async () => {
  const r = await agent.run('Are the noise cancelling headphones in stock?');
  assert.ok(r.trace.some((t) => t.tool === 'search_products'));
  assert.match(r.answer.toLowerCase(), /out of stock/);
});

test('agent loop: policy question cites a knowledge base passage', async () => {
  const r = await agent.run('How long does shipping take?');
  assert.ok(r.trace.some((t) => t.tool === 'search_knowledge_base'));
  assert.match(r.answer, /4 to 6 business days/);
  assert.match(r.answer, /\[shipping#\d+\]/);
});

test('agent loop: off-topic question makes no tool calls', async () => {
  const r = await agent.run('Write me a poem about the moon');
  assert.equal(r.trace.length, 0);
});

test('agent stops after maxSteps if the model never finishes', async () => {
  const looping = { complete: async () => ({ content: [{ type: 'tool_use', id: 'x', name: 'search_products', input: { query: '' } }] }) };
  const a = await new ShopAgent(looping, { maxSteps: 3 }).connect();
  const r = await a.run('hi');
  await a.close();
  assert.equal(r.steps, 3);
  assert.match(r.answer, /could not finish/);
});
