#!/usr/bin/env python3
"""Rebuild index.html (the published site) from the files in src/.
Usage: python3 tools/build.py        (run from the repository root)"""
import base64, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
src = root / 'src'
r = lambda p: (src / p).read_text(encoding='utf-8')
logo = base64.b64encode((src / 'assets/ilc-logo.png').read_bytes()).decode()
html = (r('index.template.html')
        .replace('{{STYLES}}', r('styles.css').replace('{{LOGO_BASE64}}', logo))
        .replace('{{DATA}}', r('data/mvp-footfall-and-presets.json'))
        .replace('{{BOOK}}', r('data/book.json'))
        .replace('{{ADAPT}}', r('engine/adapt.js'))
        .replace('{{ENGINE}}', r('engine/engine.js'))
        .replace('{{PLANNER_CORE}}', r('core/planner-core.js'))
        .replace('{{SITE_CORE}}', r('core/site-core.js'))
        .replace('{{APP_JS}}', r('app.js'))
        .replace('{{XLSX_B64}}', base64.b64encode((root / 'reference/ILC_Coffee_Cart_Financial_Model_v7.xlsx').read_bytes()).decode())
        .replace('{{HF}}', r('vendor/hyperformula.full.min.js'))
        .replace('{{JSZIP}}', r('vendor/jszip.min.js'))
        .replace('{{CLOUD_CONFIG}}', r('cloud-config.json').strip()))
import datetime
html = html.replace('{{BUILD}}', datetime.datetime.now().strftime('%-d %b %Y, %H:%M'))
(root / 'index.html').write_text(html, encoding='utf-8')
print(f'Built index.html ({len(html):,} characters)')
