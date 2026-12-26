// Splits a markdown document into chunks of at most `maxChars`, packing whole sections together.
// Every chunk keeps its document title and heading so the text makes sense on its own.
export function chunkDocument(docName, markdown, maxChars = 600) {
  const lines = markdown.split('\n');
  const title = (lines.find((l) => l.startsWith('# ')) || '# ' + docName).slice(2).trim();
  const blocks = [];
  let heading = title;
  let buf = [];
  const flush = () => {
    const body = buf.join(' ').trim();
    if (body) blocks.push({ heading, text: body });
    buf = [];
  };
  for (const line of lines) {
    if (line.startsWith('# ')) continue;
    if (line.startsWith('## ')) { flush(); heading = line.slice(3).trim(); continue; }
    if (line.trim()) buf.push(line.trim());
  }
  flush();

  const chunks = [];
  let cur = [];
  let len = 0;
  const emit = () => {
    if (!cur.length) return;
    const id = `${docName}#${chunks.length + 1}`;
    const heading = cur.map((b) => b.heading).join(' / ');
    const text = `${title}. ` + cur.map((b) => `${b.heading}: ${b.text}`).join(' ');
    chunks.push({ id, doc: docName, heading, text });
    cur = []; len = 0;
  };
  for (const b of blocks) {
    const size = b.heading.length + b.text.length + 4;
    if (cur.length && len + size > maxChars) emit();
    cur.push(b); len += size;
  }
  emit();
  return chunks;
}
