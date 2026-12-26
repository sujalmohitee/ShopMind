// End-to-end agent eval: did the agent call the right tools, and does the answer contain the right facts?
//   npm run eval:agent                          -> offline, rule-based stand-in (checks the plumbing only)
//   ANTHROPIC_API_KEY=... npm run eval:agent    -> real model (this is the score that means something)
import fs from 'node:fs';
import { ShopAgent } from '../src/agent/agent.js';
import { createLLM } from '../src/agent/llm.js';

const cases = JSON.parse(fs.readFileSync(new URL('./agent.dataset.json', import.meta.url), 'utf8'));
const llm = createLLM();
const live = llm.constructor.name === 'AnthropicLLM';
const agent = await new ShopAgent(llm).connect();

let toolOk = 0, factOk = 0, allOk = 0, steps = 0, ms = 0;
const rows = [];
for (const c of cases) {
  const t0 = Date.now();
  const r = await agent.run(c.q);
  ms += Date.now() - t0; steps += r.steps;
  const called = new Set(r.trace.map((t) => t.tool));
  const answer = r.answer.toLowerCase();
  const tools = c.noTools ? called.size === 0 : c.tools.every((group) => group.some((t) => called.has(t)));
  const facts = c.expect.every((group) => group.some((s) => answer.includes(s.toLowerCase())));
  toolOk += tools; factOk += facts; allOk += tools && facts;
  rows.push(`| ${c.q} | ${tools ? 'pass' : 'FAIL'} | ${facts ? 'pass' : 'FAIL'} | ${[...called].join(', ') || '(none)'} |`);
}
await agent.close();

const n = cases.length, pct = (x) => Math.round((x / n) * 100) + '%';
const out = `# Agent eval\n\nModel: ${live ? llm.model : 'offline rule-based stand-in (NOT a real model; checks the plumbing only)'}\n\n` +
  `- Tool selection correct: ${pct(toolOk)} (${toolOk}/${n})\n- Answer contains expected facts: ${pct(factOk)} (${factOk}/${n})\n- Both: ${pct(allOk)} (${allOk}/${n})\n` +
  `- Average steps: ${(steps / n).toFixed(1)}, average latency: ${Math.round(ms / n)} ms\n\n| Question | Tools | Facts | Tools called |\n|---|---|---|---|\n${rows.join('\n')}\n`;
fs.writeFileSync(new URL(`./results-agent-${live ? 'live' : 'offline'}.md`, import.meta.url), out);
console.log(out);
process.exit(0);
