import { config } from '../config.js';

/** Real model through the Anthropic Messages API (tool use). Needs ANTHROPIC_API_KEY. */
export class AnthropicLLM {
  constructor({ key = config.anthropicKey, model = config.model } = {}) { this.key = key; this.model = model; }

  async complete({ system, messages, tools }) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': this.key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: this.model, max_tokens: 1024, system, tools, messages }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(`Anthropic API error ${res.status}: ${body.error?.message || JSON.stringify(body)}`);
    return { content: body.content, stop_reason: body.stop_reason };
  }
}

/**
 * Rule-based stand-in for a model, used for offline demos and for tests.
 * It is NOT an LLM: it picks tools with keyword rules and writes answers from the tool output.
 * It exists so the MCP + agent loop + eval harness can be checked without an API key.
 */
export class MockLLM {
  async complete({ messages }) {
    const last = messages[messages.length - 1];
    if (Array.isArray(last.content)) return this.#answer(messages);
    return this.#plan(last.content);
  }

  #plan(q) {
    const text = q.toLowerCase();
    const calls = [];
    const use = (name, input) => calls.push({ type: 'tool_use', id: `mock_${calls.length}`, name, input });
    const order = q.match(/ORD-\d{3,8}/i);
    const product = text.match(/keyboard|mouse|usb-?c hub|hub|headphone|speaker|laptop stand|stand/);
    if (order) use('get_order_status', { order_id: order[0] });
    if (/recommend|goes? (well )?with|pair|similar|go with/.test(text) && product) use('recommend_products', { product: product[0] });
    else if (product || /in stock|price|cost|how much|available|do you (have|sell)/.test(text)) {
      if (!/ethernet|battery|waterproof|compatible|dpi|fit|weigh|warranty|return/.test(text) || /stock|price|how much/.test(text)) use('search_products', { query: product ? product[0] : '' });
    }
    if (/return|refund|ship|deliver|warranty|pay|cash|cancel|address|invoice|gst|battery|ethernet|waterproof|compatible|dpi|inch|weigh|hours|upi|card|track/.test(text) || (product && !calls.length)) use('search_knowledge_base', { query: q });
    if (!calls.length) return { stop_reason: 'end_turn', content: [{ type: 'text', text: 'I can only help with Desk Supply products, orders and store policies.' }] };
    return { stop_reason: 'tool_use', content: calls };
  }

  #answer(messages) {
    const calls = new Map();
    for (const m of messages) if (m.role === 'assistant' && Array.isArray(m.content)) for (const b of m.content) if (b.type === 'tool_use') calls.set(b.id, b.name);
    const lines = [];
    for (const r of messages[messages.length - 1].content) {
      if (r.is_error) { lines.push(`I hit an error looking that up: ${r.content}`); continue; }
      const data = JSON.parse(r.content);
      switch (calls.get(r.tool_use_id)) {
        case 'search_products': case 'recommend_products':
          lines.push(...(Array.isArray(data) ? data : []).map((p) => `${p.name}: ₹${p.price_inr}, ${p.in_stock ? `in stock (${p.units_left} left)` : 'out of stock'}.`)); break;
        case 'get_product': lines.push(data.found === false ? "I couldn't find that product." : `${data.name}: ₹${data.price_inr}, ${data.in_stock ? 'in stock' : 'out of stock'}.`); break;
        case 'get_order_status':
          lines.push(data.found === false ? "I couldn't find an order with that id (not found)." :
            `Order ${data.id} is ${data.status}${data.courier ? ` with ${data.courier}` : ''}${data.eta ? `, arriving ${data.eta}` : ''}. Items: ${data.items.map((i) => `${i.qty} x ${i.name}`).join(', ')}.`); break;
        case 'search_knowledge_base':
          lines.push(...data.slice(0, 2).map((c) => `${c.text} [${c.id}]`)); break;
      }
    }
    return { stop_reason: 'end_turn', content: [{ type: 'text', text: lines.join('\n') || "I couldn't find anything for that." }] };
  }
}

export const createLLM = () => (config.anthropicKey ? new AnthropicLLM() : new MockLLM());
