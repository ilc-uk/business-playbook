#!/usr/bin/env python3
"""Rebuild src/data/*.json from the financial model and the MVP export.

Usage (from the repository root):
  pip install openpyxl
  python3 tools/refresh_data.py reference/ILC_Coffee_Cart_Financial_Model_v7.xlsx reference/ilc-mvp-export-corrected-2026-12-03.xlsx
  python3 tools/build.py && node tools/test_numbers.js

IMPORTANT: open the model in Excel or LibreOffice and SAVE it first, so every formula has a cached value.
Rows are found by their labels where possible; fixed row numbers (marked FIXED) assume the v5 layout.
"""
import json, sys, pathlib
import openpyxl
root = pathlib.Path(__file__).resolve().parent.parent
model_path, mvp_path = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(model_path, data_only=True)
def rnd(v): return round(v, 6) if isinstance(v, float) else v
def find(sheet, label, col=1):
    ws = wb[sheet]
    for r in range(1, ws.max_row + 1):
        v = ws.cell(r, col).value
        if isinstance(v, str) and v.strip().startswith(label): return r
    raise SystemExit(f'Label not found on {sheet}: {label}')
def tri(sheet, row, cols=(3, 4, 5), round6=True):
    ws = wb[sheet]; return [rnd(ws.cell(row, c).value) if round6 else ws.cell(row, c).value for c in cols]
# ---- Inputs: every ID with Worst / Base / Best (columns E, F, G)
inp = wb['Inputs']; IN = {}
for r in range(28, inp.max_row + 1):
    k = inp.cell(r, 1).value
    if k and k not in IN and inp.cell(r, 8).value is not None:
        IN[k] = [rnd(inp.cell(r, c).value) for c in (5, 6, 7)]
if hasattr(IN.get('Q10', [None])[0], 'isoformat'): IN['Q10'] = [str(x) for x in IN['Q10']]
# ---- Unit economics per stream (FIXED: blocks of 9 rows starting at 8)
UE = {}
for name, r0 in [('bk', 8), ('ba', 17), ('hs', 26), ('ss', 35), ('ps', 44), ('em', 53)]:
    UE[name] = {k: tri('Unit economics', r0 + i) for i, k in enumerate(['rev', 'staff', 'drinks', 'other', 'con', 'ph', 'dh', 'dr'])}
fx = find('Unit economics', 'Fixed cash costs excl. coordinator')
UE['fix'] = tri('Unit economics', fx); UE['coord'] = tri('Unit economics', fx + 1); UE['dep'] = tri('Unit economics', fx + 2)
pj = wb['3-year projection']
prow = lambda lab: find('3-year projection', lab)
cpd_rev = find('Cost per drink', 'Average walk-up revenue ex VAT'); cpd_card = find('Cost per drink', 'Card fee per drink')
st = wb['Staffing']; rule = lambda lab: st.cell(find('Staffing', lab), 2).value
eq = lambda lab: tri('Equipment options', find('Equipment options', lab))
M = {'IN': IN, 'UE': UE,
     'loyx': [pj.cell(prow('Year-1 launch incentives'), c).value for c in (3, 6, 9)],
     'oneoff': [pj.cell(prow('One-off launch items'), c).value for c in (3, 6, 9)],
     'taxr': pj.cell(prow('Corporation tax rate'), 3).value,
     'p1': [pj.cell(prow('OPERATING PROFIT'), c).value for c in range(3, 12)],
     'dh': [pj.cell(prow('Deaf work hours'), c).value for c in range(3, 12)],
     'rev': [pj.cell(prow('TOTAL REVENUE'), c).value for c in range(3, 12)],
     'wu_rev': tri('Cost per drink', cpd_rev), 'wu_card': tri('Cost per drink', cpd_card),
     'loy': tri('Loyalty & signing', find('Loyalty & signing', 'Ongoing loyalty cost')),
     'teamA': tri('Staffing', find('Staffing', '(a) Two baristas')), 'teamB': tri('Staffing', find('Staffing', '(b) Deaf barista')), 'teamC': tri('Staffing', find('Staffing', '(c) Barista + helper')),
     'rules': {'hol': rule('Holiday accrual'), 'niRate': rule('Employer National Insurance rate'), 'niThr': rule('Employer NI threshold'), 'pen': rule('Employer pension minimum'),
               'penLo': rule('Pension qualifying earnings: lower'), 'penHi': rule('Pension qualifying earnings: upper'), 'aeTrig': rule('Auto-enrolment trigger'),
               'hrsB': rule('Hours worked a year by a part-time cart barista'), 'hrsH': rule('Hours worked a year by a student helper')},
     'equip': {'buyUp': eq('Buy: upfront kit'), 'buyWo': eq('Buy: annual write-off'), 'leaseUp': eq('Lease: upfront'), 'leaseWo': eq('Lease: annual write-off'), 'leaseYr': eq('Lease: machine lease a year'),
               'folUp': eq('Free-on-loan: upfront'), 'folWo': eq('Free-on-loan: annual write-off'), 'folYr': eq('Free-on-loan: package a year'),
               'cost3buy': eq('3-year cost: buy'), 'cost3lease': eq('3-year cost: lease'), 'cost3fol': eq('3-year cost: free-on-loan')},
     'launch': tri('Funding model', find('Funding model', 'Launch cash before trading')),
     'fundNeedBase': wb['Funding model'].cell(find('Funding model', 'Peak funding need'), 4).value,
     'ue_launch': {}}
M['launchParts'] = {'stock': tri('Unit economics', find('Unit economics', 'Opening stock'), round6=False), 'prepaid': tri('Unit economics', find('Unit economics', 'First-year insurance and hygiene'), round6=False),
                    'oneoff': tri('Unit economics', find('Unit economics', 'One-off launch items'), round6=False)}
fm = wb['Funding model']; s0 = find('Funding model', "ILC's own cash")
M['sources'] = [[fm.cell(r, 1).value] + [fm.cell(r, c).value for c in (3, 4, 5)] for r in range(s0, s0 + 9)]
for k in ('wu_rev', 'wu_card', 'loy', 'teamA', 'teamB', 'teamC', 'launch'): M[k] = tri(*{'wu_rev': ('Cost per drink', cpd_rev), 'wu_card': ('Cost per drink', cpd_card), 'loy': ('Loyalty & signing', find('Loyalty & signing', 'Ongoing loyalty cost')), 'teamA': ('Staffing', find('Staffing', '(a) Two baristas')), 'teamB': ('Staffing', find('Staffing', '(b) Deaf barista')), 'teamC': ('Staffing', find('Staffing', '(c) Barista + helper')), 'launch': ('Funding model', find('Funding model', 'Launch cash before trading'))}[k], round6=False)
(root / 'src/data/model.json').write_text(json.dumps(M, default=str), encoding='utf-8')
# ---- MVP footfall slots + selling-day presets
mv = openpyxl.load_workbook(mvp_path, data_only=True)['Footfall slots']
hdr = [c.value for c in mv[1]]; ix = {h: i for i, h in enumerate(hdr)}
slots = [{'id': row[ix['Schedule ID']], 'day': row[ix['Day']], 'date': str(row[ix['Date']]), 'start': str(row[ix['Start']])[:5], 'mins': int(row[ix['Counted minutes']]),
          'inn': int(row[ix['Went in']]), 'out': int(row[ix['Came out']]), 'past': int(row[ix['Walked past']])} for row in mv.iter_rows(min_row=2, values_only=True) if row[0]]
P = lambda k, i: round(float(IN[k][i]), 6)
bsh = tri('Cost per drink', find('Cost per drink', 'Share of drinks priced as black'), round6=False)
presets = {}
for i, name in enumerate(['worst', 'base', 'best']):
    presets[name] = {'cPast': P('FC01', i), 'cOut': P('FC02', i), 'cIn': P('FC03', i), 'f8': P('FC04', i), 'f9': P('FC05', i), 'cap1': P('D06', i), 'cap2': P('D06b', i),
        'cupCost': P('C09', i), 'teamB': round(float(M['teamB'][i]), 6), 'teamA': round(float(M['teamA'][i]), 6), 'transport': P('T25', i), 'setup': round(P('H07', i) - P('H06', i), 2),
        'fee': P('H01', i), 'termShare': P('H10', i), 'termDisc': P('H09', i), 'minSpend': P('H02', i), 'sponsorPrice': P('H03', i), 'sponsorFee': P('H04', i), 'uplift': P('H05', i),
        'commission': P('H14', i), 'rent': P('H15', i), 'utilities': P('H16', i), 'pitch': P('H17', i), 'priceMilk': P('P01', i), 'priceBlack': P('P01b', i),
        'blackShare': round(float(bsh[i]), 6), 'vat': P('P03', i), 'cardPct': P('F01', i), 'cardFixed': P('F02', i), 'stamps': P('L01', i), 'redeem': P('L06', i), 'pif': P('L08', i)}
(root / 'src/data/mvp-footfall-and-presets.json').write_text(json.dumps({'slots': slots, 'presets': presets}), encoding='utf-8')
print('Wrote src/data/model.json and src/data/mvp-footfall-and-presets.json')
