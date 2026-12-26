import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

export const SYSTEM_PROMPT = `You are the shopping assistant for Desk Supply, an online store for computer and audio accessories.
Rules:
- Answer only from tool results. Never invent prices, stock, order details or policies.
- For stock, prices and products use the product tools. For policies and product specs use search_knowledge_base and cite passage ids like [shipping#1].
- For order questions you need an order id (ORD-1234). Ask for it if the user did not give one.
- If a tool returns nothing useful, say you could not find it. Do not guess.
- You can look things up but you cannot place, change or cancel orders. Point the user to My Orders for that.
- If the question is not about the store, politely say you can only help with Desk Supply.
- Keep answers short and in plain language.`;

const SERVER_PATH = fileURLToPath(new URL('../mcp/server.js', import.meta.url));

export class ShopAgent {
  constructor(llm, { maxSteps = 6 } = {}) { this.llm = llm; this.maxSteps = maxSteps; }

  /** Starts the MCP server as a child process and discovers its tools. */
  async connect(env = {}) {
    this.client = new Client({ name: 'shopmind-agent', version: '1.0.0' });
    await this.client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER_PATH], env: { ...process.env, ...env } }));
    const { tools } = await this.client.listTools();
    this.tools = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    return this;
  }

  async close() { await this.client?.close(); }

  async run(question, history = []) {
    const messages = [...history, { role: 'user', content: question }];
    const trace = [];
    for (let step = 1; step <= this.maxSteps; step++) {
      const res = await this.llm.complete({ system: SYSTEM_PROMPT, messages, tools: this.tools });
      messages.push({ role: 'assistant', content: res.content });
      const calls = res.content.filter((b) => b.type === 'tool_use');
      if (!calls.length) {
        return { answer: res.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim(), trace, steps: step };
      }
      const results = [];
      for (const call of calls) {
        let text; let isError = false;
        try {
          const r = await this.client.callTool({ name: call.name, arguments: call.input });
          text = r.content.map((c) => c.text).join('\n'); isError = !!r.isError;
        } catch (e) { text = e.message; isError = true; }
        trace.push({ tool: call.name, input: call.input, output: text.slice(0, 400), isError });
        results.push({ type: 'tool_result', tool_use_id: call.id, content: text.slice(0, 6000), is_error: isError });
      }
      messages.push({ role: 'user', content: results });
    }
    return { answer: 'Sorry, I could not finish that request. Please try rephrasing it.', trace, steps: this.maxSteps };
  }
}
