// Shared by BM25 and the local embedder. Lowercase, split, drop filler words, light stemming.
const STOP = new Set(('a an the is are was be to of in on for and or do does can i my me you your it this that ' +
  'with at by from as if how what when which who will would should there any have has had so than then get').split(' '));

function stem(w) {
  if (w.length <= 3) return w;
  if (w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  for (const suf of ['ing', 'ed']) {
    if (w.length > 4 && w.endsWith(suf)) {
      w = w.slice(0, -suf.length);
      if (/([^aeiou])\1$/.test(w)) w = w.slice(0, -1); // shipping -> shipp -> ship
      break;
    }
  }
  return w;
}

export function terms(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter((w) => !STOP.has(w)).map(stem);
}
