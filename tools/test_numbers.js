// Checks that the planner gives the same answers as the financial model (v7).
// Usage: node tools/test_numbers.js   (run from the repository root; needs Node.js 18+)
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const DATA = JSON.parse(read('src/data/mvp-footfall-and-presets.json'));
const MODEL = JSON.parse(read('src/data/model.json'));
const P = new Function(read('src/core/planner-core.js') + '\n; return { HOURS, DAYS, buildProfile, unitEconomics, hourly, dayResult, bestWindows };')();
const S = new Function(read('src/core/site-core.js') + '\n; return { mk, SCI };')();
const C = S.mk(MODEL);
const HF = require(path.join(root, 'src/vendor/hyperformula.full.min.js')); const { adaptFormula } = require(path.join(root, 'src/engine/adapt.js')); global.adaptFormula = adaptFormula;
const { makeEngine } = require(path.join(root, 'src/engine/engine.js')); const E = makeEngine(JSON.parse(read('src/data/book.json')), HF);
const EP = (v, sc) => E.plan(v, { worst: 0, base: 1, best: 2 }[sc]);   // v7: the year plan comes from the live workbook
let fails = 0;
const check = (name, got, want, tol = 0.6) => { const ok = Math.abs(got - want) <= tol; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}: ${got.toFixed(2)} (expected ${want})`); };
// selling day, typical weekday, 11am-3pm
const a = DATA.presets.base, prof = P.buildProfile(DATA.slots, a);
const fee = P.dayResult(P.hourly(prof, a, 'Typical weekday', 'supported', 'one'), a, 11, 15, 'supported', 'one');
const none = P.dayResult(P.hourly(prof, a, 'Typical weekday', 'none', 'one'), a, 11, 15, 'none', 'one');
check('Selling day cups, 11am-3pm (= model input H08, base)', fee.cups, MODEL.IN.H08[1], 0.05);
check('Selling day result with host fee', fee.result, 177.88);
check('Selling day result with no help', none.result, -154.62);
['worst', 'base', 'best'].forEach((sc, i) => {
  const v = { bk: C.P('Q01', sc), ba: C.P('Q02', sc), hs: C.P('Q03', sc), ss: C.P('Q04', sc), ps: C.P('Q05', sc), em: C.P('Q06', sc), g2: C.P('Q07', sc), g3: C.P('Q08', sc) };
  const p = EP(v, sc);
  p.yrs.forEach((y, n) => check(`Operating profit ${sc} Year ${n + 1} (= 3-year projection)`, y.profit, Math.round(MODEL.p1[i * 3 + n] * 100) / 100, 1));
});
const q = C.quoteCart({ tier: 'Standard', rate: 'Corporate', guests: 70, extraHours: 0, extraDrinks: 0, bsl: true, tasting: false, bags: 0, sleeves: false, travel: 0, lse: false, reclaim: true }, 'base');
check('Quote: Standard corporate + mini BSL', q.quote, 1000); check('Quote: price floor', q.floor, 322.98, 0.01);
const ss = C.quoteSS(15, 'base'); check('Sign & Sip contribution (15 people)', ss.quote - ss.floor, 244.49, 0.01);
const em = C.quoteMartini(40, 30, 'base'); check('Espresso martini contribution', em.quote - em.floor, 781.43, 0.01);
const ba = C.quoteBrand(4, 6.5, 240, 0.9, 'base'); check('Brand activation day rate', ba.quote, 909.0, 0.01);
const st = C.staffCost({ wage: 15.45, helperWage: 15.45, hoursB: 1500, hoursH: 495, freelance: false, ea: false, presenter: 19.81 });
check('Barista cost per hour', st.barista.perHour, 19.81, 0.01); check('Helper cost per hour', st.helper.perHour, 17.31, 0.01);
check('Launch cash, machine on loan (base)', C.startup('Free-on-loan', 'base', 0).launch, MODEL.launch[1], 0.01);

// --- linked staff costs (Staff page settings flow into every tool) ---
const vols = sc => ({ bk: C.P('Q01', sc), ba: C.P('Q02', sc), hs: C.P('Q03', sc), ss: C.P('Q04', sc), ps: C.P('Q05', sc), em: C.P('Q06', sc), g2: C.P('Q07', sc), g3: C.P('Q08', sc) });
const qOpt = { tier: 'Standard', rate: 'Corporate', guests: 70, extraHours: 0, extraDrinks: 0, bsl: true, tasting: false, bags: 0, sleeves: false, travel: 0, lse: false, reclaim: true };
for (const sc of ['worst', 'base', 'best']) {
  const before = C.plan(vols(sc), sc), q0 = C.quoteCart(qOpt, sc);
  MODEL.staffOv = { teamA: C.T3(MODEL.teamA, sc), teamB: C.T3(MODEL.teamB, sc), bar: C.P('S02', sc) };
  const after = C.plan(vols(sc), sc), q1 = C.quoteCart(qOpt, sc);
  MODEL.staffOv = null;
  check(`same-as-model staff setting keeps ${sc} Year-3 profit`, after.yrs[2].profit, before.yrs[2].profit, 0.01);
  check(`same-as-model staff setting keeps ${sc} break-even`, after.breakEven, before.breakEven, 0.0001);
  check(`same-as-model staff setting keeps ${sc} quote cost`, q1.floor, q0.floor, 0.01);
}
{
  const sc = 'base', b0 = C.plan(vols(sc), sc), dT = { fee: 350, minimum: 0, share: 0, rent: 0, guests: 80, free: 0, paid: 6, team: 'b', transport: 50 }, d0 = C.deal(dT, sc).result;
  MODEL.staffOv = { teamA: 0.9 * C.T3(MODEL.teamA, sc), teamB: 0.9 * C.T3(MODEL.teamB, sc), bar: 0.9 * C.P('S02', sc) };
  const b1 = C.plan(vols(sc), sc), d1 = C.deal(dT, sc).result;
  MODEL.staffOv = null;
  check('10% lower pay cuts Year-1 staff cost by 10%', b1.yrs[0].staff / b0.yrs[0].staff, 0.9, 0.0005);
  check('10% lower pay raises Year-1 profit (gain > 0)', b1.yrs[0].profit - b0.yrs[0].profit > 0 ? 1 : 0, 1, 0);
  check('10% lower pay lowers break-even (gain > 0)', b0.breakEven - b1.breakEven > 0 ? 1 : 0, 1, 0);
  check('10% lower pay adds 10% of staff cost to a hosted day', d1 - d0, 0.1 * 6 * C.T3(MODEL.teamB, sc), 0.01);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nAll checks passed'); process.exit(fails ? 1 : 0);
