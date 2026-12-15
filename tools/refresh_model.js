// Regenerates src/data/model.json and the selling-day presets from the workbook itself (src/data/book.json), using the same engine as the site.
// Usage: python3 tools/export_book.py <model.xlsx> && node tools/refresh_model.js
const fs = require('fs'), path = require('path'), root = path.resolve(__dirname, '..');
const HF = require(path.join(root, 'src/vendor/hyperformula.full.min.js'));
const { adaptFormula } = require(path.join(root, 'src/engine/adapt.js')); global.adaptFormula = adaptFormula;
const { makeEngine } = require(path.join(root, 'src/engine/engine.js'));
const E = makeEngine(JSON.parse(fs.readFileSync(path.join(root, 'src/data/book.json'), 'utf8')), HF);
const M = E.buildModel(); fs.writeFileSync(path.join(root, 'src/data/model.json'), JSON.stringify(M));
const dp = path.join(root, 'src/data/mvp-footfall-and-presets.json'), D = JSON.parse(fs.readFileSync(dp, 'utf8')); D.presets = E.buildPresets(M); fs.writeFileSync(dp, JSON.stringify(D));
console.log('Wrote model.json and presets: Base operating profit', M.p1.slice(3, 6).map(Math.round).join(' / '));
