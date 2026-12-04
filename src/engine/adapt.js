// Rewrites the few Excel functions HyperFormula lacks into exact equivalents it supports.
// AVERAGEIFS(avg, r1, c1, ...) -> SUMIFS(avg, r1, c1, ...)/COUNTIFS(r1, c1, ...)
// AVERAGEIF(r, c[, avg])       -> SUMIF(r, c, avg)/COUNTIF(r, c)
// RANK(x, ref[, order])        -> COUNTIF(ref, ">"&x)+1   (order 0 or omitted: largest = 1)
//                                 COUNTIF(ref, "<"&x)+1   (order non-zero: smallest = 1)
function adaptFormula(f) {
  if (typeof f !== 'string' || f[0] !== '=') return f;
  const split = s => { const out = []; let d = 0, q = false, cur = '';
    for (const ch of s) { if (ch === '"') q = !q; if (!q && (ch === '(' || ch === '{')) d++; if (!q && (ch === ')' || ch === '}')) d--; if (!q && d === 0 && ch === ',') { out.push(cur); cur = ''; } else cur += ch; }
    out.push(cur); return out.map(x => x.trim()); };
  const rewrite = (name, args) => {
    if (name === 'AVERAGEIFS') { const [avg, ...cr] = args; return `(SUMIFS(${avg},${cr.join(',')})/COUNTIFS(${cr.join(',')}))`; }
    if (name === 'AVERAGEIF') { const [r, c, avg] = args; return `(SUMIF(${r},${c},${avg || r})/COUNTIF(${r},${c}))`; }
    if (name === 'RANK') { const [x, ref, ord] = args; const asc = ord && !/^0+$/.test(ord); return `(COUNTIF(${ref},"${asc ? '<' : '>'}"&(${x}))+1)`; }
    return null;
  };
  let s = f, changed = true, guard = 0;
  while (changed && guard++ < 200) {
    changed = false;
    const m = /(^|[^A-Z0-9_.])(AVERAGEIFS|AVERAGEIF|RANK)\(/g; let hit;
    while ((hit = m.exec(s))) {
      const start = hit.index + hit[1].length, open = start + hit[2].length; let d = 0, q = false, i = open;
      for (; i < s.length; i++) { const ch = s[i]; if (ch === '"') q = !q; if (q) continue; if (ch === '(') d++; else if (ch === ')') { d--; if (d === 0) break; } }
      const inner = s.slice(open + 1, i), args = split(inner);
      if (args.some(a => /(^|[^A-Z0-9_.])(AVERAGEIFS|AVERAGEIF|RANK)\(/.test(a))) continue; // rewrite innermost first
      const rep = rewrite(hit[2], args); if (rep == null) continue;
      s = s.slice(0, start) + rep + s.slice(i + 1); changed = true; break;
    }
  }
  return s;
}
if (typeof module !== 'undefined') module.exports = { adaptFormula };
