#!/usr/bin/env python3
"""Export the financial model (every sheet: formulas and values) to src/data/book.json for the in-browser engine.
Usage: python3 tools/export_book.py reference/ILC_Coffee_Cart_Financial_Model_v7.xlsx"""
import sys, json, datetime, pathlib, openpyxl
root = pathlib.Path(__file__).resolve().parent.parent
src = sys.argv[1] if len(sys.argv) > 1 else root / 'reference/ILC_Coffee_Cart_Financial_Model_v7.xlsx'
def norm(v):
    if isinstance(v, datetime.datetime): return (v - datetime.datetime(1899, 12, 30)).total_seconds() / 86400
    if isinstance(v, datetime.date): return (datetime.datetime.combine(v, datetime.time()) - datetime.datetime(1899, 12, 30)).days
    if isinstance(v, datetime.time): return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
    if isinstance(v, datetime.timedelta): return v.total_seconds() / 86400
    return v if isinstance(v, (int, float, str, bool)) or v is None else str(v)
wb = openpyxl.load_workbook(src, data_only=False)
book = {ws.title: [[(lambda v: v.replace('_xlfn.', '') if isinstance(v, str) and v.startswith('=') else norm(v))(ws.cell(r, c).value)
                    for c in range(1, ws.max_column + 1)] for r in range(1, ws.max_row + 1)] for ws in wb.worksheets}
(root / 'src/data/book.json').write_text(json.dumps(book), encoding='utf-8')
print('Wrote src/data/book.json:', sum(1 for s in book.values() for row in s for v in row if isinstance(v, str) and v.startswith('=')), 'formulas')
