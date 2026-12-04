// Runs the whole financial model (every sheet and formula) in the browser with HyperFormula,
// lets the site read and change its inputs, and rebuilds the site's model data from live cells.
function makeEngine(book, HFlib) {
  const HF = HFlib.HyperFormula || HFlib;
  const adapted = {}; for (const [n, rows] of Object.entries(book)) adapted[n] = rows.map(r => r.map(adaptFormula));
  const hf = HF.buildFromSheets(adapted, { licenseKey: 'gpl-v3', useArrayArithmetic: true });
  const sid = {}; Object.keys(book).forEach(n => { sid[n] = hf.getSheetId(n); });
  for (const need of ['Inputs', 'Unit economics', '3-year projection', 'Staffing', 'Funding model', 'Cost per drink', 'Equipment options', 'Loyalty & signing'])
    if (sid[need] === undefined) throw new Error(`This file is missing the "${need}" sheet, so it is not the ILC financial model.`);
  const v = (s, r, c) => { const x = hf.getCellValue({ sheet: sid[s], row: r - 1, col: c - 1 }); return (x !== null && typeof x === 'object') ? null : x; };
  const rnd = x => typeof x === 'number' ? Math.round(x * 1e6) / 1e6 : x;
  const rowCount = s => book[s].length, fcache = {};
  const find = (s, label, col = 1) => { const k = s + '|' + label + '|' + col; if (fcache[k]) return fcache[k];
    for (let r = 1; r <= rowCount(s); r++) { const x = v(s, r, col); if (typeof x === 'string' && x.trim().startsWith(label)) return (fcache[k] = r); }
    throw new Error(`Label not found on "${s}": ${label}`); };
  const tri = (s, row, round6 = true, cols = [3, 4, 5]) => cols.map(c => round6 ? rnd(v(s, row, c)) : v(s, row, c));
  // ---- inputs: first row of each ID from row 28 (the master rows); columns E/F/G = Worst/Base/Best
  const INPUTS = [], byId = {}, isF = x => typeof x === 'string' && x[0] === '=';
  for (let r = 28; r <= rowCount('Inputs'); r++) {
    const raw = book.Inputs[r - 1] || [], id = raw[0];
    if (id && !byId[id] && raw[7] !== null && raw[7] !== undefined && raw[7] !== '') {
      const rec = { id: String(id), row: r, cat: raw[1] || '', name: raw[2] || '', unit: raw[3] || '', type: raw[7] || '', why: raw[9] || '', src: raw[10] || '',
        editable: [4, 5, 6].map(c => !isF(raw[c])), orig: [4, 5, 6].map(c => v('Inputs', r, c + 1)) };
      INPUTS.push(rec); byId[rec.id] = rec;
    }
  }
  const changes = {};
  const key = (id, i) => id + '|' + i;
  function get(id, i) { const r = byId[id]; return r ? v('Inputs', r.row, 5 + i) : undefined; }
  function set(id, i, value) {
    const r = byId[id]; if (!r) throw new Error('Unknown input ' + id); if (!r.editable[i]) throw new Error(id + ' is calculated by the model');
    hf.setCellContents({ sheet: sid.Inputs, row: r.row - 1, col: 4 + i }, [[value]]);
    const same = typeof value === 'number' && typeof r.orig[i] === 'number' ? Math.abs(value - r.orig[i]) < 1e-12 : String(value) === String(r.orig[i]);
    if (same) delete changes[key(id, i)]; else changes[key(id, i)] = { id, i, from: r.orig[i], to: value };
  }
  function reset(id, i) { const r = byId[id]; if (r && r.editable[i]) set(id, i, r.orig[i]); }
  function resetAll() { Object.values(changes).forEach(c => reset(c.id, c.i)); }
  // ---- the site's model data, built from live cells (port of tools/refresh_data.py)
  function buildModel() {
    const IN = {}; INPUTS.forEach(r => { IN[r.id] = [0, 1, 2].map(i => rnd(v('Inputs', r.row, 5 + i))); });
    const UE = {};
    [['bk', 8], ['ba', 17], ['hs', 26], ['ss', 35], ['ps', 44], ['em', 53]].forEach(([n, r0]) => { UE[n] = {}; ['rev', 'staff', 'drinks', 'other', 'con', 'ph', 'dh', 'dr'].forEach((k, i) => { UE[n][k] = tri('Unit economics', r0 + i); }); });
    const fx = find('Unit economics', 'Fixed cash costs excl. coordinator');
    UE.fix = tri('Unit economics', fx); UE.coord = tri('Unit economics', fx + 1); UE.dep = tri('Unit economics', fx + 2);
    const pj = '3-year projection', prow = l => find(pj, l), row9 = (l) => [3, 4, 5, 6, 7, 8, 9, 10, 11].map(c => v(pj, prow(l), c));
    const rule = l => v('Staffing', find('Staffing', l), 2), eq = l => tri('Equipment options', find('Equipment options', l));
    const s0 = find('Funding model', "ILC's own cash");
    return { IN, UE,
      loyx: [3, 6, 9].map(c => v(pj, prow('Year-1 launch incentives'), c)), oneoff: [3, 6, 9].map(c => v(pj, prow('One-off launch items'), c)),
      taxr: v(pj, prow('Corporation tax rate'), 3), p1: row9('OPERATING PROFIT'), dh: row9('Deaf work hours'), rev: row9('TOTAL REVENUE'),
      wu_rev: tri('Cost per drink', find('Cost per drink', 'Average walk-up revenue ex VAT')), wu_card: tri('Cost per drink', find('Cost per drink', 'Card fee per drink')),
      loy: tri('Loyalty & signing', find('Loyalty & signing', 'Ongoing loyalty cost')),
      teamA: tri('Staffing', find('Staffing', '(a) Two baristas')), teamB: tri('Staffing', find('Staffing', '(b) Deaf barista')), teamC: tri('Staffing', find('Staffing', '(c) Barista + helper')),
      rules: { hol: rule('Holiday accrual'), niRate: rule('Employer National Insurance rate'), niThr: rule('Employer NI threshold'), pen: rule('Employer pension minimum'),
        penLo: rule('Pension qualifying earnings: lower'), penHi: rule('Pension qualifying earnings: upper'), aeTrig: rule('Auto-enrolment trigger'),
        hrsB: rule('Hours worked a year by a part-time cart barista'), hrsH: rule('Hours worked a year by a student helper') },
      equip: { buyUp: eq('Buy: upfront kit'), buyWo: eq('Buy: annual write-off'), leaseUp: eq('Lease: upfront'), leaseWo: eq('Lease: annual write-off'), leaseYr: eq('Lease: machine lease a year'),
        folUp: eq('Free-on-loan: upfront'), folWo: eq('Free-on-loan: annual write-off'), folYr: eq('Free-on-loan: package a year'),
        cost3buy: eq('3-year cost: buy'), cost3lease: eq('3-year cost: lease'), cost3fol: eq('3-year cost: free-on-loan') },
      launch: tri('Funding model', find('Funding model', 'Launch cash before trading')), fundNeedBase: v('Funding model', find('Funding model', 'Peak funding need'), 4), ue_launch: {},
      launchParts: { stock: tri('Unit economics', find('Unit economics', 'Opening stock'), false), prepaid: tri('Unit economics', find('Unit economics', 'First-year insurance and hygiene'), false),
        oneoff: tri('Unit economics', find('Unit economics', 'One-off launch items'), false) },
      sources: Array.from({ length: 9 }, (_, j) => [v('Funding model', s0 + j, 1), v('Funding model', s0 + j, 3), v('Funding model', s0 + j, 4), v('Funding model', s0 + j, 5)]),
      staffOv: null };
  }
  function buildPresets(M) {
    const P = (k, i) => Math.round(+M.IN[k][i] * 1e6) / 1e6, bsh = tri('Cost per drink', find('Cost per drink', 'Share of drinks priced as black'), false), out = {};
    ['worst', 'base', 'best'].forEach((name, i) => { out[name] = { cPast: P('FC01', i), cOut: P('FC02', i), cIn: P('FC03', i), f8: P('FC04', i), f9: P('FC05', i), cap1: P('D06', i), cap2: P('D06b', i),
      cupCost: P('C09', i), teamB: rnd(+M.teamB[i]), teamA: rnd(+M.teamA[i]), transport: P('T25', i), setup: Math.round((P('H07', i) - P('H06', i)) * 100) / 100,
      fee: P('H01', i), termShare: P('H10', i), termDisc: P('H09', i), minSpend: P('H02', i), sponsorPrice: P('H03', i), sponsorFee: P('H04', i), uplift: P('H05', i),
      commission: P('H14', i), rent: P('H15', i), utilities: P('H16', i), pitch: P('H17', i), priceMilk: P('P01', i), priceBlack: P('P01b', i),
      blackShare: rnd(+bsh[i]), vat: P('P03', i), cardPct: P('F01', i), cardFixed: P('F02', i), stamps: P('L01', i), redeem: P('L06', i), pif: P('L08', i) }; });
    return out;
  }
  // the monthly cash flow and the statements follow the scenario chosen on Inputs!F3: switch it, read, switch back
  function withScenario(i, fn) { const at = { sheet: sid.Inputs, row: 2, col: 5 }, was = v('Inputs', 3, 6);
    hf.setCellContents(at, [[['Worst', 'Base', 'Best'][i]]]); try { return fn(); } finally { hf.setCellContents(at, [[was]]); } }
  return { hf, INPUTS, byId, get, set, reset, resetAll, changes: () => Object.values(changes), buildModel, buildPresets, cell: v, find, withScenario };
}
if (typeof module !== 'undefined') module.exports = { makeEngine };
