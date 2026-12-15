// Proves the website runs the v7 financial model itself.
// 1) The site's data rebuilt live from the spreadsheet engine equals src/data/model.json.
// 2) The year plan the site shows equals the workbook's own 3-year projection, in every scenario.
// 3) Plans with edited volumes match the projection after the same edit, and leave the inputs as they were.
// 4) Inputs are read from their master rows (not the key-driver mirrors), and the business model switch gives the model's figures.
// Usage: node tools/test_engine.js   (from the repository root; Node.js 18+; no install needed)
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..'), read = p => fs.readFileSync(path.join(root, p), 'utf8');
const HF = require(path.join(root, 'src/vendor/hyperformula.full.min.js'));
const { adaptFormula } = require(path.join(root, 'src/engine/adapt.js')); global.adaptFormula = adaptFormula;
const { makeEngine } = require(path.join(root, 'src/engine/engine.js'));
const E = makeEngine(JSON.parse(read('src/data/book.json')), HF), MODEL0 = JSON.parse(read('src/data/model.json'));
let fails = 0; const say = (ok, msg) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); };
let n = 0, bad = 0; const cmp = (a, b) => { if (typeof b === 'number') { n++; if (!(typeof a === 'number' && Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)))) bad++; }
  else if (Array.isArray(b)) b.forEach((x, i) => cmp(a && a[i], x)); else if (b && typeof b === 'object') Object.keys(b).forEach(k => cmp(a && a[k], b[k])); else { n++; if (String(a) !== String(b)) bad++; } };
cmp(E.buildModel(), MODEL0); say(bad === 0, `live engine reproduces the site data: ${n - bad} of ${n} values identical`);
const pj = '3-year projection', proj = (lab, i, y) => E.cell(pj, E.find(pj, lab), 3 + i * 3 + y);
const QID = ['Q01', 'Q02', 'Q03', 'Q04', 'Q05', 'Q06', 'Q07', 'Q08'], VK = ['bk', 'ba', 'hs', 'ss', 'ps', 'em', 'g2', 'g3'];
const vols = i => Object.fromEntries(VK.map((k, j) => [k, E.get(QID[j], i)]));
const gap = (p, i) => Math.max(...[0, 1, 2].map(y => Math.max(Math.abs(p.yrs[y].profit - proj('OPERATING PROFIT', i, y)), Math.abs(p.yrs[y].rev - proj('TOTAL REVENUE', i, y)))));
['Cautious', 'Expected', 'Optimistic'].forEach((nm, i) => { const p = E.plan(vols(i), i); say(gap(p, i) < 0.01, `${nm}: the site's plan equals the 3-year projection (Year 1 £${Math.round(p.yrs[0].profit).toLocaleString('en-GB')}, Year 3 £${Math.round(p.yrs[2].profit).toLocaleString('en-GB')})`); });
const base0 = [0, 1, 2].map(y => proj('OPERATING PROFIT', 1, y));
for (const [lab, edits] of [['30 booked events', { bk: 30 }], ['4 hosted days fewer', { hs: E.get('Q03', 1) - 4 }], ['all together', { bk: 30, ss: 9, g2: 0.3 }]]) {
  const temp = E.plan({ ...vols(1), ...edits }, 1), still = [0, 1, 2].map(y => proj('OPERATING PROFIT', 1, y));
  Object.entries(edits).forEach(([k, v]) => E.set(QID[VK.indexOf(k)], 1, v)); const real = E.plan(vols(1), 1), g = gap(real, 1);
  say(g < 0.01 && Math.abs(temp.yrs[2].profit - real.yrs[2].profit) < 0.01 && still.every((x, y) => Math.abs(x - base0[y]) < 1e-6),
      `${lab}: plan equals the spreadsheet after the same edit, and inputs were restored (Year 1 £${Math.round(real.yrs[0].profit).toLocaleString('en-GB')})`);
  E.resetAll();
}
const keyIds = ['Q05', 'Q06', 'S09', 'R11', 'E05', 'T25'];
say(keyIds.every(id => E.byId[id] && E.byId[id].row > 32), `inputs are read from their master rows, not the key-driver block (${keyIds.map(id => id + ' row ' + E.byId[id].row).join(', ')})`);
E.set('BM01', 1, 'Focused'); const f = E.plan(vols(1), 1);
say([2055, 5971, 11506].every((x, y) => Math.abs(f.yrs[y].profit - x) < 1), `Focused model: Expected profit £${f.yrs.map(y => Math.round(y.profit).toLocaleString('en-GB')).join(' / ')} (model: £2,055 / £5,971 / £11,506)`);
E.resetAll(); const b = E.plan(vols(1), 1);
say(Math.abs(b.yrs[0].profit - 8596) < 1, `back to Full: Expected Year-1 profit £${Math.round(b.yrs[0].profit).toLocaleString('en-GB')} (model: £8,596)`);
console.log(fails ? `\n${fails} check(s) failed` : '\nAll engine checks passed'); process.exit(fails ? 1 : 0);
