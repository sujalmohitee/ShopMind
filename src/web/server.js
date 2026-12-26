import fs from 'node:fs';
import http from 'node:http';
import { config } from '../config.js';
import { ShopAgent } from '../agent/agent.js';
import { createLLM } from '../agent/llm.js';

const llm = createLLM();
const live = llm.constructor.name === 'AnthropicLLM';
const agent = await new ShopAgent(llm).connect();
const page = fs.readFileSync(new URL('./public/index.html', import.meta.url), 'utf8');

const send = (res, code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type }); res.end(typeof body === 'string' ? body : JSON.stringify(body)); };

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') return send(res, 200, page.replace('__MODE__', live ? `Live model: ${llm.model}` : 'Demo mode (rule-based stand-in, no API key)'), 'text/html; charset=utf-8');
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { status: 'UP', live });
  if (req.method === 'POST' && req.url === '/api/chat') {
    let raw = '';
    for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) return send(res, 413, { error: 'Message too long' }); }
    try {
      const { message, history = [] } = JSON.parse(raw);
      if (typeof message !== 'string' || !message.trim() || message.length > 1000) return send(res, 400, { error: 'Send a message under 1000 characters' });
      // History carries plain text turns only; tool calls are re-done fresh each time.
      const turns = history.slice(-10).filter((t) => ['user', 'assistant'].includes(t.role) && typeof t.content === 'string');
      return send(res, 200, await agent.run(message.trim(), turns));
    } catch (e) {
      console.error(e);
      return send(res, 500, { error: live ? 'The assistant hit an error. Try again.' : e.message });
    }
  }
  send(res, 404, { error: 'Not found' });
});

server.listen(config.port, () => console.log(`ShopMind on http://localhost:${config.port} (${live ? 'live model' : 'demo mode'})`));
process.on('SIGINT', async () => { await agent.close(); process.exit(0); });
