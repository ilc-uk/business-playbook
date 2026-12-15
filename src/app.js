
const GBP = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const money = v => (v < -0.5 ? '−' : '') + GBP.format(Math.abs(Math.round(v)));
const signed = v => (v > 0.5 ? '+' : '') + money(v);
const t12 = h => { const x = ((h + 11) % 12) + 1; return x + (h < 12 || h === 24 ? 'am' : 'pm'); };
const $ = id => document.getElementById(id);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const oneIn = s => (s > 0 ? Math.max(1, Math.round(1 / s)) : '—');

const DAYLAB = { 'Typical weekday': 'Typical day', Monday: 'Monday', Tuesday: 'Tuesday', Wednesday: 'Wednesday', Thursday: 'Thursday', Friday: 'Friday' };
const DEALS = [
  { v: 'supported', t: 'Host pays a fee', short: 'with the host paying a fee' },
  { v: 'minimum', t: 'Host guarantees sales', short: 'with the host guaranteeing sales' },
  { v: 'sponsored', t: 'Sponsor makes coffee £2', short: 'with a sponsor making coffee £2' },
  { v: 'none', t: 'No help: sales only', short: 'with no help from a host' }
];
const LENS = [2, 3, 4, 5, 6, 'best'];
const QUICK = [['Morning', 9, 13], ['Lunchtime', 11, 15], ['Afternoon', 13, 17], ['All day', 8, 18]];
const ADV = [
  ['Team', 'special'],
  ['Prices (with VAT)', [['priceMilk', 'Coffee with milk (£)', 1, .05], ['priceBlack', 'Black coffee or tea (£)', 1, .05]]],
  ['Who buys (% of people)', [['cPast', 'Walking past (%)', 100, .05], ['cOut', 'Leaving the library (%)', 100, .05], ['cIn', 'Going into the library (%)', 100, .05]]],
  ['Costs', [['cupCost', 'Coffee, milk and cup per drink (£)', 1, .01], ['teamB', 'Barista + helper per hour (£)', 1, .5], ['teamA', 'Two baristas per hour (£)', 1, .5], ['setup', 'Set-up and pack-down (hours)', 1, .5], ['transport', 'Travel per day (£)', 1, 5]]],
  ['Host and sponsor', [['fee', 'Host fee (£)', 1, 10], ['minSpend', 'Guaranteed sales (£)', 1, 25], ['sponsorFee', 'Sponsor fee (£)', 1, 10], ['uplift', 'Sponsor: how many more people buy (×)', 1, .1]]]
];

const S = { sc: 'base', a: { ...DATA.presets.base }, day: 'Typical weekday', team: 'one', deal: 'supported', start: 11, end: 15, len: 4, prev: null };

function rowsFor(day, deal) { return hourly(buildProfile(DATA.slots, S.a), S.a, day, deal, S.team); }
function bestFor(day, deal, len) {
  const rows = rowsFor(day, deal); let best = null;
  for (let s = 8; s <= 18; s++) for (let e = s + 1; e <= 19; e++) {
    const L = e - s; if (len === 'best' ? L < 3 : L !== len) continue;
    const w = dayResult(rows, S.a, s, e, deal, S.team); if (!best || w.result > best.result) best = w;
  }
  return best;
}

function init() {
  ['Typical weekday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach(d => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = DAYLAB[d]; b.dataset.day = d;
    b.onclick = () => change(() => { S.day = d; }); $('pl-days').appendChild(b);
  });
  DEALS.forEach(dl => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = dl.t; b.dataset.deal = dl.v;
    b.onclick = () => change(() => { S.deal = dl.v; }); $('pl-deals').appendChild(b);
  });
  LENS.forEach(L => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.len = L;
    b.textContent = L === 'best' ? 'Best length (3+ hours)' : plural(L, 'hour');
    b.onclick = () => { S.len = L; renderMatrix(); updatePressed(); }; $('lens').appendChild(b);
  });
  QUICK.forEach(([n, s, e]) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = `${n} ${t12(s)}–${t12(e)}`;
    b.onclick = () => change(() => { S.start = s; S.end = e; }); $('chips').appendChild(b);
  });
  HOURS.forEach(h => {
    const c = document.createElement('div'); c.className = 'bcol'; c.innerHTML = '<span class="n"></span><span class="b"></span>';
    c.onclick = () => change(() => { if (h < S.start) S.start = h; else if (h >= S.end) S.end = h + 1; else if (h - S.start < S.end - 1 - h) S.start = Math.min(h + 1, S.end - 1); else S.end = Math.max(h, S.start + 1); });
    $('bars').appendChild(c);
  });
  const line = document.createElement('div'); line.className = 'bline'; line.innerHTML = '<span></span>';
  const plot = document.createElement('div'); plot.className = 'bplot'; plot.appendChild(line); $('bars').appendChild(plot);
  for (let h = 8; h <= 19; h++) { const x = document.createElement('span'); x.textContent = t12(h); x.style.left = `calc(11px + (100% - 22px) * ${(h - 8) / 11})`; $('xl').appendChild(x); }
  $('r-open').oninput = e => change(() => { const v = +e.target.value; S.start = Math.min(v, S.end - 1); }, true);
  $('r-close').oninput = e => change(() => { const v = +e.target.value; S.end = Math.max(v, S.start + 1); }, true);
  $('o-minus').onclick = () => change(() => { S.start = Math.max(8, S.start - 1); }); $('o-plus').onclick = () => change(() => { S.start = Math.min(S.end - 1, S.start + 1); });
  $('c-minus').onclick = () => change(() => { S.end = Math.max(S.start + 1, S.end - 1); }); $('c-plus').onclick = () => change(() => { S.end = Math.min(19, S.end + 1); });
  $('reset').onclick = () => change(() => { S.sc = G.ol; S.a = { ...DATA.presets[G.ol] }; buildAdv(); });
  $('slots').innerHTML = DATA.slots.map(s => `<tr><td>${s.id}</td><td>${s.day}</td><td>${s.date}</td><td>${s.start}</td><td class="rr">${s.mins}</td><td class="rr">${s.inn}</td><td class="rr">${s.out}</td><td class="rr">${s.past}</td></tr>`).join('');
  $('mhead').innerHTML = '<tr><th></th>' + DEALS.map(d => `<th>${d.t}</th>`).join('') + '</tr>';
  buildAdv();
}

function buildAdv() {
  const box = $('adv'); box.innerHTML = '';
  ADV.forEach(([title, items]) => {
    const g = document.createElement('div'); g.className = 'grp'; g.innerHTML = `<b>${title}</b>`;
    if (items === 'special') {
      g.innerHTML += `<p class="muted">The outlook switch at the top of the page applies here too.</p><label>Team<select id="team"><option value="one">Deaf barista + student helper</option><option value="two">Two baristas (sells faster)</option></select></label>`;
      box.appendChild(g);
      $('team').value = S.team;
      $('team').onchange = e => change(() => { S.team = e.target.value; });
      return;
    }
    items.forEach(([k, lab, sc, st]) => {
      const l = document.createElement('label'); l.textContent = lab;
      const i = document.createElement('input'); i.type = 'number'; i.step = st; i.min = 0; i.value = +(S.a[k] * sc).toFixed(4);
      i.oninput = () => { const v = parseFloat(i.value); if (!isNaN(v)) change(() => { S.a[k] = v / sc; S.sc = 'custom';  }); };
      i.onchange = () => { const v = parseFloat(i.value); if (!isNaN(v)) plannerToModel(k, v / sc); };
      l.appendChild(i); g.appendChild(l);
    });
    box.appendChild(g);
  });
}

function label(st = S) { return `${DAYLAB[st.day]}, ${t12(st.start)}–${t12(st.end)}, ${DEALS.find(d => d.v === st.deal).t.toLowerCase()}`; }

function change(fn, fromSlider) {
  const key = () => [S.day, S.deal, S.start, S.end, S.team, S.sc, JSON.stringify(S.a)].join('|');
  const k0 = key(), before = calc(), lab = label();
  fn();
  if (key() === k0) { if (fromSlider) { $('r-open').value = S.start; $('r-close').value = S.end; } return; }
  S.prev = { result: before.d.result, label: lab };
  render(fromSlider);
}

function calc() { const rows = rowsFor(S.day, S.deal); return { rows, d: dayResult(rows, S.a, S.start, S.end, S.deal, S.team) }; }

function updatePressed() {
  document.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.day === S.day)));
  document.querySelectorAll('[data-deal]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.deal === S.deal)));
  document.querySelectorAll('[data-len]').forEach(b => b.setAttribute('aria-pressed', String(String(S.len) === b.dataset.len)));
}

function render(fromSlider) {
  if ($('o-val')) { $('o-val').textContent = t12(S.start); $('c-val').textContent = t12(S.end); $('o-minus').disabled = S.start <= 8; $('o-plus').disabled = S.start >= S.end - 1; $('c-minus').disabled = S.end <= S.start + 1; $('c-plus').disabled = S.end >= 19; }
  const { rows, d } = calc();
  const u = unitEconomics(S.a);
  const teamCost = S.team === 'two' ? S.a.teamA : S.a.teamB;
  const need = teamCost / u.perCup;
  updatePressed();
  // hours text and slider
  $('hrs-text').textContent = `${t12(S.start)}–${t12(S.end)}`; $('hrs-len').textContent = plural(S.end - S.start, 'hour');
  if (!fromSlider) { $('r-open').value = S.start; $('r-close').value = S.end; }
  else { $('r-open').value = S.start; $('r-close').value = S.end; }
  const pos = v => `calc(11px + (100% - 22px) * ${(v - 8) / 11})`;
  $('xl').querySelectorAll('span').forEach((x, i) => x.classList.toggle('on', i + 8 === S.start || i + 8 === S.end));
  $('sel').style.left = pos(S.start); $('sel').style.width = `calc((100% - 22px) * ${(S.end - S.start) / 11})`;
  // bars
  const max = Math.max(need, ...rows.map(r => r.sold)) * 1.14;
  const cols = $('bars').querySelectorAll('.bcol');
  rows.forEach((r, i) => {
    const on = r.h >= S.start && r.h < S.end;
    cols[i].classList.toggle('on', on);
    cols[i].querySelector('.b').style.height = (r.sold / max * 100).toFixed(1) + '%';
    cols[i].querySelector('.n').textContent = Math.round(r.sold);
    cols[i].title = `${t12(r.h)}–${t12(r.h + 1)}: about ${Math.round(r.mov).toLocaleString('en-GB')} people pass, ${Math.round(r.sold)} buy (${r.how})`;
  });
  const line = $('bars').querySelector('.bline');
  line.style.bottom = (need / max * 100).toFixed(1) + '%';
  line.querySelector('span').textContent = `${Math.round(need)} an hour pays the staff`;
  const openRows = rows.filter(r => r.h >= S.start && r.h < S.end);
  const paying = openRows.filter(r => r.sold >= need);
  const busiest = rows.reduce((b, r) => (r.sold > b.sold ? r : b), rows[0]);
  const helper = S.deal === 'none' ? '' : S.deal === 'sponsored' ? ' The other hours rely on the sponsor’s money.' : ' The other hours rely on the host’s money.';
  $('insight').textContent = paying.length === 0
    ? `No open hour sells the ${Math.round(need)} coffees needed to pay the two staff. The busiest hour is ${t12(busiest.h)}–${t12(busiest.h + 1)} with about ${Math.round(busiest.sold)}.${helper}`
    : `${paying.length === openRows.length ? 'Every open hour' : paying.length + ' of ' + plural(openRows.length, 'open hour')} ${paying.length === 1 && paying.length !== openRows.length ? 'sells' : 'sell'} enough to pay the two staff${paying.length === openRows.length ? '' : ' (' + paying.map(r => t12(r.h)).join(', ') + ')'}.${paying.length === openRows.length ? '' : (S.deal === 'none' ? ' The others cost more in staff than they sell.' : helper)}`;
  // result
  $('res-title').textContent = `${DAYLAB[S.day]}, ${DEALS.find(x => x.v === S.deal).t.toLowerCase()}`;
  const big = $('big'); big.textContent = signed(d.result); big.className = 'big ' + (d.result >= 0 ? 'g' : 'l');
  const dl = $('delta');
  if (S.prev && Math.abs(d.result - S.prev.result) >= 0.5) {
    const diff = d.result - S.prev.result; dl.hidden = false; dl.className = 'delta ' + (diff > 0 ? 'g' : 'l');
    dl.textContent = `${diff > 0 ? '▲' : '▼'} ${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than before`;
    dl.title = 'Before: ' + S.prev.label;
  } else if (S.prev) { dl.hidden = false; dl.className = 'delta z'; dl.textContent = 'Same as before'; }
  else dl.hidden = true;
  $('sentence').innerHTML = `Open ${t12(S.start)}–${t12(S.end)}, the cart sells about <b>${Math.round(d.cups)} coffees</b> and ${d.result >= 0 ? 'makes' : 'loses'} <b>${money(Math.abs(d.result))}</b> ${DEALS.find(x => x.v === S.deal).short}.`;
  const inLabel = S.deal === 'minimum' ? 'Host top-up' : S.deal === 'sponsored' ? 'Sponsor fee' : 'Host fee';
  const inParts = [['Coffee sales', d.revenue, 'var(--in1)'], [inLabel, d.support$, 'var(--in2)']];
  const outParts = [['Staff', d.staffService + d.staffSetup, 'var(--out1)'], ['Coffee, milk, cups, fees', d.cupCosts, 'var(--out2)'], ['Travel', d.other, 'var(--out3)']];
  const tIn = inParts.reduce((t, p) => t + p[1], 0), tOut = outParts.reduce((t, p) => t + p[1], 0), sc = Math.max(tIn, tOut) || 1;
  const bar = ps => ps.filter(p => p[1] > 0.5).map(p => `<i style="width:${(p[1] / sc * 100).toFixed(1)}%;background:${p[2]}" title="${p[0]}: ${money(p[1])}"></i>`).join('');
  const key = ps => ps.filter(p => p[1] > 0.5).map(p => `<span><i style="background:${p[2]}"></i>${p[0]} ${money(p[1])}</span>`).join('');
  $('money').innerHTML = `<div class="mrow"><div class="top"><span>Money in</span><span>${money(tIn)}</span></div><div class="track2">${bar(inParts)}</div><div class="mkey">${key(inParts)}</div></div>
    <div class="mrow"><div class="top"><span>Money out</span><span>${money(tOut)}</span></div><div class="track2">${bar(outParts)}</div><div class="mkey">${key(outParts)}</div></div>`;
  const beTxt = d.beCups <= 0.5 ? 'Covered' : Math.round(d.beCups) + ' coffees';
  $('facts').innerHTML = `<div class="fact"><b>${Math.round(d.mov).toLocaleString('en-GB')}</b><span>people pass while open</span></div>
    <div class="fact"><b>1 in ${oneIn(d.conv)}</b><span>of them buy</span></div>
    <div class="fact"><b>${beTxt}</b><span>needed to break even</span></div>`;
  const be = $('be');
  if (d.beCups <= 0.5) { be.className = 'be g'; be.textContent = `The ${S.deal === 'minimum' ? 'guaranteed sales cover' : S.deal === 'sponsored' ? 'sponsor’s money covers' : 'host’s fee covers'} the staff and travel, so each coffee sold adds about £${u.perCup.toFixed(2)}.`; }
  else if (d.cups >= d.beCups) { be.className = 'be g'; be.textContent = `It needs about ${Math.round(d.beCups)} coffees to cover its costs and sells ${Math.round(d.cups)}.`; }
  else { be.className = 'be l'; be.textContent = `To break even it would need about ${Math.round(d.beCups)} coffees: 1 in ${oneIn(d.beConv)} people passing buying, but only about 1 in ${oneIn(d.conv)} do.`; }
  // tries
  const L = S.end - S.start; const bestL = bestFor(S.day, S.deal, L);
  const tries = [];
  if (bestL && bestL.start !== S.start) tries.push({ wide: true, t: `Best ${plural(L, 'hour')} on this day: ${t12(bestL.start)}–${t12(bestL.end)}`, w: bestL });
  [['Open 1 hour earlier', S.start - 1, S.end], ['Close 1 hour later', S.start, S.end + 1], ['Open 1 hour later', S.start + 1, S.end], ['Close 1 hour earlier', S.start, S.end - 1]].forEach(([t, s, e]) => {
    tries.push(s < 8 || e > 19 || e <= s ? { t, disabled: true } : { t, w: dayResult(rows, S.a, s, e, S.deal, S.team) });
  });
  $('tries').innerHTML = '';
  tries.forEach(o => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'try' + (o.wide ? ' wide' : '');
    if (o.disabled) { b.disabled = true; b.innerHTML = `<span class="t">${o.t}</span><span class="d z">Not possible</span>`; }
    else {
      const diff = o.w.result - d.result;
      b.innerHTML = `<span class="t">${o.t}</span><span class="d ${Math.abs(diff) < 0.5 ? 'z' : diff > 0 ? 'g' : 'l'}">${Math.abs(diff) < 0.5 ? 'Same result' : signed(diff) + ' for the day'}</span>`;
      b.onclick = () => change(() => { S.start = o.w.start; S.end = o.w.end; });
    }
    $('tries').appendChild(b);
  });
  $('prof').innerHTML = rows.map(r => `<tr><td>${t12(r.h)}–${t12(r.h + 1)}</td><td>${r.how}</td><td class="rr">${Math.round(r.inn)}</td><td class="rr">${Math.round(r.out)}</td><td class="rr">${Math.round(r.past)}</td><td class="rr">${Math.round(r.sold)}</td></tr>`).join('');
  renderMatrix();
}

function renderMatrix() {
  const days = ['Typical weekday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
  const grid = DEALS.map(dl => days.map(day => ({ day, dl, w: bestFor(day, dl.v, S.len) })));
  const all = grid.flat(), mx = Math.max(...all.map(c => c.w.result)), mn = Math.min(...all.map(c => c.w.result)), top = all.find(c => Math.abs(c.w.result - mx) < 0.005);
  $('mhead').innerHTML = `<tr><th scope="col" class="mx-corner">Who pays</th>${days.map(d => `<th scope="col">${DAYLAB[d]}</th>`).join('')}</tr>`;
  let best = document.getElementById('mx-best'); if (!best) { best = document.createElement('div'); best.id = 'mx-best'; best.className = 'mx-best'; $('mbody').closest('.tblwrap').before(best); }
  best.innerHTML = `<span class="mx-star">Best of all</span><span><b>${DAYLAB[top.day]}, ${t12(top.w.start)}–${t12(top.w.end)}</b> when the ${top.dl.t.charAt(0).toLowerCase() + top.dl.t.slice(1)}: <b class="g">${signed(top.w.result)}</b> a day.</span><span class="mx-key"><i class="k1"></i>more profit <i class="k2"></i>loss <i class="k3"></i>best day for each deal</span>`;
  $('mbody').innerHTML = '';
  grid.forEach((row, ri) => {
    const rb = Math.max(...row.map(c => c.w.result)), tr = document.createElement('tr');
    tr.innerHTML = `<th class="day" scope="row">${DEALS[ri].t}</th>`;
    row.forEach(c => { const v = c.w.result, w = c.w, td = document.createElement('td');
      const heat = v >= 0 ? `rgba(16,185,129,${(0.1 + 0.45 * (mx > 0 ? v / mx : 0)).toFixed(2)})` : `rgba(239,68,68,${(0.1 + 0.35 * (mn < 0 ? v / mn : 0)).toFixed(2)})`;
      const isTop = c === top, isRow = Math.abs(v - rb) < 0.005, cur = c.day === S.day && c.dl.v === S.deal && w.start === S.start && w.end === S.end;
      td.innerHTML = `<button type="button" class="cell2 ${isTop ? 'top' : ''} ${isRow ? 'rbest' : ''} ${cur ? 'cur' : ''}" style="--heat:${heat}"><span class="w">${t12(w.start)}–${t12(w.end)}</span><span class="r ${v >= 0 ? 'g' : 'l'}">${signed(v)}</span><span class="s">${Math.round(w.cups)} coffees</span>${isTop ? '<span class="tag">Best of all</span>' : ''}</button>`;
      td.querySelector('button').onclick = () => { change(() => { S.day = c.day; S.deal = c.dl.v; S.start = w.start; S.end = w.end; }); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
      td.querySelector('button').setAttribute('aria-label', `${DAYLAB[c.day]}, ${c.dl.t}: best ${t12(w.start)} to ${t12(w.end)}, ${signed(v)}. Show this day.`);
      tr.appendChild(td); });
    $('mbody').appendChild(tr);
  });
  const notes = [
    'With a fixed host fee, shorter days usually come out on top: most hours sell fewer coffees than the staff cost, so each extra hour costs money. Busy afternoons lose the least.',
    'With guaranteed sales, quiet early hours can look best because the host pays the gap. A host is unlikely to renew a deal that needs a big top-up, so busier hours are the safer choice.',
    'With a sponsor making coffee £2, about twice as many people buy, so longer days can pay.',
    'Tuesday and Thursday match a typical day because their counts were the only ones taken at those times.'
  ];
  $('notes').innerHTML = notes.map(n => `<li>${n}</li>`).join('');
}


init(); render();


const C = mk(MODEL); C.plan = (vol, sc) => ENG.plan(vol, { worst: 0, base: 1, best: 2 }[sc]);  // v7: every plan comes from the live workbook
const G = { ol: 'base' };
const GBP0 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 });
const GBP2 = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const m0 = v => (v < -0.5 ? '−' : '') + GBP0.format(Math.abs(Math.round(v)));
const m2 = v => (v < -0.005 ? '−' : '') + GBP2.format(Math.abs(v));
const sg = v => (v > 0.5 ? '+' : '') + m0(v);
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v)); e.innerHTML = html; return e; };
const PV = id => C.P(id, G.ol);

/* ---------- shared form helpers ---------- */
function slider(box, { id, label, min, max, step, value, fmt = v => v, onInput }) {
  const f = el('div', { class: 'field' }, `<span>${label}</span><div class="slide"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}"><input type="number" id="${id}-n" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${label}" style="border:1px solid var(--line);border-radius:8px;padding:6px 8px;background:var(--panel);color:var(--ink);font:inherit"></div>`);
  box.appendChild(f);
  const r = f.querySelector('input[type=range]'), n = f.querySelector('input[type=number]');
  r.oninput = () => { n.value = r.value; onInput(+r.value); };
  n.oninput = () => { const v = parseFloat(n.value); if (!isNaN(v)) { r.value = v; onInput(v); } };
  return { set: v => { r.value = v; n.value = +(+v).toFixed(4); } };
}
function numberField(box, { id, label, value, step = 1, min = 0, onInput }) {
  const f = el('label', { class: 'field' }, `<span>${label}</span><input type="number" id="${id}" value="${value}" step="${step}" min="${min}">`);
  box.appendChild(f); const i = f.querySelector('input');
  i.oninput = () => { const v = parseFloat(i.value); if (!isNaN(v)) onInput(v); };
  return { set: v => { i.value = +(+v).toFixed(4); } };
}
function selectField(box, { id, label, options, value, onChange }) {
  const f = el('label', { class: 'field' }, `<span>${label}</span><select id="${id}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`);
  box.appendChild(f); const s = f.querySelector('select'); s.value = value; s.onchange = () => onChange(s.value);
  return { set: v => { s.value = v; } };
}
function checkField(box, { id, label, value, onChange }) {
  const f = el('label', { class: 'check' }, `<input type="checkbox" id="${id}" ${value ? 'checked' : ''}> ${label}`);
  box.appendChild(f); const c = f.querySelector('input'); c.onchange = () => onChange(c.checked); return { set: v => { c.checked = v; } };
}
function segButtons(box, items, cur, onPick) {
  box.innerHTML = '';
  items.forEach(([v, t]) => { const b = el('button', { type: 'button', 'aria-pressed': String(v === cur) }, t); b.onclick = () => onPick(v); box.appendChild(b); });
}
function lines(rows) {
  return '<dl class="lines">' + rows.map(r => r === null ? '<div class="sep"></div>' : `<div style="display:contents" class="${r[2] ? 'st' : ''}"><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('') + '</dl>';
}

/* ---------- shared: scenario cards and hero ---------- */
function scnCards(id) {
  const box = document.getElementById(id); if (!box) return;
  box.innerHTML = ['worst', 'base', 'best'].map(sc => {
    const p = C.plan(yDefaults_for(sc), sc), y1 = p.yrs[0].profit, y3 = p.yrs[2].profit;
    const allLoss = p.yrs.every(y => y.profit < 0);
    const v = allLoss ? ['Loss every year', 'l'] : !p.pays ? ['Loss in some years', 'l'] : sc === 'best' ? ['Strong growth', 'g'] : ['Pays for itself', 'g'];
    return `<button type="button" class="scard ${sc === G.ol ? 'on' : ''}" data-sc="${sc}" aria-pressed="${sc === G.ol}"><span class="sc-top"><b>${SCN[sc][0]}</b><span class="chip3 ${v[1]}">${v[0]}</span></span><span class="sub">Operating profit, Year 1 → Year 3</span><span class="sc-val ${y1 >= 0 ? 'g' : 'l'}">${m0(y1)} → ${m0(y3)}</span><span class="sub">${SCN[sc][1]}</span></button>`;
  }).join('');
  box.querySelectorAll('.scard').forEach(b => b.onclick = () => setOutlook(b.dataset.sc));
}
function heroHtml(label, big, sub, vals) {
  let line = '';
  if (vals) { const mn = Math.min(...vals), mx = Math.max(...vals), rg = (mx - mn) || 1; const pts = vals.map((v, i) => [10 + i * (280 / (vals.length - 1)), 64 - (v - mn) / rg * 52]);
    line = `<svg viewBox="0 0 300 72" aria-hidden="true"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="#E8CE79" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="#E8CE79"></circle>`).join('')}</svg>`; }
  return `<span class="hl">${label}</span><span class="hb">${big}</span><span class="hs">${sub}</span>${line}`;
}
const tileHtml = (l, v, s) => `<div class="tile"><span class="tl">${l}</span><span class="tv">${v}</span><span class="ts">${s}</span></div>`;

/* ---------- PLAN THE YEAR ---------- */
const Y = { vol: null, ctl: {} };
const YROWS = [['bk', 'Booked events', 1, 0, 100], ['hs', 'Hosted selling days', 1, 0, 80], ['ss', 'Sign & Sip workshops', 1, 0, 40], ['ps', 'Pour & Sign workshops', 1, 0, 40], ['em', 'Espresso martini evenings', 1, 0, 20], ['ba', 'Brand activation days', 1, 0, 30], ['g2', 'Growth in Year 2', 5, 0, 100, true], ['g3', 'Growth in Year 3', 5, 0, 100, true]];
const QUICK_Y = ['bk', 'hs', 'ba', 'g2', 'g3'];
function yDefaults() { return yDefaults_for(G.ol); }
const yShow = (k, v) => (k === 'g2' || k === 'g3') ? Math.round(v * 100) + '%' : Math.round(v);
const QID = { bk: 'Q01', ba: 'Q02', hs: 'Q03', ss: 'Q04', ps: 'Q05', em: 'Q06', g2: 'Q07', g3: 'Q08' }, SCX = { worst: 0, base: 1, best: 2 };
function ySet(k, raw) { const r = YROWS.find(x => x[0] === k), pct = !!r[5]; const v = Math.max(r[3], Math.min(r[4], raw)); ENG.set(QID[k], SCX[G.ol], pct ? v / 100 : v); modelChanged('plan'); }
function yBuild() {
  const ctl = document.getElementById('y-ctl'); ctl.innerHTML = '';
  QUICK_Y.forEach(k => { const r = YROWS.find(x => x[0] === k), pct = !!r[5];
    const l = el('div', { class: 'qctl' }, `<span class="ql">${r[1]}</span><span class="bigstep"><button type="button" aria-label="Less: ${r[1]}">−</button><output aria-live="polite"></output><button type="button" aria-label="More: ${r[1]}">+</button></span>`);
    const [m, p] = l.querySelectorAll('button'); m.onclick = () => ySet(k, yCur(k) - r[2]); p.onclick = () => ySet(k, yCur(k) + r[2]);
    Y.ctl[k] = { out: l.querySelector('output'), pct, m, p, r }; ctl.appendChild(l); });
  const D3 = [0, 1, 2].map(i => Object.fromEntries(YROWS.map(([k]) => [k, ENG.byId[QID[k]].orig[i]])));
  const tab = document.getElementById('y-tab');
  tab.innerHTML = `<thead><tr><th>Year 1 activity</th><th>Cautious</th><th>Expected</th><th>Optimistic</th><th class="me">Your plan</th><th style="text-align:left">Effect on profit</th></tr></thead><tbody>` +
    YROWS.map(([k, lab, st, mn, mx, pct]) => `<tr><td>${lab}</td>${D3.map((d, i) => `<td data-l="${['Cautious', 'Expected', 'Optimistic'][i]}">${yShow(k, d[k])}</td>`).join('')}<td class="me"><span class="tstep"><button type="button" data-k="${k}" data-d="-1" aria-label="Less: ${lab}">−</button><label><span class="copy-buf">Your plan: ${lab}</span><input type="number" data-k="${k}" min="${mn}" max="${mx}" step="${st}"></label><button type="button" data-k="${k}" data-d="1" aria-label="More: ${lab}">+</button></span></td><td class="eff" id="eff-${k}"></td></tr>`).join('') +
    `<tr class="tot"><td>Operating profit, Year 1</td>${['worst', 'base', 'best'].map((s, i) => { const v = C.plan(D3[i], s).yrs[0].profit; return `<td data-l="${['Cautious', 'Expected', 'Optimistic'][i]}" class="${v >= 0 ? 'g' : 'l'}">${m0(v)}</td>`; }).join('')}<td class="me" id="y-myprofit"></td><td></td></tr></tbody>`;
  tab.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { const v = parseFloat(i.value); if (!isNaN(v)) ySet(i.dataset.k, v); });
  tab.querySelectorAll('button[data-d]').forEach(b => b.onclick = () => { const k = b.dataset.k, r = YROWS.find(x => x[0] === k); ySet(k, yCur(k) + (+b.dataset.d) * r[2]); });
}
const yCur = k => (k === 'g2' || k === 'g3') ? Math.round(Y.vol[k] * 100) : Math.round(Y.vol[k]);
function yInit() { Y.vol = yDefaults(); yBuild(); document.getElementById('y-reset').onclick = yReset; yRender(); }
function yReset() { Object.values(QID).forEach(id => ENG.reset(id, SCX[G.ol])); modelChanged(); }
function yRender() {
  Y.vol = yDefaults();
  const sc = G.ol, p = C.plan(Y.vol, sc), ys = p.yrs;
  scnCards('y-scn');
  QUICK_Y.forEach(k => { const c = Y.ctl[k]; if (!c) return; const v = yCur(k); c.out.textContent = c.pct ? v + '%' : v; c.m.disabled = v <= c.r[3]; c.p.disabled = v >= c.r[4]; });
  document.querySelectorAll('#y-tab input[data-k]').forEach(i => { if (document.activeElement !== i) { const k = i.dataset.k; i.value = (k === 'g2' || k === 'g3') ? Math.round(Y.vol[k] * 100) : Math.round(Y.vol[k]); } });
  const metric = (vol, k) => { const q = C.plan(vol, sc).yrs; return (k === 'g2' || k === 'g3') ? q[2].profit : q[0].profit; };
  const effs = YROWS.map(([k]) => { const o = ENG.byId[QID[k]].orig, lo = Math.min(o[0], o[2]), hi = Math.max(o[0], o[2]);
    const cur = metric(Y.vol, k), a = metric({ ...Y.vol, [k]: lo }, k) - cur, b = metric({ ...Y.vol, [k]: hi }, k) - cur; return [k, a, b, Math.abs(b - a)]; });
  const mxs = Math.max(1, ...effs.map(e => e[3]));
  effs.forEach(([k, a, b, sw]) => { const c = document.getElementById('eff-' + k); if (c) c.innerHTML = `<span class="effbar" style="width:${(sw / mxs * 70).toFixed(0)}px"></span><span class="sub">${sg(a)} / ${sg(b)}${(k === 'g2' || k === 'g3') ? ' (Y3)' : ''}</span>`; });
  const mp = document.getElementById('y-myprofit'); mp.textContent = m0(ys[0].profit); mp.className = 'me ' + (ys[0].profit >= 0 ? 'g' : 'l');
  const ch = ys[0].profit ? (ys[2].profit - ys[0].profit) / Math.abs(ys[0].profit) : 0;
  if (document.getElementById('y-hero')) document.getElementById('y-hero').innerHTML = heroHtml('Your plan: operating profit in Year 3', m0(ys[2].profit), `${ch >= 0 ? '+' : ''}${Math.round(ch * 100)}% from Year 1 · ${p.pays ? '✓ pays for itself' : '✗ loss in a year'} · ${p.grows ? '✓ grows' : '✗ does not grow'}`, ys.map(y => y.profit));
  const r = (lab, f, cls) => `<tr><td>${lab}</td>${ys.map(y => `<td class="${cls ? cls(y) : ''}">${f(y)}</td>`).join('')}</tr>`;
  document.getElementById('y-pl').innerHTML = `<thead><tr><th>£</th><th>Year 1</th><th>Year 2</th><th>Year 3</th></tr></thead><tbody>` + r('Revenue', y => m0(y.rev)) + r('Delivery costs', y => m0(-(y.staff + y.drinks + y.other + y.loyx))) + r('Fixed costs and overheads', y => m0(-(y.fixed + y.coord + y.dep + y.oneoff))) + r('<b>Operating profit</b>', y => `<b>${m0(y.profit)}</b>`, y => y.profit >= 0 ? 'g' : 'l') + '</tbody>';
  const be = p.breakEven, cov = isFinite(be) && be > 0 ? Math.min(1, Y.vol.bk / be) : 0;
  hRender();
  const yr = document.getElementById('y-res'); if (yr) yr.innerHTML = `<div class="tile tile-hero"><span class="tl">Your plan: profit in Year 1</span><span class="tv">${m0(ys[0].profit)}</span><span class="ts">${p.pays ? '✓ pays for itself every year' : '✗ makes a loss in a year'}</span></div>` + tileHtml('Profit in Year 3', m0(ys[2].profit), `${ch >= 0 ? '+' : ''}${Math.round(ch * 100)}% from Year 1 · ${p.grows ? 'grows every year' : 'does not grow every year'}`) + `<div class="tile"><span class="tl">Break-even</span><span class="tv">${isFinite(be) ? Math.round(be) + ' bookings' : 'Not reached'}</span><div class="bebar"><i style="width:${(cov * 100).toFixed(0)}%"></i></div><span class="ts">${Math.round(Y.vol.bk)} planned a year</span></div>` + tileHtml('Paid hours for Deaf staff', Math.round(ys[0].deafHours).toLocaleString('en-GB'), `Year 1 · ${Math.round(ys[2].deafHours).toLocaleString('en-GB')} by Year 3`);
  if (document.getElementById('y-be')) document.getElementById('y-be').innerHTML = `<span class="tl" style="font-size:.76rem;color:var(--muted)">Break-even</span><div class="tv" style="font-size:1.35rem;font-weight:600">${isFinite(be) ? Math.round(be) + ' booked events a year' : 'Not reached'}</div><div class="bebar"><i style="width:${(cov * 100).toFixed(0)}%"></i></div><span class="sub">${Math.round(Y.vol.bk)} planned · ${Math.round(ys[0].deafHours)} paid hours for Deaf staff in Year 1</span>`;
}

/* ---------- QUOTE ---------- */
const Q = { product: 'cart', rate: 'Corporate', o: { tier: 'Standard', guests: 70, extraHours: 0, extraDrinks: 0, bsl: false, tasting: false, bags: 0, sleeves: false, travel: 0, lse: false, reclaim: true },
  ss: 15, ps: 8, em: { guests: 40, perHead: 30 }, ba: { hours: 4, drinks: 240, markup: 90 }, client: { org: '', contact: '', email: '', date: '', venue: '', notes: '' } };
const QNUM = (() => { const d = new Date(); return `ILC-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.floor(100 + Math.random() * 900)}`; })();
const PRODUCTS = [['cart', 'Coffee cart', 'Barista bar for events and receptions'], ['ss', 'Sign & Sip', 'One-hour sign-language taster with coffee'], ['ps', 'Pour & Sign', 'Latte-art workshop for up to 8 guests'], ['em', 'Espresso martini evening', 'Cocktail bar run by two baristas'], ['ba', 'Brand activation day', 'Free drinks paid for by a brand']];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtDate = (iso) => { if (!iso) return ''; const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? iso : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); };
function stepperRow(label, hint, val, min, max, step, onChange, fmt = v => v) {
  const r = el('div', { class: 'row' }, `<span class="rl"><b>${label}</b><small>${hint}</small></span><span class="stepper"><button type="button" aria-label="Fewer: ${label}">−</button><output aria-live="polite">${fmt(val)}</output><button type="button" aria-label="More: ${label}">+</button></span>`);
  const [m, o, p] = [r.querySelector('button'), r.querySelector('output'), r.querySelectorAll('button')[1]];
  const set = v => { val = Math.min(max, Math.max(min, v)); o.textContent = fmt(val); m.disabled = val <= min; p.disabled = val >= max; onChange(val); };
  m.onclick = () => set(val - step); p.onclick = () => set(val + step); m.disabled = val <= min; p.disabled = val >= max;
  return r;
}
function switchRow(label, hint, on, onChange) {
  const id = 'sw' + Math.random().toString(36).slice(2, 8);
  const r = el('div', { class: 'row' }, `<label class="rl" for="${id}" style="cursor:pointer"><b>${label}</b><small>${hint}</small></label><span class="switch"><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}><span></span></span>`);
  r.querySelector('input').onchange = e => onChange(e.target.checked); return r;
}
function moneyRow(label, hint, val, onChange) {
  const r = el('div', { class: 'row' }, `<span class="rl"><b>${label}</b><small>${hint}</small></span><span class="money-in">£<input type="number" min="0" step="5" value="${val}" aria-label="${label}"></span>`);
  r.querySelector('input').oninput = e => { const v = parseFloat(e.target.value); onChange(isNaN(v) ? 0 : v); }; return r;
}
function optGroup(items, cur, onPick, cls = '') {
  const g = el('div', { class: 'opts ' + cls, role: 'radiogroup' });
  items.forEach(([v, title, small, price]) => {
    const b = el('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': String(v === cur) }, `<b>${title}</b>${small ? `<small>${small}</small>` : ''}${price ? `<span class="price">${price}</span>` : ''}`);
    b.onclick = () => onPick(v); g.appendChild(b);
  });
  return g;
}
function qStep(n, title, hint) { const s = el('section', { class: 'qstep' }, `<div class="qstep-h"><span class="n">${n}</span><h2>${title}</h2>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`); return s; }
function qInit() {
  const sc = G.ol, box = document.getElementById('qb'); box.innerHTML = '';
  const s1 = qStep(1, 'What is the client booking?'); s1.appendChild(optGroup(PRODUCTS.map(([v, t, d]) => [v, t, d]), Q.product, v => { Q.product = v; qInit(); }, 'seglike')); box.appendChild(s1);
  const s2 = qStep(2, 'Who is the client?');
  s2.appendChild(optGroup([['Community', 'Society, charity or students’ union', 'Community rate'], ['Corporate', 'Company, brand or LSE department', 'Corporate rate']], Q.rate, v => { Q.rate = v; qInit(); }, 'seglike'));
  const r2 = el('div', { class: 'rows inline', style: 'margin-top:10px' });
  r2.appendChild(switchRow('LSE or LSESU is paying', 'Adds LSE’s payment terms', Q.o.lse, v => { Q.o.lse = v; qRender(); }));
  r2.appendChild(switchRow('The client can reclaim VAT', 'Most companies can; societies usually cannot', Q.o.reclaim, v => { Q.o.reclaim = v; qRender(); }));
  s2.appendChild(r2); box.appendChild(s2);
  const s3 = qStep(3, Q.product === 'cart' ? 'Package and extras' : 'Size of the booking');
  const corp = Q.rate === 'Corporate', P = id => C.P(id, sc);
  if (Q.product === 'cart') {
    s3.appendChild(optGroup([
      ['Small', 'Small', `${P('T04')} h · ${P('T03')} drinks`, m0(P(corp ? 'T02' : 'T01'))],
      ['Standard', 'Standard', `${P('T09')} h · ${P('T08')} drinks`, m0(P(corp ? 'T07' : 'T06'))],
      ['Large', 'Large', `${P('T14')} h · ${P('T13')} drinks`, m0(P(corp ? 'T12' : 'T11'))],
      ['Pay-as-you-go', 'Pay as you go', 'Guests pay per drink', `min. ${m0(P(corp ? 'T02' : 'T01'))}`]], Q.o.tier, v => { Q.o.tier = v; qInit(); }, 'pk'));
    const rows = el('div', { class: 'rows extras', style: 'margin-top:10px' });
    if (Q.o.tier === 'Pay-as-you-go') rows.appendChild(stepperRow('Guest drinks expected', 'Guests pay the walk-up price', Q.o.guests, 10, 300, 10, v => { Q.o.guests = v; qRender(); }));
    rows.appendChild(stepperRow('Extra hours', `${m0(P('A01'))} per hour`, Q.o.extraHours, 0, 4, 1, v => { Q.o.extraHours = v; qRender(); }));
    if (Q.o.tier !== 'Small' && Q.o.tier !== 'Pay-as-you-go') rows.appendChild(stepperRow('Extra drinks', `${m0(P('A03'))} per drink`, Q.o.extraDrinks, 0, 150, 10, v => { Q.o.extraDrinks = v; qRender(); }));
    rows.appendChild(switchRow('Mini BSL moment', `30-min sign taster · ${m0(P(corp ? 'A07' : 'A06'))}`, Q.o.bsl, v => { Q.o.bsl = v; qRender(); }));
    rows.appendChild(switchRow('Coffee tasting', `${m0(P('A12'))}`, Q.o.tasting, v => { Q.o.tasting = v; qRender(); }));
    rows.appendChild(switchRow('Branded cup sleeves', 'At cost plus 50%', Q.o.sleeves, v => { Q.o.sleeves = v; qRender(); }));
    rows.appendChild(stepperRow('Bean gift bags', `${m0(P('A15'))} each`, Q.o.bags, 0, 300, 10, v => { Q.o.bags = v; qRender(); }));
    rows.appendChild(moneyRow('Extra travel', 'Outside central London, at cost', Q.o.travel, v => { Q.o.travel = v; qRender(); }));
    s3.appendChild(rows);
  } else {
    const rows = el('div', { class: 'rows' });
    if (Q.product === 'ss') rows.appendChild(stepperRow('Group size', `${m0(P('X01'))} includes ${P('X02')} people, then ${m0(P('X03'))} each, up to ${P('X05')}`, Q.ss, 5, P('X05'), 1, v => { Q.ss = v; qRender(); }));
    if (Q.product === 'ps') rows.appendChild(stepperRow('Guests', `${m0(P(corp ? 'X09' : 'X08'))} per guest, charged for at least ${P('X11')}`, Q.ps, 1, 12, 1, v => { Q.ps = v; qRender(); }));
    if (Q.product === 'em') { rows.appendChild(stepperRow('Guests', 'About two cocktails each', Q.em.guests, 10, 150, 5, v => { Q.em.guests = v; qRender(); })); rows.appendChild(moneyRow('Price per head', 'Market range £20–£50', Q.em.perHead, v => { Q.em.perHead = v; qRender(); })); }
    if (Q.product === 'ba') { rows.appendChild(stepperRow('Service hours', 'Plus set-up and pack-down', Q.ba.hours, 2, 8, 1, v => { Q.ba.hours = v; qRender(); }, v => v + ' h')); rows.appendChild(stepperRow('Free drinks for guests', 'Two baristas make about 80 an hour', Q.ba.drinks, 50, 500, 10, v => { Q.ba.drinks = v; qRender(); })); rows.appendChild(stepperRow('Mark-up on cost', 'Internal: not shown to the client', Q.ba.markup, 30, 150, 5, v => { Q.ba.markup = v; qRender(); }, v => v + '%')); }
    s3.appendChild(rows);
  }
  box.appendChild(s3);
  const s4 = qStep(4, 'Details for the quote', 'Optional');
  const f = el('div', { class: 'fields' });
  [['org', 'Organisation', 'e.g. LSE Careers', 'text'], ['contact', 'Contact name', 'e.g. Sam Patel', 'text'], ['email', 'Email', 'name@example.com', 'email'], ['date', 'Event date', '', 'date'], ['venue', 'Venue', 'e.g. Marshall Building, LSE', 'text'], ['notes', 'Note to include', 'e.g. Oat milk for everyone', 'text']].forEach(([k, lab, ph, type]) => {
    const l = el('label', { class: k === 'notes' ? 'full' : '' }, `${lab}<input type="${type}" placeholder="${ph}" value="${esc(Q.client[k])}">`);
    l.querySelector('input').oninput = e => { Q.client[k] = e.target.value; qRender(); }; f.appendChild(l);
  });
  s4.appendChild(f); box.appendChild(s4);
  qRender();
}
function qCalc() {
  const sc = G.ol, P = id => C.P(id, sc), corp = Q.rate === 'Corporate';
  let r, lines = [], title = '', included = [];
  if (Q.product === 'cart') {
    r = C.quoteCart({ ...Q.o, rate: Q.rate }, sc);
    const payg = Q.o.tier === 'Pay-as-you-go';
    title = payg ? 'Pay-as-you-go coffee cart' : `${Q.o.tier} coffee cart`;
    lines.push([payg ? 'Pay-as-you-go coffee cart' : `${Q.o.tier} coffee cart`, payg ? `Guests pay per drink · minimum spend ${m0(r.parts[0][1])}` : `${r.hours - Q.o.extraHours} hours of service · up to ${r.drinks - Q.o.extraDrinks} drinks`, 1, r.parts[0][1]]);
    if (Q.o.extraHours) lines.push(['Extra hours of service', '', Q.o.extraHours, P('A01')]);
    if (Q.o.extraDrinks) lines.push(['Extra drinks on the tab', '', Q.o.extraDrinks, P('A03')]);
    if (Q.o.bsl) lines.push(['Mini BSL moment', '30-minute sign-language taster led by a Deaf presenter', 1, P(corp ? 'A07' : 'A06')]);
    if (Q.o.tasting) lines.push(['Coffee tasting', '', 1, P('A12')]);
    if (Q.o.sleeves) lines.push(['Client-branded cup sleeves', '', 1, r.parts[6][1]]);
    if (Q.o.bags) lines.push(['ILC bean gift bags', '', Q.o.bags, P('A15')]);
    if (Q.o.travel) lines.push(['Travel outside central London', 'At cost', 1, Q.o.travel]);
    included = ['A Deaf barista and a trained team member, with set-up and pack-down', 'A visual sign menu so guests can order in British Sign Language', 'Specialty coffee, with oat milk at no extra cost', `A short impact report: about ${Math.round(r.deafHours)} paid hours of work for Deaf staff`];
  } else if (Q.product === 'ss') {
    r = C.quoteSS(Q.ss, sc); title = 'Sign & Sip workshop';
    lines.push(['Sign & Sip workshop', `One hour · ${r.n} people · coffee for everyone`, 1, r.quote]);
    included = ['A Deaf presenter and a barista team', 'Learn everyday signs, including how to fingerspell your name', 'A coffee for every guest and a sign card to take away'];
  } else if (Q.product === 'ps') {
    r = C.quotePS(Q.ps, Q.rate, sc); title = 'Pour & Sign workshop';
    lines.push(['Pour & Sign latte-art workshop', `75–90 minutes${Q.ps < r.n ? ` · charged for the ${r.n}-guest minimum` : ''}`, r.n, r.price]);
    included = ['Hands-on latte-art coaching from a Deaf barista', 'The British Sign Language sign for every pour', 'All coffee and milk for practice'];
  } else if (Q.product === 'em') {
    r = C.quoteMartini(Q.em.guests, Q.em.perHead, sc); title = 'Espresso martini evening';
    lines.push(['Espresso martini evening', `About ${Math.round(r.cocktails / Q.em.guests)} cocktails per guest`, Q.em.guests, Q.em.perHead]);
    included = ['Two baristas, one Deaf and one hearing', 'Fresh espresso martinis made to order', 'Temporary event notice arranged by ILC'];
  } else {
    const setup = P('B02') - P('B01'); r = C.quoteBrand(Q.ba.hours, Q.ba.hours + setup, Q.ba.drinks, Q.ba.markup / 100, sc); title = 'Brand activation day';
    lines.push(['Brand activation day', `${Q.ba.hours} hours of service · up to ${Q.ba.drinks} free drinks for guests`, 1, r.quote]);
    included = ['Two baristas, one Deaf and one hearing', 'Free drinks for your guests, paid for by the brand', 'Your branding on the cart and cups on request'];
  }
  const sub = lines.reduce((t, l) => t + l[2] * l[3], 0), vat = sub * P('P03');
  return { r, lines, title, included, sub, vat, total: sub + vat, keep: r.quote - r.floor };
}
function qTerms(q) {
  const t = ['Prices exclude VAT, which is added at 20%.', 'This quote is valid for 30 days.'];
  if (Q.product === 'cart') t.push(`A cancellation fee of ${m0(q.r.cancel)} (50%) applies if the booking is cancelled within 7 days of the event.`);
  t.push('Payment is due within 30 days of the invoice.');
  if (Q.o.lse) t.push('For LSE and LSESU: a purchase order is needed before the event; no deposit is required.');
  return t;
}
function qRender() {
  const q = qCalc(), c = Q.client, today = new Date(), valid = new Date(Date.now() + 30 * 864e5);
  const dl = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const ph = (v, p) => v ? esc(v) : `<span class="ph">${p}</span>`;
  document.getElementById('qdoc').innerHTML = `<div class="doc-top"></div><div class="doc-in">
    <div class="doc-head"><span class="doc-logo" role="img" aria-label="I Love Coffee"></span><div class="doc-title"><b>Quote</b><small>${QNUM}<br>Issued ${dl(today)}<br>Valid until ${dl(valid)}</small></div></div>
    <div class="doc-meta"><div><h3>Prepared for</h3><p>${ph(c.org, 'Organisation')}<br>${ph(c.contact, 'Contact name')}<br>${ph(c.email, 'Email')}</p></div>
      <div><h3>Event</h3><p>${esc(q.title)}<br>${c.date ? esc(fmtDate(c.date)) : '<span class="ph">Date to be confirmed</span>'}<br>${ph(c.venue, 'Venue to be confirmed')}</p></div></div>
    <table class="items"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>
      ${q.lines.map(l => `<tr><td>${esc(l[0])}${l[1] ? `<small>${esc(l[1])}</small>` : ''}</td><td class="r">${l[2]}</td><td class="r">${m2(l[3]).replace('.00', '')}</td><td class="r">${m2(l[2] * l[3]).replace('.00', '')}</td></tr>`).join('')}
    </tbody></table>
    <dl class="totals"><dt>Subtotal</dt><dd>${m2(q.sub)}</dd><dt>VAT (20%)</dt><dd>${m2(q.vat)}</dd><dt class="t">Total</dt><dd class="t">${m2(q.total)}</dd></dl>
    <div class="doc-inc"><b>What’s included</b><ul>${q.included.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>
    ${c.notes ? `<div class="doc-terms"><b style="color:#2B3A40">Note:</b> ${esc(c.notes)}</div>` : ''}
    <div class="doc-terms">${qTerms(q).join(' ')}</div>
    <div class="doc-foot"><span>I Love Coffee · Roaming Roast, the campus coffee cart</span><span>${QNUM}</span></div></div>`;
  const pct = q.r.quote ? q.keep / q.r.quote : 0;
  const flags = (q.r.flags || []).filter(f => f[0] !== 'info').map(([k, t]) => `<div class="iflag ${k}">${t}</div>`).join('') + (q.keep < 0 && !q.r.flags ? '<div class="iflag bad">Below the price floor: do not send this quote.</div>' : '') + (q.r.kind === 'ba' && !q.r.capOk ? '<div class="iflag warn">Too many drinks for two baristas in this time: add hours.</div>' : '');
  document.getElementById('qint').innerHTML = `<div class="internal-h"><h2>For ILC only</h2><small>Not included in the email or PDF</small></div>
    <div class="ikpis"><div><small>ILC keeps</small><b class="${q.keep >= 0 ? 'g' : 'l'}">${m0(q.keep)}</b></div><div><small>Cost to deliver</small><b>${m0(q.r.floor)}</b></div><div><small>Paid Deaf work hours</small><b>${(+q.r.deafHours).toFixed(1).replace('.0', '')}</b></div></div>
    <div class="iflags">${flags || `<div class="iflag">Above the price floor: ${Math.round(pct * 100)}% of the price is left after delivery costs.</div>`}</div>`;
}
function qEmail() {
  const q = qCalc(), c = Q.client, first = (c.contact || '').trim().split(/\s+/)[0];
  const when = c.date ? ` on ${fmtDate(c.date)}` : '', where = c.venue ? ` at ${c.venue}` : '';
  const subject = `Your quote for a ${q.title.toLowerCase()} – I Love Coffee (${QNUM})`;
  const cell = 'padding:10px 0;border-bottom:1px solid #EEF2F3;font-size:14px;color:#2B3A40;';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0E1B20;max-width:600px;line-height:1.55">
<p style="margin:0 0 14px">Hi ${esc(first || 'there')},</p>
<p style="margin:0 0 18px">Thank you for thinking of I Love Coffee. Here is your quote for a ${esc(q.title.toLowerCase())}${esc(when)}${esc(where)}.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin:0 0 6px">
<tr><td style="padding:0 0 8px;border-bottom:2px solid #164350;font-size:12px;font-weight:bold;color:#164350">Item</td><td style="padding:0 0 8px;border-bottom:2px solid #164350;font-size:12px;font-weight:bold;color:#164350;text-align:right">Amount</td></tr>
${q.lines.map(l => `<tr><td style="${cell}">${esc(l[0])}${l[2] > 1 ? ` × ${l[2]}` : ''}${l[1] ? `<br><span style="font-size:12px;color:#7A888E">${esc(l[1])}</span>` : ''}</td><td style="${cell}text-align:right;white-space:nowrap">${m2(l[2] * l[3])}</td></tr>`).join('')}
<tr><td style="padding:10px 0 2px;font-size:14px;color:#66757B">Subtotal</td><td style="padding:10px 0 2px;font-size:14px;color:#66757B;text-align:right">${m2(q.sub)}</td></tr>
<tr><td style="padding:2px 0;font-size:14px;color:#66757B">VAT (20%)</td><td style="padding:2px 0;font-size:14px;color:#66757B;text-align:right">${m2(q.vat)}</td></tr>
<tr><td style="padding:10px 0 0;font-size:17px;font-weight:bold;color:#0E1B20">Total</td><td style="padding:10px 0 0;font-size:17px;font-weight:bold;color:#0E1B20;text-align:right">${m2(q.total)}</td></tr></table>
<p style="margin:22px 0 6px;font-weight:bold;color:#164350">What’s included</p>
<ul style="margin:0 0 18px;padding-left:20px;color:#2B3A40">${q.included.map(i => `<li style="margin:0 0 4px">${esc(i)}</li>`).join('')}</ul>
${c.notes ? `<p style="margin:0 0 14px"><b>Note:</b> ${esc(c.notes)}</p>` : ''}
<p style="margin:0 0 18px;font-size:12px;color:#7A888E">${qTerms(q).join(' ')} Quote reference ${QNUM}.</p>
<p style="margin:0 0 4px">To confirm, just reply to this email and we will send the booking details and invoice.</p>
<p style="margin:18px 0 0">Best wishes,<br><b>Gary Hopkins</b><br>I Love Coffee · Roaming Roast</p></div>`;
  const text = [`Hi ${first || 'there'},`, '', `Thank you for thinking of I Love Coffee. Here is your quote for a ${q.title.toLowerCase()}${when}${where}.`, '',
    ...q.lines.map(l => `${l[0]}${l[2] > 1 ? ` × ${l[2]}` : ''}: ${m2(l[2] * l[3])}`), `Subtotal: ${m2(q.sub)}`, `VAT (20%): ${m2(q.vat)}`, `Total: ${m2(q.total)}`, '',
    'What’s included:', ...q.included.map(i => `• ${i}`), ...(c.notes ? ['', `Note: ${c.notes}`] : []), '', `${qTerms(q).join(' ')} Quote reference ${QNUM}.`, '',
    'To confirm, just reply to this email and we will send the booking details and invoice.', '', 'Best wishes,', 'Gary Hopkins', 'I Love Coffee · Roaming Roast'].join('\n');
  return { subject, html, text };
}
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 3200); }
async function copyRich(html, text) {
  try { if (navigator.clipboard && window.ClipboardItem) { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]); return true; } } catch (e) { }
  try { const buf = document.getElementById('copy-buf'); buf.innerHTML = html; const rg = document.createRange(); rg.selectNodeContents(buf); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg); const ok = document.execCommand('copy'); sel.removeAllRanges(); buf.innerHTML = ''; return ok; } catch (e) { return false; }
}
document.getElementById('q-copy').onclick = async () => { const e = qEmail(); const ok = await copyRich(`<p style="font-family:Arial,sans-serif;font-size:12px;color:#7A888E;margin:0 0 12px">Subject: ${esc(e.subject)}</p>` + e.html, `Subject: ${e.subject}\n\n${e.text}`); toast(ok ? 'Email copied. Paste it into Outlook or Gmail.' : 'Copying is blocked here. Use “Open in email app” instead.'); };
document.getElementById('q-mail').onclick = () => { const e = qEmail(); const a = document.createElement('a'); a.href = `mailto:${encodeURIComponent(Q.client.email || '')}?subject=${encodeURIComponent(e.subject)}&body=${encodeURIComponent(e.text)}`; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); };
document.getElementById('q-pdf').onclick = () => { document.body.classList.add('print-quote'); const done = () => document.body.classList.remove('print-quote'); window.addEventListener('afterprint', done, { once: true }); window.print(); setTimeout(done, 1500); };

/* ---------- DEALS ---------- */
function dealPresets() {
  const sc = G.ol, ba = C.quoteBrand(C.P('B01', sc), C.P('B02', sc), C.P('B03', sc), C.P('B04', sc), sc);
  const h8 = C.P('H08', sc), h7 = C.P('H07', sc), tr = C.P('T25', sc);
  return [
    ['Booked Standard, corporate', 'Company or LSE department', { fee: C.P('T07', sc), minimum: 0, share: 0, rent: 0, guests: 0, free: C.P('T08', sc), paid: C.P('T10', sc), team: 'b', transport: tr }],
    ['Booked Standard, community', 'Student society or SU', { fee: C.P('T06', sc), minimum: 0, share: 0, rent: 0, guests: 0, free: C.P('T08', sc), paid: C.P('T10', sc), team: 'b', transport: tr }],
    ['Pay as you go, community', 'Guests pay; client tops up to £450', { fee: 0, minimum: C.P('T01', sc), share: 0, rent: 0, guests: C.P('T16', sc), free: 0, paid: C.P('T10', sc), team: 'b', transport: tr }],
    ['Selling day: host pays a fee', 'Host fee plus student sales', { fee: C.P('H01', sc) * (1 - C.P('H10', sc) * C.P('H09', sc)), minimum: 0, share: C.P('H14', sc), rent: C.P('H15', sc), guests: h8, free: 0, paid: h7, team: 'b', transport: tr }],
    ['Selling day: host guarantees sales', 'Students pay; host tops up to £600', { fee: 0, minimum: C.P('H02', sc), share: C.P('H14', sc), rent: C.P('H15', sc), guests: h8, free: 0, paid: h7, team: 'b', transport: tr }],
    ['Selling day: sponsor makes coffee £2', 'Sponsor pays the rest plus a fee', { fee: C.P('H04', sc), minimum: 0, share: C.P('H14', sc), rent: C.P('H15', sc), guests: h8 * C.P('H05', sc), free: 0, paid: h7, team: 'b', transport: tr }],
    ['Brand activation day', 'Brand pays a day rate', { fee: ba.quote, minimum: 0, share: 0, rent: 0, guests: 0, free: C.P('B03', sc), paid: C.P('B02', sc), team: 'a', transport: tr }],
    ['Selling day with no help', 'Students only', { fee: 0, minimum: 0, share: C.P('H14', sc), rent: C.P('H15', sc), guests: h8, free: 0, paid: h7, team: 'b', transport: tr }],
    ['Trading pitch, 17.5% share', 'Host takes a share of sales', { fee: 0, minimum: 0, share: 0.175, rent: 0, guests: 120, free: 0, paid: 6.25, team: 'b', transport: tr }]
  ];
}
const D = { cmp: [3, 4], t: {} };
const DSHORT = [['Booked event', 'Standard, company rate'], ['Booked event', 'Standard, society rate'], ['Booked event', 'Pay as you go, society'], ['Selling day', 'Host pays a fee'], ['Selling day', 'Host guarantees sales'], ['Selling day', 'Sponsor’s £2 coffee'], ['Brand day', 'Brand activation day'], ['Selling day', 'No help: students only'], ['Selling day', 'Pitch: host takes 17.5%']];
const dOpts = cur => ['Booked event', 'Selling day', 'Brand day'].map(g => `<optgroup label="${g}">${DSHORT.map((s, k) => s[0] === g ? `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(s[1])}</option>` : '').join('')}</optgroup>`).join('');
const DTERMS = [['fee', 'Fixed fee to ILC', '£', 10], ['minimum', 'Sales the host guarantees', '£', 25], ['share', 'Host’s share of sales', '%', 1], ['rent', 'Rent for the day', '£', 5], ['guests', 'Drinks sold to guests', '', 5], ['free', 'Free drinks paid by the client', '', 10], ['paid', 'Paid hours per person', 'h', 0.5], ['transport', 'Travel', '£', 5]];
function dTerms(i) { if (!D.t[i]) D.t[i] = { ...dealPresets()[i][2] }; return D.t[i]; }
function dInit() { D.t = {}; dRender(); }
function dRender() {
  const pr = dealPresets(), res = pr.map((p, i) => C.deal(D.cmp.includes(i) ? dTerms(i) : p[2], G.ol));
  const order = pr.map((p, i) => i).sort((x, y) => res[y].result - res[x].result), mx = Math.max(1, ...res.map(r => Math.abs(r.result)));
  const list = document.getElementById('d-list');
  list.innerHTML = order.map(i => { const on = D.cmp.includes(i), r = res[i];
    return `<div class="drow2 ${on ? 'on' : ''}"><button type="button" class="dpick" data-i="${i}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} comparison: ${esc(pr[i][0])}">${on ? '✓' : '+'}</button><span><small class="dgrp">${DSHORT[i][0]}</small><b>${DSHORT[i][1]}</b><small>${pr[i][1]}</small></span><span class="dtrack"><i class="${r.result >= 0 ? 'g' : 'l'}" style="width:${(Math.abs(r.result) / mx * 48).toFixed(1)}%"></i></span><span class="val ${r.result >= 0 ? 'g' : 'l'}">${m0(r.result)}</span></div>`; }).join('');
  list.querySelectorAll('.dpick').forEach(b => b.onclick = () => { const i = +b.dataset.i;
    if (D.cmp.includes(i)) { if (D.cmp.length > 1) D.cmp = D.cmp.filter(x => x !== i); else toast('Keep at least one deal in the comparison.'); }
    else { if (D.cmp.length >= 2) { toast('Two deals side by side: untick one first.'); return; } D.cmp.push(i); }
    dRender(); });
  const cols = D.cmp.map(i => ({ i, name: pr[i][0], t: dTerms(i), r: res[i] }));
  const RES = [['ILC revenue', c => c.r.revenue], ['Coffee sales (ex VAT)', c => c.r.sales], ['Staff', c => -c.r.staff], ['Coffee, milk, cups and fees', c => -c.r.drinks], ['Host’s share and rent', c => -c.r.host], ['Travel', c => -c.r.transport]];
  const two = cols.length === 2, win = two && Math.abs(cols[0].r.result - cols[1].r.result) > 0.5 ? (cols[0].r.result > cols[1].r.result ? 0 : 1) : -1;
  const betterIdx = f => two ? (Math.abs(f(cols[0]) - f(cols[1])) < 0.5 ? -1 : (f(cols[0]) > f(cols[1]) ? 0 : 1)) : -1;
  let h = two ? `<div class="dc-banner">${win < 0 ? 'Both deals leave ILC with the same amount per day.' : `<b>${esc(DSHORT[cols[win].i][1])}</b> earns ILC <b class="g">${m0(Math.abs(cols[0].r.result - cols[1].r.result))} more</b> per day than <b>${esc(DSHORT[cols[1 - win].i][1])}</b>.`}</div>` : '';
  h += `<div class="grid-2 dc-grid">${cols.map((c, j) => `<div class="card dc ${win === j ? 'win' : ''}">
    <div class="dc-h"><label class="dsel-l"><span>Deal ${j + 1} · ${DSHORT[c.i][0]}</span><select class="dsel" data-col="${j}" aria-label="Deal ${j + 1}">${dOpts(c.i)}</select></label><small>${esc(pr[c.i][1])}</small></div>
    <div class="dc-res ${c.r.result >= 0 ? 'g' : 'l'}"><small>ILC keeps from one day</small><b>${sg(c.r.result)}</b><span><span class="chip3 ${c.r.result >= 0 ? 'g' : 'l'}">${c.r.verdict}</span>${win === j ? '<span class="crown">Earns more</span>' : ''}</span></div>
    <h3 class="dc-sub">Terms</h3><div class="dc-rows">${DTERMS.map(([k, lab, u, st]) => `<label class="dc-row"><span>${lab}</span><span class="dc-in">${u === '£' ? '<i>£</i>' : ''}<input type="number" step="${st}" data-i="${c.i}" data-k="${k}" value="${(k === 'guests' || k === 'free') ? Math.round(c.t[k]) : +(u === '%' ? c.t[k] * 100 : c.t[k]).toFixed(2)}">${u && u !== '£' ? `<i>${u}</i>` : ''}</span></label>`).join('')}<label class="dc-row"><span>Team</span><select data-i="${c.i}" data-k="team"><option value="b" ${c.t.team === 'b' ? 'selected' : ''}>Deaf barista + helper</option><option value="a" ${c.t.team === 'a' ? 'selected' : ''}>Two baristas</option></select></label></div>
    <h3 class="dc-sub">Where the money goes</h3><div class="dc-rows">${RES.map(([lab, f]) => `<div class="dc-row ${betterIdx(f) === j ? 'better' : ''}"><span>${lab}</span><b>${m0(f(c))}</b></div>`).join('')}<div class="dc-row ${betterIdx(x => x.t.paid) === j ? 'better' : ''}"><span>Paid hours for Deaf staff</span><b>${(+c.t.paid).toFixed(1)} h</b></div></div>
    <div class="dc-act"><button type="button" class="btn primary dplan" data-i="${c.i}">Use in my year plan</button><button type="button" class="btn dmail" data-i="${c.i}">Copy offer email</button><button type="button" class="lnk dreset" data-i="${c.i}">Reset terms</button>${cols.length > 1 ? `<button type="button" class="lnk drem" data-col="${j}">Remove</button>` : ''}</div></div>`).join('')}${cols.length < 2 ? '<button type="button" class="dadd" id="d-add">+ Add a deal to compare</button>' : ''}</div>`;
  const tb = document.getElementById('d-cmp'); tb.innerHTML = h;
  tb.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => { const v = parseFloat(inp.value); if (isNaN(v)) return; const t = dTerms(+inp.dataset.i); t[inp.dataset.k] = inp.dataset.k === 'share' ? v / 100 : v; dRender(); });
  tb.querySelectorAll('select[data-k]').forEach(s => s.onchange = () => { dTerms(+s.dataset.i).team = s.value; dRender(); });
  tb.querySelectorAll('.dreset').forEach(b => b.onclick = () => { delete D.t[+b.dataset.i]; dRender(); });
  tb.querySelectorAll('.dmail').forEach(b => b.onclick = () => dOffer(+b.dataset.i));
  tb.querySelectorAll('.dplan').forEach(b => b.onclick = () => dealToPlan(+b.dataset.i));
  tb.querySelectorAll('.dsel').forEach(s => s.onchange = () => { const j = +s.dataset.col, k = +s.value, at = D.cmp.indexOf(k); if (at >= 0) D.cmp[at] = D.cmp[j]; D.cmp[j] = k; dRender(); });
  tb.querySelectorAll('.drem').forEach(b => b.onclick = () => { D.cmp.splice(+b.dataset.col, 1); dRender(); });
  const add = document.getElementById('d-add'); if (add) add.onclick = () => { const k = order.find(x => !D.cmp.includes(x)); if (k !== undefined) { D.cmp.push(k); dRender(); } };
}
async function dOffer(i) {
  const name = dealPresets()[i][0], t = dTerms(i), hrs = Math.max(1, t.paid - 2);
  const terms = [t.fee > 0.5 ? `a fixed fee of ${m0(t.fee)} (plus VAT)` : null, t.minimum > 0.5 ? `a sales guarantee of ${m0(t.minimum)}, with you topping up any shortfall` : null, t.share > 0.001 ? `${Math.round(t.share * 100)}% of coffee sales paid to you` : null, t.rent > 0.5 ? `rent of ${m0(t.rent)} for the day` : null, t.free > 0 ? `${Math.round(t.free)} drinks for your guests, included in the price` : null].filter(Boolean);
  const items = [`About ${hrs} hours of service, plus set-up and pack-down`, 'A team of two: a Deaf barista and a trained team member', 'A visual sign menu so customers can order in British Sign Language', 'A short impact report on the paid hours of work created for Deaf staff'];
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0E1B20;max-width:600px;line-height:1.55"><p>Hello,</p><p>Thank you for your interest in hosting <b>Roaming Roast</b>, I Love Coffee’s campus coffee cart run by Deaf baristas. Here is what we propose for the day (${esc(name.toLowerCase())}):</p><ul>${terms.map(x => `<li>${esc(x)}</li>`).join('') || '<li>Students and staff buy coffee at our usual prices</li>'}</ul><p style="font-weight:bold;color:#164350;margin-bottom:4px">What we bring</p><ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul><p>If this works for you, just reply with a date and we will confirm the details.</p><p>Best wishes,<br><b>Gary Hopkins</b><br>I Love Coffee · Roaming Roast</p></div>`;
  const text = ['Hello,', '', `Thank you for your interest in hosting Roaming Roast, I Love Coffee’s campus coffee cart run by Deaf baristas. Here is what we propose for the day (${name.toLowerCase()}):`, ...(terms.length ? terms : ['Students and staff buy coffee at our usual prices']).map(x => '• ' + x), '', 'What we bring:', ...items.map(x => '• ' + x), '', 'If this works for you, just reply with a date and we will confirm the details.', '', 'Best wishes,', 'Gary Hopkins', 'I Love Coffee · Roaming Roast'].join('\n');
  const ok = await copyRich(html, text); toast(ok ? 'Offer email copied. Paste it into Outlook or Gmail.' : 'Copying is blocked here. Try again in a normal browser tab.');
}

/* ---------- STAFF AND PLACEMENTS ---------- */
const PL = { charge: 23, perWeek: 30, weeks: 46 };
function setIn(id, val) { ENG.set(id, SCX[G.ol], val); modelChanged(); }
function sInit() {
  const i = SCX[G.ol], g0 = id => ENG.get(id, i);
  const f = document.getElementById('s-form'); f.innerHTML = `<div class="card-h"><h2>Pay and contract</h2><span class="sub">Saved in the model (${SCN[G.ol][0]} scenario)</span></div>`;
  const g = el('div', { class: 'fields2' }); f.appendChild(g);
  const sel = (id, lab, opts) => { const l = el('label', { class: 'field' }, `<span>${lab}</span><select>${opts.map(([v, t]) => `<option value="${esc(v)}" ${String(g0(id)) === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`); l.querySelector('select').onchange = e => setIn(id, e.target.value); g.appendChild(l); };
  const num = (id, lab, step, pct) => { const l = el('label', { class: 'field' }, `<span>${lab}</span><input type="number" step="${step}" value="${+((g0(id) || 0) * (pct ? 100 : 1)).toFixed(4)}">`); l.querySelector('input').onchange = e => { const v = parseFloat(e.target.value); if (!isNaN(v)) setIn(id, pct ? v / 100 : v); }; g.appendChild(l); };
  sel('S15', 'Pay rate for all cart work', [['London Living Wage', 'London Living Wage'], ['National Living Wage', 'National Living Wage (from April 2027)']]);
  sel('S16', 'Pay basis', [['Employed', 'Employed (recommended)'], ['Freelance', 'Freelance']]);
  num('S01', 'London Living Wage (£ an hour)', 0.05); num('S01d', 'National Living Wage (£ an hour)', 0.05);
  num('S01c', 'Minimum wage, age 18–20 (£ an hour)', 0.05); num('S13', 'Wage growth a year (%)', 0.1, true);
  num('S09', 'Paid coordinator time (% of hours)', 0.5, true);
  const c = el('label', { class: 'check', style: 'margin-top:12px' }, `<input type="checkbox" ${g0('S12') === 'Yes' ? 'checked' : ''}> ILC claims the Employment Allowance (covers employer National Insurance)`);
  c.querySelector('input').onchange = e => setIn('S12', e.target.checked ? 'Yes' : 'No'); f.appendChild(c);
  const p = document.getElementById('p-form'); p.innerHTML = '<div class="card-h"><h2>Placement with a host</h2><span class="sub">Like ILC’s WeWork placements</span></div>';
  const ctl = el('div', { class: 'ctlbar', style: 'padding:0;margin:0;flex-direction:column' }); p.appendChild(ctl);
  [['charge', 'Charge to the host per hour', 15, 35, 0.5, v => m2(v)], ['perWeek', 'Hours a week', 4, 40, 1, v => v], ['weeks', 'Weeks a year', 10, 52, 1, v => v]].forEach(([k, lab, mn, mx, st, fmt]) => {
    const l = el('div', { class: 'qctl' }, `<span class="ql">${lab}</span><span class="bigstep"><button type="button" aria-label="Less: ${lab}">−</button><output>${fmt(PL[k])}</output><button type="button" aria-label="More: ${lab}">+</button></span>`);
    const [m, p] = l.querySelectorAll('button'), o = l.querySelector('output');
    const upd = v => { PL[k] = Math.min(mx, Math.max(mn, +(v).toFixed(2))); o.textContent = fmt(PL[k]); m.disabled = PL[k] <= mn; p.disabled = PL[k] >= mx; sRender(); };
    m.onclick = () => upd(PL[k] - st); p.onclick = () => upd(PL[k] + st); m.disabled = PL[k] <= mn; p.disabled = PL[k] >= mx; ctl.appendChild(l); });
  sRender();
}
function sRender() {
  const sc = G.ol, i = SCX[sc], llw = ENG.get('S15', i) === 'London Living Wage';
  const opt = { wage: llw ? C.P('S01', sc) : C.P('S01d', sc), helperWage: llw ? C.P('S01', sc) : C.P('S01c', sc), hoursB: MODEL.rules.hrsB, hoursH: MODEL.rules.hrsH, freelance: ENG.get('S16', i) === 'Freelance', ea: ENG.get('S12', i) === 'Yes', presenter: C.P('S17', sc) };
  const b = C.staffCost(opt).barista, total = C.P('S02', sc), k = b.perHour ? total / b.perHour : 1;
  const parts = [['Wage', opt.wage, '#059669'], ['Holiday pay', b.gross / opt.hoursB - opt.wage, '#34D399'], ['Employer National Insurance', b.ni / opt.hoursB, '#F59E0B'], ['Employer pension', b.pen / opt.hoursB, '#6366F1']].map(p => [p[0], Math.max(0, p[1]) * k, p[2]]);
  document.getElementById('s-out').innerHTML = `<div class="card-h"><h2>What one hour of a barista really costs</h2><span style="font-size:1.6rem;font-weight:700">${m2(total)}</span></div><div class="bk">${parts.map(p => `<i style="width:${(p[1] / (total || 1) * 100).toFixed(1)}%;background:${p[2]}"></i>`).join('')}</div>${parts.map(p => `<div class="legrow"><span><i style="background:${p[2]}"></i>${p[0]}</span><b>${m2(p[1])}</b></div>`).join('')}`;
  document.getElementById('s-teams').innerHTML = `<div class="tile tile-hero"><span class="tl">One barista, per hour</span><span class="tv">${m2(total)}</span><span class="ts">wage ${m2(opt.wage)} plus costs</span></div>` + tileHtml('Deaf barista + helper', m2(C.teamB(sc)), 'per hour · most bookings') + tileHtml('Two baristas', m2(C.teamA(sc)), 'per hour · large events') + tileHtml('Workshop team', m2(C.T3(MODEL.teamC, sc)), 'per hour · with a Deaf presenter');
  const pl = C.placement({ ...PL, cost: total }, sc), cap = C.P('LS03', sc) * (C.P('LS04', sc) + C.plan(yDefaults(), sc).yrs[0].rev);
  document.getElementById('p-hero').innerHTML = heroHtml('One placed Deaf barista earns ILC', `${m0(pl.annual)} a year`, `${Math.round(pl.hours).toLocaleString('en-GB')} paid hours · ${pl.fte.toFixed(2)} of a full-time job · ${m2(pl.margin)} an hour`) + `<span class="hs" style="color:${pl.hostCharge <= cap ? '#B7F0D8' : '#FFB4A6'}">${pl.hostCharge <= cap ? '✓ Within LSE’s 30% supplier rule' : '✗ Over LSE’s 30% supplier rule: exemption needed'}</span>`;
}

/* ---------- START-UP MONEY ---------- */
const U = { route: 'Free-on-loan', wc: null };
const ROUTES = [['Free-on-loan', 'Machine on loan', 'A roaster lends the machine for a monthly fee'], ['Lease', 'Lease the machine', 'Spread the cost in monthly payments'], ['Buy', 'Buy everything', 'Highest cost up front, nothing after']];
function uInit() {
  if (U.wc === null) U.wc = Math.max(0, MODEL.fundNeedBase - MODEL.launch[1]);
  const f = document.getElementById('u-form'); f.innerHTML = '';
  numberField(f, { id: 'u-wc', label: 'Cash buffer for slow months and late payers (£)', value: Math.round(U.wc), step: 50, onInput: v => { U.wc = v; uRender(); } });
  uRender();
}
function inputEditor(box, rows) {
  const i = SCX[G.ol], ch = new Set(ENG.changes().map(c => c.id + '|' + c.i));
  box.innerHTML = `<div class="ie-grid">` + rows.map(([title, list]) => `<div class="ie-card"><div class="ie-h"><h3>${title}</h3><span class="sub">${list.length} input${list.length === 1 ? '' : 's'}</span></div><div class="ie-cols"><span>Assumption</span><span>${SCN[G.ol][0]}</span></div>${list.map(r => { const val = ENG.get(r.id, i), on = ch.has(r.id + '|' + i), pct = r.unit === '%';
    const ctl = !r.editable[i] ? `<span class="calc">${esc(miCalc(r, val))}</span>` : (typeof r.orig[i] === 'number' ? `<input type="number" step="any" data-ie="${r.id}" value="${esc(miShow(r, val))}" aria-label="${esc(r.name)}">` : `<input type="text" data-ie="${r.id}" value="${esc(val ?? '')}" aria-label="${esc(r.name)}">`);
    return `<div class="ie-row ${on ? 'is-ch' : ''}"><span class="ie-n"><b>${esc(r.name)}</b><small>${esc(r.id)}${r.unit ? ' · ' + esc(r.unit) : ''}</small></span><span class="ie-v">${ctl}${on ? `<small class="was">was ${esc(miShow(r, r.orig[i]))}</small>` : ''}</span></div>`; }).join('')}</div>`).join('') + `</div><p class="sub" style="margin-top:10px">Changes apply to the ${SCN[G.ol][0]} scenario. Every page and the Financial model page use them straight away. Grey values are calculated by the model (for example the cart and kit from its equipment price list).</p>`;
  box.querySelectorAll('[data-ie]').forEach(inp => inp.onchange = () => { const r = ENG.byId[inp.dataset.ie]; let v = inp.value; if (inp.type === 'number') { v = parseFloat(v); if (isNaN(v)) return; if (r.unit === '%') v /= 100; } ENG.set(r.id, SCX[G.ol], v); modelChanged(); toast(`Saved to the model (${r.id}).`); });
}
function uRender() {
  const box = document.getElementById('u-routes');
  box.innerHTML = ROUTES.map(([k, n, d]) => { const s = C.startup(k, G.ol, U.wc); return `<button type="button" class="route ${k === U.route ? 'on' : ''}" data-r="${k}" aria-pressed="${k === U.route}"><b>${n}</b><small>${d}</small><span class="rc">Up front <b>${m0(s.parts[0][1])}</b> · 3 years <b>${m0(s.three[k])}</b></span></button>`; }).join('');
  box.querySelectorAll('.route').forEach(b => b.onclick = () => { U.route = b.dataset.r; uRender(); });
  const u = C.startup(U.route, G.ol, U.wc), rn = ROUTES.find(r => r[0] === U.route)[1];
  document.getElementById('u-hero').innerHTML = heroHtml('Money needed before the first sale', m0(u.total), `${rn} · ${u.yearly > 0.5 ? m0(u.yearly) + ' a year in machine payments' : 'no machine payments after launch'}`);
  const cols = ['#059669', '#34D399', '#6366F1', '#F59E0B', '#94A3B8'], items = [...u.parts, ['Cash buffer', u.wc]], mx = Math.max(1, ...items.map(p => p[1]));
  document.getElementById('u-bars').innerHTML = items.map((p, i) => `<div class="hbar"><span>${p[0]}</span><span class="tr"><i style="width:${(p[1] / mx * 100).toFixed(1)}%;background:${cols[i]}"></i></span><b>${m0(p[1])}</b></div>`).join('');
  const idx = { worst: 1, base: 2, best: 3 }[G.ol], src = Object.fromEntries(MODEL.sources.map(s => [s[0], +s[idx] || 0]));
  const steps = [['ILC’s own money', 'Shows commitment first; the cheapest money', m0(src["ILC's own cash"] || 0) + (src["ILC's own cash"] ? '' : ' assumed')],
    ['Machine on loan', 'Avoids buying the coffee machine', 'saves ' + m0(src['Free-on-loan machine (avoids buying)'] || 0)],
    ['Sponsorship', 'Brands already pay for activations', m0(src['Sponsorship per year'] || 0) + ' a year'],
    ['Crowdfunding with match funding', 'Raises money and awareness together', m0(src['Crowdfunding (one-off)'] || 0) + ' + ' + m0(src['Match funding on crowdfunding (one-off)'] || 0)],
    ['Grants', 'Most need a CIC or charity arm', (src['Grants per year'] || 0) > 0 ? m0(src['Grants per year']) + ' a year' : 'to apply for'],
    ['Host funding for Deaf hours', 'Hosts with inclusion budgets', (src['Host funding for Deaf hours'] || 0) > 0 ? m0(src['Host funding for Deaf hours']) : 'to ask for'],
    ['Loans', 'Last: repayments strain cash', 'not needed']];
  U.steps = steps; U.last = u; U.rn = rn;
  const ue = document.getElementById('u-edit'); if (ue) inputEditor(ue, [['Set-up', ENG.INPUTS.filter(r => r.cat === 'Set-up')], ['Coffee machine and kit', ENG.INPUTS.filter(r => r.cat === 'Kit')], ['Running costs', ENG.INPUTS.filter(r => r.cat === 'Running')], ['Funding', ENG.INPUTS.filter(r => ['G03', 'Z01', 'G01'].includes(r.id))]]);
  document.getElementById('u-ladder').innerHTML = steps.map((s, i) => `<div class="ladder"><span class="n">${i + 1}</span><span class="tx"><b>${s[0]}</b><small>${s[1]}</small></span><span class="am">${s[2]}</span></div>`).join('');
}
document.getElementById('u-copy').onclick = async () => {
  const u = U.last, rows = [...u.parts, ['Cash buffer', u.wc]];
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0E1B20;max-width:600px;line-height:1.55"><p style="font-weight:bold;color:#164350;margin:0 0 6px">Roaming Roast: start-up money (${esc(SCN[G.ol][0].toLowerCase())} scenario)</p><p style="margin:0 0 10px">We need about <b>${m0(u.total)}</b> before the first sale (${esc(U.rn.toLowerCase())}).</p><table role="presentation" style="border-collapse:collapse;width:100%;margin:0 0 12px">${rows.map(r => `<tr><td style="padding:5px 0;border-bottom:1px solid #EEF2F3">${esc(r[0])}</td><td style="padding:5px 0;border-bottom:1px solid #EEF2F3;text-align:right">${m0(r[1])}</td></tr>`).join('')}</table><p style="font-weight:bold;color:#164350;margin:0 0 6px">How we plan to raise it, cheapest first</p><ol>${U.steps.map(s => `<li>${esc(s[0])}: ${esc(s[2])}</li>`).join('')}</ol></div>`;
  const text = [`Roaming Roast: start-up money (${SCN[G.ol][0].toLowerCase()} scenario)`, `We need about ${m0(u.total)} before the first sale (${U.rn.toLowerCase()}).`, '', ...rows.map(r => `${r[0]}: ${m0(r[1])}`), '', 'How we plan to raise it, cheapest first:', ...U.steps.map((s, i) => `${i + 1}. ${s[0]}: ${s[2]}`)].join('\n');
  const ok = await copyRich(html, text); toast(ok ? 'Funding summary copied.' : 'Copying is blocked here. Try again in a normal browser tab.');
};

/* ---------- HOME + ROUTING + OUTLOOK ---------- */
function hRender() {
  const sc = G.ol, vol = Y.vol || yDefaults(), p = C.plan(vol, sc), ys = p.yrs, edited = ENG.changes().some(c => Object.values(QID).includes(c.id) && c.i === SCX[sc]);
  const hr = new Date().getHours(); document.getElementById('o-greet').textContent = `Good ${hr < 12 ? 'morning' : hr < 18 ? 'afternoon' : 'evening'}, Gary`;
  scnCards('o-scn'); bmCards('o-bm');
  const routeName = C.P('E05', sc) || 'Free-on-loan', u = C.startup(routeName, sc, Math.max(0, MODEL.fundNeedBase - MODEL.launch[1]));
  document.getElementById('o-hero').innerHTML = heroHtml(edited ? 'Your plan: operating profit, Year 1' : 'Operating profit, Year 1', m0(ys[0].profit), `${m0(ys[2].profit)} by Year 3 · ${p.pays ? 'pays for itself every year' : 'makes a loss in at least one year'}`, ys.map(y => y.profit));
  document.getElementById('o-kpis').innerHTML = tileHtml('Revenue, Year 1', m0(ys[0].rev), `${m0(ys[2].rev)} by Year 3`) + tileHtml('Break-even', isFinite(p.breakEven) ? `${Math.round(p.breakEven)} bookings` : 'Not reached', `${vol.bk} planned in Year 1`) +
    tileHtml('Paid hours for Deaf staff', Math.round(ys[0].deafHours).toLocaleString('en-GB'), `${Math.round(ys[2].deafHours).toLocaleString('en-GB')} by Year 3`) + tileHtml('Money to launch', m0(u.total), routeName === 'Free-on-loan' ? 'coffee machine on loan' : 'coffee machine ' + routeName.toLowerCase()) + capTiles(sc);
  const names = { bk: 'Booked events', pd: 'Campus pitch (Dévorer)', hs: 'Hosted selling days', ba: 'Brand activation days', ps: 'Pour & Sign', ss: 'Sign & Sip', em: 'Espresso martini' };
  const order = ['bk', 'pd', 'hs', 'ba', 'ps', 'ss', 'em'], cols = ['var(--mix1)', '#5B8C7A', 'var(--mix3)', 'var(--mix2)', 'var(--mix4)', 'var(--mix5)', 'var(--mix6)'];
  const W = 640, H = 240, base = 205, mx = Math.max(1, ...ys.map(y => y.rev));
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by stream for Years 1 to 3"><line x1="30" x2="${W - 30}" y1="${base}" y2="${base}" stroke="var(--line)"/>`;
  ys.forEach((y, n) => { const x = 80 + n * 190; let top = base;
    order.forEach((k, j) => { const h = (y.byStream[k] || 0) / mx * 175; top -= h; g += `<rect x="${x}" y="${top.toFixed(1)}" width="96" height="${h.toFixed(1)}" fill="${cols[j]}"><title>${names[k]}: ${m0(y.byStream[k])}</title></rect>`; });
    g += `<text class="val" x="${x + 48}" y="${(top - 8).toFixed(1)}" text-anchor="middle">${m0(y.rev)}</text><text x="${x + 48}" y="${base + 20}" text-anchor="middle">Year ${n + 1}</text>`; });
  document.getElementById('o-chart').innerHTML = g + '</svg>';
  document.getElementById('o-legend').innerHTML = order.map((k, j) => `<span><i style="background:${cols[j]}"></i>${names[k]}</span>`).join('');
}
function yDefaults_for(sc) { return { bk: C.P('Q01', sc), ba: C.P('Q02', sc), hs: C.P('Q03', sc), ss: C.P('Q04', sc), ps: C.P('Q05', sc), em: C.P('Q06', sc), g2: C.P('Q07', sc), g3: C.P('Q08', sc) }; }

const SCN = { worst: ['Cautious', 'Half the customers at most; same prices and costs'], base: ['Expected', 'The team’s central plan'], best: ['Optimistic', 'Up to 1.5× the customers; same prices and costs'] };
// v7: business model switch (Inputs BM01) and Gary's time (Capacity plan)
const BMS = { Full: ['Full', 'Every stream: bookings, hosted, brand and summer days, experiences, campus pitch'], Focused: ['Focused', 'Two routes: bookings with tiers and add-ons, plus the Dévorer pitch'] };
function bmCards(id) {
  const box = document.getElementById(id); if (!box || !ENG.byId.BM01) return; const cur = ENG.get('BM01', 1) || 'Full';
  box.innerHTML = Object.keys(BMS).map(k => `<button type="button" class="scard ${k === cur ? 'on' : ''}" data-bm="${k}" aria-pressed="${k === cur}"><span class="sc-top"><b>${BMS[k][0]} model</b>${k === cur ? '<span class="chip3 g">In use</span>' : ''}</span><span class="sub">${BMS[k][1]}</span></button>`).join('');
  box.querySelectorAll('[data-bm]').forEach(b => b.onclick = () => { const k = b.dataset.bm; if (k === (ENG.get('BM01', 1) || 'Full')) return; ENG.set('BM01', 1, k); modelChanged(); hRender(); });
}
function capTiles(sc) {
  try { const i = { worst: 0, base: 1, best: 2 }[sc], cp = 'Capacity plan';
    const [g, av, cart] = ENG.withScenario(i, () => [ENG.cellAt(cp, "Gary's hours needed a week (average)", 3), ENG.cellAt(cp, "Gary's available hours a week for the campus cart", 2), ENG.cellAt(cp, 'Cart use (share of cart days available)', 3)]);
    return tileHtml('Gary’s hours a week', `${(+g).toFixed(1)} h`, `Year 2 average; he has about ${Math.round(+av)} h`) + tileHtml('Cart use', `${Math.round(+cart * 100)}%`, 'of cart days in Year 2 (one cart)');
  } catch (e) { return ''; }
}
function scnInit() {
  document.querySelectorAll('[data-view]').forEach(sec => {
    if (sec.dataset.view === 'guide' || sec.dataset.view === 'inputs') return;
    const h = sec.querySelector('.page-head, .view-head, .intro'); if (!h || h.querySelector('.scn')) return;
    if (!h.querySelector('.ph-text')) { const w = el('div', { class: 'ph-text' }); while (h.firstChild) w.appendChild(h.firstChild); h.appendChild(w); }
    const CAT = { year: 'Plan', money: 'Plan', risk: 'Plan', selling: 'Plan', quote: 'Sell', deals: 'Sell', assist: 'Run', staff: 'Run', startup: 'Run' }[sec.dataset.view];
    if (CAT && !h.querySelector('.cat-chip')) h.querySelector('.ph-text').prepend(el('span', { class: 'cat-chip' }, CAT));
    const s = el('div', { class: 'scn' }, `<button type="button" class="scn-btn" aria-haspopup="true" aria-expanded="false"><span class="scn-dot"></span><span class="l"><small>Scenario</small><b></b></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="scn-menu" hidden>${Object.entries(SCN).map(([k, [t, d]]) => `<button type="button" data-sc="${k}"><span class="scn-dot ${k}"></span><span><b>${t}</b><small>${d}</small></span><span class="tick"></span></button>`).join('')}<div class="scn-note">Applies to every page.</div></div>`);
    h.appendChild(s);
    const btn = s.querySelector('.scn-btn'), menu = s.querySelector('.scn-menu');
    btn.onclick = e => { e.stopPropagation(); const open = menu.hidden; document.querySelectorAll('.scn-menu').forEach(m => { m.hidden = true; }); document.querySelectorAll('.scn-btn').forEach(b => b.setAttribute('aria-expanded', 'false')); menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) menu.querySelector('button').focus(); };
    menu.querySelectorAll('button[data-sc]').forEach(b => b.onclick = () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); setOutlook(b.dataset.sc); btn.focus(); });
  });
  document.addEventListener('click', e => { if (!e.target.closest('.scn')) document.querySelectorAll('.scn-menu').forEach(m => { m.hidden = true; }); });
}
function setOutlook(sc) {
  G.ol = sc;
  document.querySelectorAll('.scn').forEach(s => { s.querySelector('.scn-btn b').textContent = SCN[sc][0]; s.querySelector('.scn-btn .scn-dot').className = 'scn-dot ' + sc; s.querySelectorAll('[data-sc] .tick').forEach(t => { t.textContent = t.closest('[data-sc]').dataset.sc === sc ? '✓' : ''; }); });
  hRender(); if (Y.vol) { yBuild(); yRender(); } qInit(); dInit(); sInit(); uRender(); if (typeof mRender === 'function' && ENG) mRender(); if (typeof asRender === 'function' && ENG) asRender(); if (typeof countUp === 'function') countUp(document.querySelector('[data-view]:not([hidden])'));
  if (typeof S !== 'undefined') { S.sc = sc; S.a = { ...DATA.presets[sc] }; S.prev = null; buildAdv(); render(); }
}
const VIEWS = ['home', 'year', 'money', 'risk', 'quote', 'selling', 'deals', 'assist', 'staff', 'startup', 'inputs', 'guide'];
const LABELS = { home: 'Overview', year: 'Plan the year', money: 'Cash flow and statements', risk: 'What matters most', quote: 'Quote a booking', selling: 'Selling days', deals: 'Compare deals', assist: 'Assistant', staff: 'Staff and placements', startup: 'Start-up money', inputs: 'Financial model', guide: 'How it works' };
const appEl = document.getElementById('app'), menuBtn = document.getElementById('menu-btn');
function setNav(open) { appEl.classList.toggle('nav-open', open); menuBtn.setAttribute('aria-expanded', String(open)); }
menuBtn.onclick = () => setNav(!appEl.classList.contains('nav-open'));
document.getElementById('scrim').onclick = () => setNav(false);
function route() {
  const v = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  document.querySelectorAll('[data-view]').forEach(s => { s.hidden = s.dataset.view !== v; });
  document.querySelectorAll('.side nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + v ? 'page' : 'false'));
  document.title = (v === 'home' ? '' : LABELS[v] + ' · ') + 'I Love Coffee · Campus cart planner';
  if (v === 'assist' && typeof asRender === 'function') asRender();
  document.body.dataset.page = v; if (v === 'risk' && typeof rRender === 'function') rRender();
  if (typeof viewIn === 'function') viewIn(document.querySelector(`[data-view="${v}"]`));
  requestAnimationFrame(() => { navPill(); revealBelow(document.querySelector(`[data-view="${v}"]`)); });
  setNav(false);
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
/* command palette */
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
document.getElementById('kbd-hint').textContent = isMac ? '⌘K' : 'Ctrl K';
const CMDS = [...VIEWS.map(v => ({ t: LABELS[v], k: 'Go to', run: () => { location.hash = v; }, ico: v === 'home' ? 'home' : v })),
  { t: 'Switch outlook to Cautious', k: 'Outlook', run: () => setOutlook('worst') }, { t: 'Switch outlook to Expected', k: 'Outlook', run: () => setOutlook('base') },
  { t: 'Switch outlook to Optimistic', k: 'Outlook', run: () => setOutlook('best') }, { t: 'Print or save this page as PDF', k: 'Action', run: () => setTimeout(() => window.print(), 50) }];
const cmdk = document.getElementById('cmdk'), cIn = document.getElementById('cmdk-in'), cList = document.getElementById('cmdk-list');
let cSel = 0, cItems = [], lastFocus = null;
function cRender() {
  const q = cIn.value.trim().toLowerCase();
  cItems = CMDS.filter(c => !q || (c.t + ' ' + c.k).toLowerCase().includes(q));
  cSel = Math.min(cSel, Math.max(0, cItems.length - 1));
  cList.innerHTML = cItems.length ? cItems.map((c, i) => `<li role="option" id="cmd-${i}" aria-selected="${i === cSel}" data-i="${i}"><span>${c.t}</span><small>${c.k}</small></li>`).join('') : '<li aria-disabled="true">No matches</li>';
  cIn.setAttribute('aria-activedescendant', cItems.length ? 'cmd-' + cSel : '');
  cList.querySelectorAll('li[data-i]').forEach(li => { li.onclick = () => cRun(+li.dataset.i); li.onmousemove = () => { if (cSel !== +li.dataset.i) { cSel = +li.dataset.i; cRender(); } }; });
}
function cOpen() { lastFocus = document.activeElement; cmdk.hidden = false; cIn.value = ''; cSel = 0; cRender(); cIn.focus(); }
function cClose() { cmdk.hidden = true; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
function cRun(i) { const c = cItems[i]; cClose(); if (c) c.run(); }
document.getElementById('open-cmdk').onclick = cOpen;
cmdk.addEventListener('click', e => { if (e.target === cmdk) cClose(); });
cIn.addEventListener('input', () => { cSel = 0; cRender(); });
cIn.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); cSel = (cSel + 1) % Math.max(1, cItems.length); cRender(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); cSel = (cSel - 1 + cItems.length) % Math.max(1, cItems.length); cRender(); }
  else if (e.key === 'Enter') { e.preventDefault(); cRun(cSel); }
});
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdk.hidden ? cOpen() : cClose(); }
  else if (e.key === 'Escape') { if (!cmdk.hidden) cClose(); else { document.querySelectorAll('.scn-menu').forEach(m => { m.hidden = true; }); setNav(false); } }
});
function setTheme(t) { document.documentElement.setAttribute('data-theme', t); document.querySelectorAll('[data-theme-set]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeSet === t))); try { localStorage.setItem('ilc-theme', t); } catch (e) { } if (typeof hRender === 'function' && G.ol) hRender(); }
document.querySelectorAll('[data-theme-set]').forEach(b => b.onclick = () => setTheme(b.dataset.themeSet));
(() => { let t = 'light'; try { t = localStorage.getItem('ilc-theme') || 'light'; } catch (e) { } setTheme(t); })();
document.getElementById('ov-reset').onclick = () => { ENG.resetAll(); modelChanged(); miRender(); toast('Back to the financial model as delivered.'); };
/* ---------- CASH FLOW AND STATEMENTS (read live from the model) ---------- */
const M3 = { tab: 'is' };
const FS_TABS = [['is', 'Income statement', 'Revenue: booked events', 'NET PROFIT', 21], ['bs', 'Balance sheet', 'Cash', 'Check: balance sheet balances', 17], ['cf', 'Cash flow statement', 'Net profit', 'Check: matches the monthly cash flow', 12], ['rt', 'Ratios', 'Break-even: booked events a year', null, 11]];
const ROWC = {}; function rowOf(sheet, label, exact) { const k = sheet + '|' + label + '|' + !!exact; if (ROWC[k]) return ROWC[k];
  for (let r = 1; r <= 600; r++) { const x = ENG.cell(sheet, r, 1); if (typeof x === 'string' && (exact ? x.trim() === label : x.trim().startsWith(label))) return (ROWC[k] = r); } return null; }
const xlDate = s => new Date(Date.UTC(1899, 11, 30) + s * 864e5);
const monLab = s => typeof s === 'number' ? xlDate(s).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' }) : String(s ?? '');
const niceLab = l => String(l || '').replace(/^([A-Z][A-Z ]*[A-Z])(?=\s|\(|$)/, m => m === 'EBITDA' ? m : m.charAt(0) + m.slice(1).toLowerCase());
function moneyData() {
  return ENG.withScenario(SCX[G.ol], () => {
    const CF = 'Cash flow (monthly)', FS = 'Financial statements', cols = Array.from({ length: 37 }, (_, j) => 3 + j), c = (s, r, k) => ENG.cell(s, r, k);
    const R = l => rowOf(CF, l, true), S = l => rowOf(CF, l, false);
    const out = { months: cols.map(k => c(CF, R('Month'), k)), net: cols.map(k => c(CF, R('NET CASH FLOW'), k)), cum: cols.map(k => c(CF, R('CUMULATIVE CASH'), k)),
      sum: { low: c(CF, S('Lowest cumulative cash'), 3), need: c(CF, S('Funding ILC must arrange before launch'), 3), lowMonth: c(CF, S('Month of the lowest point'), 3), back: c(CF, S('First month cumulative cash is back above zero'), 3), end: c(CF, S('Cash at the end of month 36'), 3) }, fs: {} };
    FS_TABS.forEach(([k, , l0, l1, span]) => { out.fs[k] = []; const r0 = rowOf(FS, l0, false), r1 = (l1 && rowOf(FS, l1, false)) || (r0 + span); if (!r0) return; for (let r = r0; r <= r1; r++) { const lab = c(FS, r, 1); if (lab) out.fs[k].push({ lab: String(lab), vals: [3, 4, 5, 6].map(col => c(FS, r, col)) }); } });
    return out;
  });
}
function fsFmt(lab, v, tab) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v !== 'number') return esc(String(v));
  if (tab === 'rt') { if (/margin|growth|share|debt ratio|return|vs the/i.test(lab)) return Math.round(v * 100) + '%'; if (/months|break-even/i.test(lab)) return v.toFixed(1); return v.toFixed(2); }
  return Math.abs(v) < 0.5 ? '–' : (v < 0 ? '−£' : '£') + Math.abs(Math.round(v)).toLocaleString('en-GB');
}
function mRender() {
  if (!document.getElementById('m-chart')) return;
  const d = moneyData(), s = d.sum, back = typeof s.back === 'number' ? monLab(s.back) : String(s.back || '—');
  document.getElementById('m-kpis').innerHTML = tileHtml('Money to arrange before launch', m0(s.need || 0), 'enough to cover the lowest point, so cash never runs out') + tileHtml('Lowest cash point', m0(s.low), `in ${monLab(s.lowMonth)}`) + tileHtml('Cash back above zero', back, 'first month the running total is positive') + tileHtml('Cash at the end of Year 3', m0(s.end), 'month 36, before any funding');
  document.getElementById('m-sub').textContent = `${SCN[G.ol][0]} scenario · launch ${monLab(d.months[0])}`;
  const W = 720, H = 270, L = 52, R = 12, T = 28, B = 30, n = d.cum.length, all = [...d.cum, ...d.net, 0], mx = Math.max(...all), mn = Math.min(...all), rg = (mx - mn) || 1;
  const x = i => L + i * (W - L - R) / (n - 1), y = v => T + (mx - v) / rg * (H - T - B), bw = (W - L - R) / n * 0.6;
  let g = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Cash in the bank month by month for 36 months">`;
  [mx, (mx + mn) / 2, mn].forEach(v => { g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line-2)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${m0(v)}</text>`; });
  g += `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
  d.net.forEach((v, i) => { const y0 = y(0), y1 = y(v); g += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${Math.min(y0, y1).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y1 - y0)).toFixed(1)}" rx="2" fill="${v >= 0 ? '#10B981' : '#EF4444'}" opacity=".55"><title>${monLab(d.months[i])}: ${sg(v)} this month</title></rect>`; });
  g += `<polyline points="${d.cum.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--c-home)" stroke-width="3" stroke-linejoin="round"/>`;
  const li = d.cum.indexOf(Math.min(...d.cum)); g += `<circle cx="${x(li)}" cy="${y(d.cum[li])}" r="5" fill="var(--loss)"/><text class="val" x="${x(li) + 9}" y="${y(d.cum[li]) - 9}" text-anchor="start">Lowest ${m0(d.cum[li])}</text>`;
  g += `<circle cx="${x(n - 1)}" cy="${y(d.cum[n - 1])}" r="5" fill="var(--c-home)"/><text class="val" x="${x(n - 1) - 4}" y="${y(d.cum[n - 1]) - 9}" text-anchor="end">${m0(d.cum[n - 1])}</text>`;
  [0, 12, 24, 36].forEach(i => { g += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${monLab(d.months[i])}</text>`; });
  g += `<line id="m-hl" x1="0" x2="0" y1="${T}" y2="${H - B}" stroke="var(--ink-2)" stroke-width="1" stroke-dasharray="3 3"/><circle id="m-hd" r="6" fill="#fff" stroke="var(--c-home)" stroke-width="3"/>`;
  document.getElementById('m-chart').innerHTML = g + '</svg>';
  M3.d = d; M3.geo = { x, y, n, L, R, W };
  if (M3.idx === undefined || M3.idx >= n) M3.idx = li;
  const svg = document.querySelector('#m-chart svg');
  const pick = ev => { const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width; mShow(Math.round((px - L) / ((W - L - R) / (n - 1)))); };
  svg.onpointermove = pick; svg.onclick = pick; svg.onpointerdown = pick;
  mShow(M3.idx);
  const tabs = document.getElementById('m-tabs');
  tabs.innerHTML = FS_TABS.map(([k, lab]) => `<button type="button" role="tab" aria-selected="${k === M3.tab}" aria-pressed="${k === M3.tab}" data-t="${k}">${lab}</button>`).join('');
  tabs.querySelectorAll('button').forEach(b => b.onclick = () => { M3.tab = b.dataset.t; mRender(); });
  const rows = d.fs[M3.tab], strong = l => /^(TOTAL|GROSS|EBITDA|OPERATING|PROFIT BEFORE|NET |CLOSING|NET$)/.test(l);
  M3.rows = rows;
  document.getElementById('m-table').innerHTML = `<thead><tr><th></th>${M3.tab === 'rt' ? '<th></th>' : '<th>Launch</th>'}<th>Year 1</th><th>Year 2</th><th>Year 3</th></tr></thead><tbody>` +
    rows.map(r => r.lab.startsWith('Check') ? `<tr class="chk"><td colspan="5">${esc(r.lab)} ${r.vals.filter(v => v !== null && v !== '').map(v => esc(String(v))).slice(0, 1).join('')}</td></tr>`
      : `<tr class="${strong(r.lab) ? 'st' : ''}"><td>${esc(niceLab(r.lab))}</td>${r.vals.map(v => `<td class="${typeof v === 'number' && v < -0.5 ? 'neg' : ''}">${fsFmt(r.lab, v, M3.tab)}</td>`).join('')}</tr>`).join('') + '</tbody>';
  document.getElementById('m-note').textContent = M3.tab === 'rt' ? 'Ratios are worked out by the financial model from the statements above.' : 'Figures exclude VAT. Years run April to March; launch is the month before Year 1.';
}
function mShow(i) {
  const d = M3.d, G2 = M3.geo; if (!d) return; i = Math.max(0, Math.min(G2.n - 1, i)); M3.idx = i;
  const hl = document.getElementById('m-hl'), hd = document.getElementById('m-hd'), xx = G2.x(i), yy = G2.y(d.cum[i]);
  hl.setAttribute('x1', xx); hl.setAttribute('x2', xx); hd.setAttribute('cx', xx); hd.setAttribute('cy', yy);
  document.getElementById('m-mon').textContent = monLab(d.months[i]);
  document.getElementById('m-vals').innerHTML = `<span><small>Cash in the bank</small><b class="${d.cum[i] >= 0 ? 'g' : 'l'}">${m0(d.cum[i])}</b></span><span><small>This month</small><b class="${d.net[i] >= 0 ? 'g' : 'l'}">${sg(d.net[i])}</b></span><span><small>Month</small><b>${i === 0 ? 'Launch' : 'Month ' + i}</b></span>`;
  document.getElementById('m-prev').disabled = i <= 0; document.getElementById('m-next').disabled = i >= G2.n - 1;
}
document.getElementById('m-prev').onclick = () => mShow(M3.idx - 1);
document.getElementById('m-next').onclick = () => mShow(M3.idx + 1);
document.getElementById('m-pdf').onclick = () => window.print();
document.getElementById('m-copy').onclick = async () => {
  const lab = FS_TABS.find(t => t[0] === M3.tab)[1], rows = (M3.rows || []).filter(r => !r.lab.startsWith('Check')), hd = ['', 'Launch', 'Year 1', 'Year 2', 'Year 3'];
  const cell = 'border:1px solid #D9E1E4;padding:6px 10px;font-family:Arial,sans-serif;font-size:12px;';
  const html = `<table style="border-collapse:collapse"><tr>${hd.map(h => `<th style="${cell}background:#164350;color:#fff;text-align:${h ? 'right' : 'left'}">${h || esc(lab + ' (' + SCN[G.ol][0] + ')')}</th>`).join('')}</tr>${rows.map(r => `<tr>${[niceLab(r.lab), ...r.vals.map(v => fsFmt(r.lab, v, M3.tab).replace(/<[^>]+>/g, ''))].map((v, i) => `<td style="${cell}text-align:${i ? 'right' : 'left'};${/^(TOTAL|GROSS|EBITDA|OPERATING|NET|CLOSING)/.test(r.lab) ? 'font-weight:bold;' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</table>`;
  const text = [hd.join('\t'), ...rows.map(r => [niceLab(r.lab), ...r.vals.map(v => fsFmt(r.lab, v, M3.tab))].join('\t'))].join('\n');
  const ok = await copyRich(html, text); toast(ok ? 'Table copied: paste it into PowerPoint, Google Slides or Excel.' : 'Copying is blocked here.');
};

/* ---------- ASSISTANT: bookings, rota, supplier order, impact report ---------- */
const AS = { tab: 'booking', sev: 'Hosted selling day', sdate: '', splace: 'LSE Library plaza', oaud: 0, otype: 0, oname: '', oorg: '', doc: 'confirm', supply: 'm1', buffer: 10, impact: 'y1' };
const AS_TABS = [['today', 'This month'], ['booking', 'Booking assistant'], ['rota', 'Rota and messages'], ['supply', 'Supplier order'], ['social', 'Social media posts'], ['outreach', 'Host outreach'], ['impact', 'Impact report']];
const fmtD = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const plusDays = n => new Date(Date.now() + n * 864e5);
const SIGN = 'Best wishes,<br><b>Gary Hopkins</b><br>I Love Coffee · Roaming Roast';
const mailWrap = body => `<div style="font-family:Arial,Helvetica,sans-serif;color:#0E1B20;max-width:600px;line-height:1.55">${body}<p style="margin:18px 0 0">${SIGN}</p></div>`;
const toText = html => html.replace(/<li>/g, '• ').replace(/<\/(p|li|h3|tr)>/g, '\n').replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim();
function printDoc(html) { const p = document.getElementById('as-print'); p.innerHTML = html; document.body.classList.add('print-as'); const done = () => { document.body.classList.remove('print-as'); }; window.addEventListener('afterprint', done, { once: true }); window.print(); setTimeout(done, 1500); }
function mailto(to, subject, text) { const a = document.createElement('a'); a.href = `mailto:${encodeURIComponent(to || '')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove(); }
const AI_ICON = { today: '<path d="M4 6h16M4 12h10M4 18h7"/><path d="m15 17 2 2 4-4"/>', booking: '<rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="m4 7 8 6 8-6"/>', rota: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><path d="M16 6h5M16 10h5M17 14h4"/>', supply: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>', social: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".8" fill="currentColor"/>', outreach: '<path d="M4 12h3l9-5v10l-9-5H4z"/><path d="M7 12v5h3"/>', impact: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', summary: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4M9.5 13h5M9.5 16.5h5"/>' };
const aiSvg = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AI_ICON[k]}</svg>`;
const SKILLS = [['booking', 'Booking documents', 'Confirmation, invoice, reminder, checklist and thank-you, from the current quote'], ['rota', 'Rota and messages', 'Shifts, hours and pay, plus a message for each person'], ['supply', 'Supplier order', 'What to order from the roaster, worked out from the plan'], ['social', 'Social media posts', 'Instagram and TikTok captions for any event'], ['outreach', 'Host outreach', 'First contact, follow-up and term-package emails'], ['impact', 'Impact report', 'Deaf work hours, jobs and social value, ready to send'], ['summary', 'Business summary', 'A two-page PDF of the whole business model']];
function aiInsights() {
  const sc = G.ol, p = C.plan(yDefaults(), sc), d = moneyData(), s = d.sum, out = [];
  out.push([s.need > 0.5 ? `Cash dips to ${m0(s.low)} in ${monLab(s.lowMonth)}` : 'Cash never goes below zero', s.need > 0.5 ? `Arrange ${m0(s.need)} before launch. ${typeof s.back === 'number' ? 'Cash is positive again from ' + monLab(s.back) + '.' : 'It does not recover within three years.'}` : 'No start-up funding gap in this scenario.', 'Open cash flow', () => { location.hash = 'money'; }, 'var(--c-plan)']);
  const be = p.breakEven, plan = yDefaults().bk;
  out.push([isFinite(be) ? `${Math.round(be)} bookings cover the fixed costs` : 'Bookings never cover fixed costs', isFinite(be) ? (plan >= be ? `You plan ${plan}, so ${Math.round(plan - be)} are profit on top.` : `You plan ${plan}: ${Math.round(be - plan)} short. Add bookings or cut costs.`) : 'Each booking loses money in this scenario.', 'Plan the year', () => { location.hash = 'year'; }, plan >= be ? 'var(--c-run)' : 'var(--loss)']);
  let best = null; ['Typical weekday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach(day => DEALS.forEach(dl => { const w = bestFor(day, dl.v, 4); if (!best || w.result > best.w.result) best = { day, dl, w }; }));
  if (best) out.push([`Best selling day: ${DAYLAB[best.day]}, ${t12(best.w.start)}–${t12(best.w.end)}`, `When the ${best.dl.t.charAt(0).toLowerCase() + best.dl.t.slice(1)}: ${sg(best.w.result)} a day.`, 'See selling days', () => { location.hash = 'selling'; }, '#D4A72C']);
  const c = Q.client; out.push([c.org ? `${c.org}${c.date ? ' on ' + fmtDate(c.date) : ''}` : 'No booking in progress', c.org ? `Quote ${QNUM}: ${m2(qCalc().total)}. The confirmation and invoice are ready below.` : 'Build a quote and the confirmation, invoice and reminders write themselves.', c.org ? 'Booking documents' : 'Build a quote', c.org ? () => aiTool('booking') : () => { location.hash = 'quote'; }, 'var(--c-sell)']);
  return out;
}
function aiTool(k) {
  AS.tab = k; AS.prep = false; asRender();
  document.querySelector('.ai-work').scrollIntoView({ behavior: CALM() ? 'auto' : 'smooth', block: 'start' });

}
function asRender() {
  if (!document.getElementById('ai-ins')) return;
  if (!SKILLS.some(s => s[0] === AS.tab)) AS.tab = 'booking';
  const hr = new Date().getHours(), n = ENG.changes().length, now = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('ai-greet').innerHTML = '<svg class="ai-sp" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.8 5.6L19.5 9.5l-5.7 1.9L12 17l-1.8-5.6L4.5 9.5l5.7-1.9z"/><path d="M19 15l.9 2.6 2.6.9-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg><span>Hi Gary, I’m your assistant</span>';
  if (document.getElementById('ai-status')) document.getElementById('ai-status').innerHTML = `<span class="st-live"><i></i>Live: synced with the financial model</span><span>Scenario: <b>${SCN[G.ol][0]}</b></span><span>${n ? `<b>${n}</b> assumption${n > 1 ? 's' : ''} changed` : 'Using the model as delivered'}</span><span>Updated ${now}</span>`;
  const ins = aiInsights(); document.getElementById('ai-ins').innerHTML = ins.map((x, k) => `<div class="ai-card" style="--ic:${x[4]}"><span class="ai-dot"></span><b>${esc(x[0])}</b><p>${esc(x[1])}</p><button type="button" class="lnk" data-ins="${k}">${x[2]} →</button></div>`).join('');
  document.querySelectorAll('[data-ins]').forEach(b => b.onclick = () => ins[+b.dataset.ins][3]());
  document.getElementById('ai-tools').innerHTML = SKILLS.map(s => `<button type="button" class="ai-tool ${s[0] === AS.tab ? 'on' : ''}" data-tool="${s[0]}" aria-pressed="${s[0] === AS.tab}"><span class="ai-si">${aiSvg(s[0])}</span><span><b>${s[1]}</b><small>${s[2]}</small></span></button>`).join('');
  document.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => aiTool(b.dataset.tool));
  const sk = SKILLS.find(s => s[0] === AS.tab);
  document.getElementById('ai-panel-h').innerHTML = `<span class="ai-si">${aiSvg(sk[0])}</span><div><b>${sk[1]}</b><small>${sk[2]}</small></div><span class="ai-badge">${AS.prep ? 'Preparing…' : 'Ready'}</span>`;
  const body = document.getElementById('as-body');
  if (AS.prep) { body.innerHTML = '<div class="ai-skel"><i></i><i></i><i></i><i class="s"></i></div>'; return; }
  if (AS.tab === 'summary') { body.innerHTML = `<p class="muted" style="margin:6px 0 14px">Two A4 pages from the live model (${SCN[G.ol][0]} scenario): key figures, three-year results, revenue mix, cash and funding, impact, the three scenarios and what moves profit most.</p><button type="button" class="btn primary" id="ai-sum">Create the business summary (PDF)</button>`; document.getElementById('ai-sum').onclick = () => { uRender(); printDoc(summaryDoc()); }; }
  else ({ booking: asBooking, rota: asRota, supply: asSupply, social: asSocial, outreach: asOutreach, impact: asImpact })[AS.tab]();
  body.classList.remove('ai-in'); void body.offsetWidth; if (!CALM()) body.classList.add('ai-in');
}
/* ---- 1. booking assistant (uses the current quote) ---- */
function asBookingDocs() {
  const q = qCalc(), c = Q.client, first = (c.contact || '').trim().split(/\s+/)[0] || 'there', when = c.date ? fmtDate(c.date) : 'the agreed date', where = c.venue || 'the agreed venue';
  const lines = q.lines.map(l => `<li>${esc(l[0])}${l[2] > 1 ? ` × ${l[2]}` : ''}: ${m2(l[2] * l[3])}</li>`).join('');
  const inv = 'INV-' + QNUM.slice(4), due = plusDays(30);
  const docs = {
    confirm: { title: 'Booking confirmation', kind: 'email', subject: `Booking confirmed: ${q.title} on ${when} – I Love Coffee`,
      html: mailWrap(`<p>Hi ${esc(first)},</p><p>Thank you: your <b>${esc(q.title.toLowerCase())}</b> is confirmed for <b>${esc(when)}</b> at <b>${esc(where)}</b>.</p><p style="font-weight:bold;color:#164350;margin-bottom:4px">What you have booked</p><ul>${lines}</ul><p>Total: <b>${m2(q.total)}</b> including VAT. We will send the invoice separately; payment is due within 30 days.</p><p style="font-weight:bold;color:#164350;margin-bottom:4px">What we need from you</p><ul><li>A space of about 2 m × 2 m, ideally near a standard power socket</li><li>A contact name and phone number for the day</li><li>Final guest numbers 7 days before</li></ul><p>A cancellation fee applies within 7 days of the event (as in the quote, ref. ${QNUM}).</p>`) },
    invoice: { title: 'Invoice', kind: 'doc', subject: `Invoice ${inv} – I Love Coffee`,
      html: `<div class="doc print-doc"><div class="doc-top"></div><div class="doc-in"><div class="doc-head"><span class="doc-logo" role="img" aria-label="I Love Coffee"></span><div class="doc-title"><b>Invoice</b><small>${inv}<br>Issued ${fmtD(new Date())}<br>Due ${fmtD(due)}</small></div></div>
        <div class="doc-meta"><div><h3>Bill to</h3><p>${esc(c.org || 'Organisation')}<br>${esc(c.contact || 'Contact name')}<br>${esc(c.email || '')}</p></div><div><h3>For</h3><p>${esc(q.title)}<br>${esc(when)}<br>${esc(where)}</p></div></div>
        <table class="items"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${q.lines.map(l => `<tr><td>${esc(l[0])}</td><td class="r">${l[2]}</td><td class="r">${m2(l[3])}</td><td class="r">${m2(l[2] * l[3])}</td></tr>`).join('')}</tbody></table>
        <dl class="totals"><dt>Subtotal</dt><dd>${m2(q.sub)}</dd><dt>VAT (20%)</dt><dd>${m2(q.vat)}</dd><dt class="t">Amount due</dt><dd class="t">${m2(q.total)}</dd></dl>
        <div class="doc-inc"><b>How to pay</b><ul><li>Bank transfer to: [I Love Coffee account name, sort code and account number]</li><li>Please use the reference ${inv}</li>${Q.o.lse ? '<li>LSE and LSESU: please quote your purchase order number</li>' : ''}</ul></div>
        <div class="doc-terms">Payment is due within 30 days (by ${fmtD(due)}). Quote reference ${QNUM}. [VAT number, if registered]</div><div class="doc-foot"><span>I Love Coffee · Roaming Roast, the campus coffee cart</span><span>${inv}</span></div></div></div>`,
      email: mailWrap(`<p>Hi ${esc(first)},</p><p>Please find attached invoice <b>${inv}</b> for your ${esc(q.title.toLowerCase())} on ${esc(when)}: <b>${m2(q.total)}</b> including VAT, due by ${fmtD(due)}.</p><p>Thank you again for booking with us.</p>`) },
    reminder: { title: 'Reminder (7 days before)', kind: 'email', subject: `See you soon: ${q.title} on ${when}`,
      html: mailWrap(`<p>Hi ${esc(first)},</p><p>A quick reminder that we will be with you on <b>${esc(when)}</b> at <b>${esc(where)}</b>.</p><ul><li>Our team arrives about an hour before service to set up</li><li>Please confirm final guest numbers and a contact for the day</li><li>We bring the cart, coffee, milk (including oat), cups and a visual sign menu</li><li>Guests can order in British Sign Language: our team will show them how</li></ul><p>Any questions, just reply to this email.</p>`) },
    checklist: { title: 'Event-day checklist', kind: 'doc', subject: 'Event-day checklist',
      html: `<div class="doc print-doc"><div class="doc-top"></div><div class="doc-in"><div class="doc-head"><span class="doc-logo" role="img" aria-label="I Love Coffee"></span><div class="doc-title"><b>Event-day checklist</b><small>${esc(q.title)}<br>${esc(when)} · ${esc(where)}</small></div></div>
        ${[['Before leaving', ['Coffee machine, grinder and cart cleaned and checked', `Beans (about ${Math.ceil((q.r.drinks || 100) * 0.018 * 1.1)} kg), dairy and oat milk in cool boxes`, 'Cups, lids, sleeves, napkins, stirrers, bins and bin bags', 'Card reader charged; sign menu and sign cards', 'Extension lead, cable cover, hand-wash station and first-aid kit']], ['On arrival (one hour before)', ['Meet the host contact; agree the pitch and fire exits', 'Set up the cart away from walkways; tape down any cables', 'Machine on and up to temperature; test shots', 'Allergen sign displayed (milk, soya, oats; nuts if relevant)']], ['During service', ['Deaf barista and helper both present; sign menu visible', 'Count drinks served (for the impact report)', 'Keep the area clean and dry; wipe spills straight away']], ['Pack-down', ['Clean and empty the machine; take all waste away', 'Note drinks served, issues and feedback', 'Send the thank-you email within two days']]].map(([h, items]) => `<h3 style="margin:16px 0 6px;font-size:.95rem">${h}</h3><ul class="chk-list">${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}
        <div class="doc-foot"><span>I Love Coffee · Roaming Roast</span><span>${QNUM}</span></div></div></div>` },
    thanks: { title: 'Thank-you and impact', kind: 'email', subject: `Thank you from I Love Coffee`,
      html: mailWrap(`<p>Hi ${esc(first)},</p><p>Thank you for having Roaming Roast at your ${esc(q.title.toLowerCase())}. We hope your guests enjoyed it.</p><p style="font-weight:bold;color:#164350;margin-bottom:4px">The difference your booking made</p><ul><li>About <b>${Math.round(q.r.deafHours || 0)} paid hours of work for Deaf baristas</b></li>${q.r.drinks ? `<li>About ${Math.round(q.r.drinks)} drinks served, many ordered in British Sign Language</li>` : ''}</ul><p>Would you book us again, or recommend us to a colleague? A short review or a tag on Instagram (@ilovecoffee) helps us create more jobs.</p>`) } };
  return docs;
}
function asBooking() {
  const c = Q.client, q = qCalc(), docs = asBookingDocs(), d = docs[AS.doc];
  const missing = !c.org || !c.contact || !c.date;
  let h = `<h2 class="sec-h"><span class="sec-n">1</span>The booking<small>Taken from Quote a booking</small></h2><div class="card as-sum"><div><b>${esc(q.title)}</b> for <b>${esc(c.org || 'no client yet')}</b>${c.date ? ` on ${esc(fmtDate(c.date))}` : ''}${c.venue ? ` at ${esc(c.venue)}` : ''}</div><div><b>${m2(q.total)}</b> incl. VAT · ${QNUM}</div><a class="btn" href="#quote">Change on Quote a booking</a></div>`;
  if (missing) h += `<p class="as-warn">Tip: add the organisation, contact name and event date on Quote a booking, and they will appear in every document.</p>`;
  h += `<h2 class="sec-h"><span class="sec-n">2</span>Pick what you need</h2><div class="as-docs">${Object.entries(docs).map(([k, v], i) => `<button type="button" class="as-doc ${k === AS.doc ? 'on' : ''}" data-d="${k}"><span class="sec-n">${i + 1}</span><b>${v.title}</b><small>${v.kind === 'email' ? 'Email' : 'Document to save as PDF'}</small></button>`).join('')}</div>`;
  h += `<h2 class="sec-h"><span class="sec-n">3</span>${d.title}</h2><div class="card"><div class="as-actions">${d.kind === 'email' ? `<button type="button" class="btn primary" id="as-copy">Copy email</button><button type="button" class="btn" id="as-mail">Open in email app</button>` : `<button type="button" class="btn primary" id="as-pdf">Save as PDF</button>${d.email ? '<button type="button" class="btn" id="as-copy2">Copy covering email</button>' : ''}`}</div>${d.kind === 'email' ? `<div class="as-subj"><small>Subject</small> ${esc(d.subject)}</div><div class="as-prev">${d.html}</div>` : `<div class="as-prev as-prev-doc">${d.html}</div>`}</div>`;
  document.getElementById('as-body').innerHTML = h;
  document.querySelectorAll('.as-doc').forEach(b => b.onclick = () => { AS.doc = b.dataset.d; asRender(); });
  const cp = document.getElementById('as-copy'); if (cp) cp.onclick = async () => { const ok = await copyRich(`<p style="font-family:Arial,sans-serif;font-size:12px;color:#7A888E">Subject: ${esc(d.subject)}</p>` + d.html, `Subject: ${d.subject}\n\n${toText(d.html)}`); toast(ok ? 'Email copied. Paste it into Outlook or Gmail.' : 'Copying is blocked here.'); };
  const ml = document.getElementById('as-mail'); if (ml) ml.onclick = () => mailto(Q.client.email, d.subject, toText(d.html));
  const pdf = document.getElementById('as-pdf'); if (pdf) pdf.onclick = () => printDoc(d.html);
  const c2 = document.getElementById('as-copy2'); if (c2) c2.onclick = async () => { const ok = await copyRich(d.email, toText(d.email)); toast(ok ? 'Covering email copied: attach the PDF and send.' : 'Copying is blocked here.'); };
}
/* ---- 2. rota and messages (kept in this browser) ---- */
const SHIFT_TYPES = [['Standard booking', 'T10', 'b'], ['Small booking', 'T05', 'b'], ['Large booking', 'T15', 'a'], ['Hosted selling day', 'H07', 'b'], ['Sign & Sip workshop', 'X07', 'c'], ['Pour & Sign workshop', 'X12', 'b'], ['Espresso martini evening', 'X18', 'a'], ['Brand activation day', 'B02', 'a']];
function rotaLoad() { try { const r = JSON.parse(localStorage.getItem('ilc-rota-v1') || 'null'); if (r && r.staff) return r; } catch (e) { } return { staff: [{ id: 1, name: 'Deaf barista 1', role: 'Deaf barista' }, { id: 2, name: 'Helper 1', role: 'Hearing helper' }], shifts: [], next: 3 }; }
const ROTA = rotaLoad();
function rotaSave() { try { localStorage.setItem('ilc-rota-v1', JSON.stringify(ROTA)); } catch (e) { } if (typeof cloudSave === 'function') cloudSave(); if (typeof sbSave === 'function') sbSave(); }
const addH = (t, h) => { const [hh, mm] = t.split(':').map(Number), m = Math.round(hh * 60 + mm + h * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const hoursOf = s => { const [a1, a2] = s.start.split(':').map(Number), [b1, b2] = s.end.split(':').map(Number); return Math.max(0, (b1 * 60 + b2 - a1 * 60 - a2) / 60); };
function rateOf(role) { const sc = G.ol, i = SCX[sc], llw = ENG.get('S15', i) === 'London Living Wage'; return role === 'Hearing helper' ? (llw ? C.P('S01', sc) : C.P('S01c', sc)) : (llw ? C.P('S01', sc) : C.P('S01d', sc)); }
function newShift(type, date, start, place) { const st = SHIFT_TYPES.find(x => x[0] === type) || SHIFT_TYPES[0], hrs = C.P(st[1], G.ol) || 5; return { id: ROTA.next++, date: date || new Date().toISOString().slice(0, 10), start: start || '10:00', end: addH(start || '10:00', hrs), type: st[0], place: place || 'LSE', people: ROTA.staff.slice(0, st[2] === 'a' ? 2 : st[2] === 'c' ? 3 : 2).map(p => p.id) }; }
function asRota() {
  const hol = ENG.get('S16', SCX[G.ol]) === 'Freelance' ? 0 : (MODEL.rules.hol || 0);
  const per = ROTA.staff.map(p => { const sh = ROTA.shifts.filter(s => s.people.includes(p.id)).sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start)); const hrs = sh.reduce((t, s) => t + hoursOf(s), 0); return { p, sh, hrs, pay: hrs * rateOf(p.role) * (1 + hol) }; });
  const warn = ROTA.shifts.filter(s => !s.people.some(id => (ROTA.staff.find(p => p.id === id) || {}).role === 'Deaf barista'));
  let h = `<h2 class="sec-h"><span class="sec-n">1</span>The team<small>Saved in this browser only</small></h2><div class="card"><div class="as-team">${ROTA.staff.map(p => `<div class="as-person"><input data-p="${p.id}" data-f="name" value="${esc(p.name)}" aria-label="Name"><select data-p="${p.id}" data-f="role" aria-label="Role">${['Deaf barista', 'Hearing helper', 'Deaf presenter'].map(r => `<option ${p.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select><button type="button" class="rs" data-del-p="${p.id}">Remove</button></div>`).join('')}</div><button type="button" class="btn" id="as-addp">Add a person</button></div>`;
  h += `<h2 class="sec-h"><span class="sec-n">2</span>Shifts</h2><div class="card"><div class="as-actions"><button type="button" class="btn primary" id="as-adds">Add a shift</button><button type="button" class="btn" id="as-addq">Add the current quote as a shift</button></div>${ROTA.shifts.length ? `<div style="overflow-x:auto"><table class="as-shifts"><thead><tr><th>Date</th><th>Start</th><th>End</th><th>What</th><th>Where</th><th>Who</th><th></th></tr></thead><tbody>${ROTA.shifts.sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start)).map(s => `<tr><td><input type="date" data-s="${s.id}" data-f="date" value="${s.date}" aria-label="Date"></td><td><input type="time" data-s="${s.id}" data-f="start" value="${s.start}" aria-label="Start"></td><td><input type="time" data-s="${s.id}" data-f="end" value="${s.end}" aria-label="End"></td><td><select data-s="${s.id}" data-f="type" aria-label="What">${SHIFT_TYPES.map(t => `<option ${s.type === t[0] ? 'selected' : ''}>${t[0]}</option>`).join('')}</select></td><td><input data-s="${s.id}" data-f="place" value="${esc(s.place)}" aria-label="Where"></td><td class="as-who">${ROTA.staff.map(p => `<label><input type="checkbox" data-s="${s.id}" data-who="${p.id}" ${s.people.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}</label>`).join('')}</td><td><button type="button" class="rs" data-del-s="${s.id}">Remove</button></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No shifts yet. Add one, or add the current quote.</p>'}${warn.length ? `<p class="as-warn">${warn.length} shift${warn.length > 1 ? 's have' : ' has'} no Deaf barista: every booking needs one Deaf and one hearing team member.</p>` : ''}</div>`;
  h += `<h2 class="sec-h"><span class="sec-n">3</span>Hours, pay and messages<small>Pay includes holiday pay, before tax</small></h2><div class="as-msgs">${per.map(x => { const msg = `Hi ${/^(Deaf barista|Helper|New person|Deaf presenter)/.test(x.p.name) ? x.p.name : x.p.name.split(' ')[0]},\n\nHere are your I Love Coffee shifts:\n${x.sh.map(s => `• ${fmtD(new Date(s.date + 'T12:00:00'))}, ${s.start}–${s.end}: ${s.type} at ${s.place}`).join('\n') || '• No shifts yet'}\n\nThat is ${x.hrs.toFixed(1)} hours, about ${m0(x.pay)} before tax. Please reply to confirm. Thank you!\n\nGary`; return `<div class="card as-msg"><div class="card-h"><h2>${esc(x.p.name)}</h2><span class="sub">${x.p.role} · ${x.hrs.toFixed(1)} h · ${m0(x.pay)}</span></div><pre>${esc(msg)}</pre><button type="button" class="btn" data-msg="${x.p.id}">Copy message</button></div>`; }).join('')}</div>`;
  document.getElementById('as-body').innerHTML = h;
  const B = document.getElementById('as-body'), redraw = () => { rotaSave(); asRender(); };
  B.querySelectorAll('[data-p][data-f]').forEach(el2 => el2.onchange = () => { const p = ROTA.staff.find(x => x.id === +el2.dataset.p); p[el2.dataset.f] = el2.value; redraw(); });
  B.querySelectorAll('[data-del-p]').forEach(b => b.onclick = () => { const id = +b.dataset.delP; ROTA.staff = ROTA.staff.filter(p => p.id !== id); ROTA.shifts.forEach(s => { s.people = s.people.filter(x => x !== id); }); redraw(); });
  document.getElementById('as-addp').onclick = () => { ROTA.staff.push({ id: ROTA.next++, name: 'New person', role: 'Hearing helper' }); redraw(); };
  document.getElementById('as-adds').onclick = () => { ROTA.shifts.push(newShift('Hosted selling day')); redraw(); };
  document.getElementById('as-addq').onclick = () => { const map = { cart: Q.o.tier === 'Large' ? 'Large booking' : Q.o.tier === 'Small' ? 'Small booking' : 'Standard booking', ss: 'Sign & Sip workshop', ps: 'Pour & Sign workshop', em: 'Espresso martini evening', ba: 'Brand activation day' }; ROTA.shifts.push(newShift(map[Q.product], Q.client.date || undefined, '10:00', Q.client.venue || Q.client.org || 'Client venue')); redraw(); toast('Added to the rota.'); };
  B.querySelectorAll('[data-s][data-f]').forEach(el2 => el2.onchange = () => { const s = ROTA.shifts.find(x => x.id === +el2.dataset.s); s[el2.dataset.f] = el2.value; if (el2.dataset.f === 'type') { const st = SHIFT_TYPES.find(x => x[0] === s.type); s.end = addH(s.start, C.P(st[1], G.ol) || 5); } redraw(); });
  B.querySelectorAll('[data-who]').forEach(cb => cb.onchange = () => { const s = ROTA.shifts.find(x => x.id === +cb.dataset.s), id = +cb.dataset.who; s.people = cb.checked ? [...new Set([...s.people, id])] : s.people.filter(x => x !== id); redraw(); });
  B.querySelectorAll('[data-del-s]').forEach(b => b.onclick = () => { ROTA.shifts = ROTA.shifts.filter(s => s.id !== +b.dataset.delS); redraw(); });
  B.querySelectorAll('[data-msg]').forEach(b => b.onclick = async () => { const pre = b.parentElement.querySelector('pre').textContent; const ok = await copyRich(`<div style="font-family:Arial,sans-serif;white-space:pre-wrap">${esc(pre)}</div>`, pre); toast(ok ? 'Message copied: paste it into WhatsApp, a text or an email.' : 'Copying is blocked here.'); });
}
/* ---- 3. supplier order (from the plan's month, or the rota) ---- */
function drinksFor(type) { const sc = G.ol, P = id => C.P(id, sc) || 0; return ({ 'Standard booking': P('T08'), 'Small booking': P('T03'), 'Large booking': P('T13'), 'Hosted selling day': P('H08'), 'Sign & Sip workshop': P('X04'), 'Pour & Sign workshop': 8 * 3, 'Espresso martini evening': 40 * 2, 'Brand activation day': P('B03') })[type] || 0; }
function asSupply() {
  const sc = G.ol, i = SCX[sc], P = id => C.P(id, sc) || 0;
  const months = ENG.withScenario(i, () => Array.from({ length: 36 }, (_, m) => { const col = 4 + m, s = 'Cash flow (monthly)'; const units = [16, 17, 18, 19, 20, 21].map(r => ENG.cell(s, r, col) || 0); return { lab: monLab(ENG.cell(s, 6, col)), units }; }));
  const ks = ['bk', 'ba', 'hs', 'ss', 'ps', 'em'];
  let drinks, label;
  if (AS.supply === 'rota') { drinks = ROTA.shifts.reduce((t, s) => t + drinksFor(s.type), 0); label = `${ROTA.shifts.length} shift${ROTA.shifts.length === 1 ? '' : 's'} in the rota`; }
  else { const m = months[+AS.supply.slice(1) - 1]; drinks = m.units.reduce((t, u, j) => t + u * C.T3(MODEL.UE[ks[j]].dr, sc), 0); label = `${m.lab} (from the plan, including seasonality)`; }
  const buf = 1 + AS.buffer / 100, waste = 1 + P('C08'), black = DATA.presets[sc].blackShare || 0.3, oat = P('C11');
  const beans = drinks * P('C01') / 1000 * waste * buf, milk = drinks * (1 - black) * P('C05') / 1000 * waste * buf, cups = Math.ceil(drinks * buf / 50) * 50;
  const rows = [['Coffee beans', Math.ceil(beans), 'kg', Math.ceil(beans) * P('C02')], ['Dairy milk', Math.ceil(milk * (1 - oat)), 'litres', Math.ceil(milk * (1 - oat)) * P('C03')], ['Barista oat milk', Math.ceil(milk * oat), 'litres', Math.ceil(milk * oat) * P('C04')], ['12 oz double-wall cups', cups, 'cups', cups * P('C06')], ['Sip lids', cups, 'lids', cups * P('C07')]];
  const cost = rows.reduce((t, r) => t + r[3], 0);
  const opts = months.map((m, j) => `<option value="m${j + 1}" ${AS.supply === 'm' + (j + 1) ? 'selected' : ''}>Month ${j + 1}: ${m.lab}</option>`).join('');
  const html = mailWrap(`<p>Hello,</p><p>Please could we order the following for I Love Coffee’s campus coffee cart (${esc(label.split(' (')[0])}):</p><ul>${rows.map(r => `<li>${esc(r[0])}: ${r[1].toLocaleString('en-GB')} ${r[2]}</li>`).join('')}</ul><p>Please confirm prices and a delivery date. Thank you.</p>`);
  document.getElementById('as-body').innerHTML = `<h2 class="sec-h"><span class="sec-n">1</span>Which period?</h2><div class="card as-row"><label class="field"><span>Order for</span><select id="as-per"><option value="rota" ${AS.supply === 'rota' ? 'selected' : ''}>Shifts in the rota</option>${opts}</select></label><div class="qctl"><span class="ql">Safety margin</span><span class="bigstep"><button type="button" id="as-bm" aria-label="Smaller margin">−</button><output>${AS.buffer}%</output><button type="button" id="as-bp" aria-label="Bigger margin">+</button></span></div></div>
    <h2 class="sec-h"><span class="sec-n">2</span>What to order<small>About ${Math.round(drinks).toLocaleString('en-GB')} drinks · ${esc(label)}</small></h2><div class="card"><table class="fs"><thead><tr><th>Item</th><th>Quantity</th><th>Estimated cost</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1].toLocaleString('en-GB')} ${r[2]}</td><td>${m0(r[3])}</td></tr>`).join('')}<tr class="st"><td>Total (ex VAT)</td><td></td><td>${m0(cost)}</td></tr></tbody></table><p class="sub" style="margin-top:8px">Quantities use the model’s dose (${P('C01')} g), milk per drink (${P('C05')} ml), oat share (${Math.round(oat * 100)}%) and wastage (${Math.round(P('C08') * 100)}%), plus the safety margin. Prices are the model’s ingredient prices.</p></div>
    <h2 class="sec-h"><span class="sec-n">3</span>Order email for the roaster</h2><div class="card"><div class="as-actions"><button type="button" class="btn primary" id="as-ocopy">Copy email</button><button type="button" class="btn" id="as-omail">Open in email app</button></div><div class="as-prev">${html}</div></div>`;
  document.getElementById('as-per').onchange = e => { AS.supply = e.target.value; asRender(); };
  document.getElementById('as-bm').onclick = () => { AS.buffer = Math.max(0, AS.buffer - 5); asRender(); };
  document.getElementById('as-bp').onclick = () => { AS.buffer = Math.min(50, AS.buffer + 5); asRender(); };
  document.getElementById('as-ocopy').onclick = async () => { const ok = await copyRich(html, toText(html)); toast(ok ? 'Order email copied.' : 'Copying is blocked here.'); };
  document.getElementById('as-omail').onclick = () => mailto('', 'Coffee order – I Love Coffee', toText(html));
}
/* ---- 4. impact report ---- */
function asImpact() {
  const sc = G.ol, i = SCX[sc], P = id => C.P(id, sc) || 0, n = +AS.impact.slice(1) - 1, p = C.plan(yDefaults(), sc), y = p.yrs[n];
  const hours = MODEL.dh[i * 3 + n] || y.deafHours, fte = hours / (P('S14') || 1820), events = y.units.reduce((t, u) => t + u, 0), cups = y.cups;
  const value = fte * (P('V01') + P('V02')) * (1 - P('V03'));
  const facts = [['Paid hours of work for Deaf staff', Math.round(hours).toLocaleString('en-GB')], ['Equivalent full-time jobs', fte.toFixed(2)], ['Events and selling days', Math.round(events).toLocaleString('en-GB')], ['Drinks served (about)', Math.round(cups).toLocaleString('en-GB')], ['Estimated social value', m0(value)]];
  const report = `<div class="doc print-doc"><div class="doc-top"></div><div class="doc-in"><div class="doc-head"><span class="doc-logo" role="img" aria-label="I Love Coffee"></span><div class="doc-title"><b>Impact report</b><small>Roaming Roast · Year ${n + 1}<br>${SCN[sc][0]} scenario</small></div></div>
    <div class="imp-grid">${facts.map(f => `<div><b>${f[1]}</b><small>${f[0]}</small></div>`).join('')}</div>
    <p style="font-size:.9rem;line-height:1.6;margin:18px 0 8px">Every Roaming Roast booking is staffed by a Deaf barista working alongside a hearing team member, paid at least the London Living Wage. Customers learn to order in British Sign Language, which builds Deaf awareness on campus.</p>
    <div class="doc-terms">Social value is estimated from the financial model’s inputs: the TOMs value of a new disabled hire (${m0(P('V01'))} per full-time job), the HACT wellbeing value of moving into work (${m0(P('V02'))} a year), less ${Math.round(P('V03') * 100)}% deadweight. Figures are plans, not results, until the cart is trading.</div>
    <div class="doc-foot"><span>I Love Coffee · Roaming Roast</span><span>Year ${n + 1}</span></div></div></div>`;
  const tcell = f => `<td style="width:33%;padding:6px;vertical-align:top"><div style="background:#F2F7F8;border-radius:10px;padding:14px 16px"><div style="font-size:24px;font-weight:bold;color:#164350;line-height:1.2">${f[1]}</div><div style="font-size:12px;color:#66757B;margin-top:2px">${f[0]}</div></div></td>`;
  const email = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;color:#0E1B20;line-height:1.5">
<p style="margin:0 0 14px">Hello,</p><p style="margin:0 0 16px">Here is the impact report for Roaming Roast, I Love Coffee’s campus coffee cart.</p>
<div style="background:#164350;border-radius:12px 12px 0 0;padding:20px 24px"><div style="font-size:12px;font-weight:bold;color:#E8CE79">I Love Coffee · Roaming Roast</div><div style="font-size:24px;font-weight:bold;color:#FFFFFF;margin-top:4px">Impact report, Year ${n + 1}</div><div style="font-size:13px;color:#CFE3E8">${SCN[sc][0]} scenario of the financial model</div></div>
<div style="border:1px solid #E3E8EB;border-top:0;border-radius:0 0 12px 12px;padding:16px 18px 20px">
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:separate"><tr>${facts.slice(0, 3).map(tcell).join('')}</tr><tr>${facts.slice(3).map(tcell).join('')}<td></td></tr></table>
<p style="font-size:14px;margin:16px 6px 10px">Every Roaming Roast booking is staffed by a Deaf barista working alongside a hearing team member, paid at least the London Living Wage. Customers learn to order in British Sign Language, which builds Deaf awareness on campus.</p>
<p style="font-size:11px;color:#7A888E;margin:0 6px">Social value is estimated from the model’s inputs: ${m0(P('V01'))} per new disabled hire (TOMs), ${m0(P('V02'))} wellbeing value of moving into work (HACT), less ${Math.round(P('V03') * 100)}% deadweight. Figures are plans until the cart is trading.</p></div>
<p style="margin:18px 0 0">${SIGN}</p></div>`;
  document.getElementById('as-body').innerHTML = `<h2 class="sec-h"><span class="sec-n">1</span>Which year?</h2><div class="seg" id="as-yr">${[1, 2, 3].map(k => `<button type="button" data-y="y${k}" aria-pressed="${AS.impact === 'y' + k}">Year ${k}</button>`).join('')}</div>
    <h2 class="sec-h"><span class="sec-n">2</span>The report<small>From your current plan and scenario</small></h2><div class="card"><div class="as-actions"><button type="button" class="btn primary" id="as-ipdf">Save as PDF</button><button type="button" class="btn" id="as-icopy">Copy formatted report for email</button></div><div class="as-prev as-prev-doc">${report}</div></div>`;
  document.querySelectorAll('#as-yr button').forEach(b => b.onclick = () => { AS.impact = b.dataset.y; asRender(); });
  document.getElementById('as-ipdf').onclick = () => printDoc(report);
  document.getElementById('as-icopy').onclick = async () => { const ok = await copyRich(email, toText(email)); toast(ok ? 'Formatted report copied: paste it into the body of an email.' : 'Copying is blocked here.'); };
}

/* ---- 5. this month: a to-do list built from the rota, the current booking and routine jobs ---- */
function todoLoad() { try { return JSON.parse(localStorage.getItem('ilc-todo-v1') || '{}'); } catch (e) { return {}; } }
function asToday() {
  const done = todoLoad(), today = new Date(new Date().toDateString()), end = plusDays(31), tasks = [];
  const soon = ROTA.shifts.filter(s => { const d = new Date(s.date + 'T12:00:00'); return d >= today && d <= end; }).sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
  soon.forEach(s => { const who = s.people.map(id => (ROTA.staff.find(p => p.id === id) || {}).name).filter(Boolean).join(' and ') || 'the team'; tasks.push([`shift-${s.id}`, `Confirm the ${s.type.toLowerCase()} on ${fmtD(new Date(s.date + 'T12:00:00'))} with ${who}`, 'rota', 'Rota']); });
  if (Q.client.org && Q.client.date) { const ev = new Date(Q.client.date + 'T12:00:00'), rem = new Date(ev - 7 * 864e5);
    tasks.push(['conf-' + QNUM, `Send the booking confirmation to ${Q.client.org}`, 'booking', 'Booking'], ['inv-' + QNUM, `Send invoice INV-${QNUM.slice(4)} to ${Q.client.org}`, 'booking', 'Booking'], ['rem-' + QNUM, `Send the reminder to ${Q.client.org} on ${fmtD(rem)}`, 'booking', 'Booking'], ['thx-' + QNUM, `Send the thank-you and impact email after ${fmtD(ev)}`, 'booking', 'Booking']); }
  tasks.push(['order', 'Check next month’s supplier order and send it to the roaster', 'supply', 'Order'], ['social', 'Post on Instagram and TikTok before each event', 'social', 'Social'], ['outreach', 'Contact two new hosts or clients', 'outreach', 'Outreach'], ['impact', 'Share the impact report with hosts and funders at the end of term', 'impact', 'Impact']);
  const hrs = soon.reduce((t, s) => t + hoursOf(s) * s.people.length, 0), open = tasks.filter(x => !done[x[0]]).length;
  document.getElementById('as-body').innerHTML = `<div class="tiles4" style="margin-top:14px">${tileHtml('Jobs to do', open, `of ${tasks.length} this month`)}${tileHtml('Shifts in the next 31 days', soon.length, 'from the rota')}${tileHtml('Paid team hours', hrs.toFixed(1), 'in the next 31 days')}${tileHtml('Booking in progress', Q.client.org ? esc(Q.client.org) : '—', Q.client.date ? esc(fmtDate(Q.client.date)) : 'add one on Quote a booking')}</div>
    <h2 class="sec-h"><span class="sec-n">1</span>To do<small>Ticks are saved in this browser</small></h2><div class="card"><ul class="todo">${tasks.map(x => `<li class="${done[x[0]] ? 'done' : ''}"><label><input type="checkbox" data-td="${x[0]}" ${done[x[0]] ? 'checked' : ''}> <span>${esc(x[1])}</span></label><button type="button" class="lnk" data-go="${x[2]}">Open ${x[3]}</button></li>`).join('')}</ul></div>`;
  document.querySelectorAll('[data-td]').forEach(cb => cb.onchange = () => { const d = todoLoad(); if (cb.checked) d[cb.dataset.td] = 1; else delete d[cb.dataset.td]; try { localStorage.setItem('ilc-todo-v1', JSON.stringify(d)); } catch (e) { } asRender(); });
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => aiTool(b.dataset.go));
}
/* ---- 6. social media posts ---- */
function asSocial() {
  const types = SHIFT_TYPES.map(x => x[0]), d = AS.sdate ? fmtDate(AS.sdate) : '[date]', place = AS.splace || '[place]', ev = AS.sev.toLowerCase();
  const tags = '#ILoveCoffee #RoamingRoast #BSL #DeafAwareness #CoffeeWithPurpose #LSE';
  const posts = [['Instagram post', `Roaming Roast is coming to ${place} on ${d}! ☕\n\nGreat coffee made by our Deaf baristas, and you can order in British Sign Language: we will show you how. Learn the sign for “coffee” and get a stamp on your sign card.\n\nSee you there 🤟\n\n${tags}`],
    ['Instagram story', `TODAY ☕ Roaming Roast at ${place}\nOrder in BSL: we will teach you! 🤟\n${ev.charAt(0).toUpperCase() + ev.slice(1)} · ${d}`],
    ['TikTok caption', `POV: you just ordered your flat white in British Sign Language 🤟☕ Find Roaming Roast at ${place} on ${d}. #BSL #DeafTikTok #Coffee #LSE #ILoveCoffee`],
    ['Video idea', `Film 10 seconds: a customer learns the sign for “coffee” from the barista, then signs their order. Add captions so everyone can follow. End on the cart and the date: ${d}, ${place}.`]];
  document.getElementById('as-body').innerHTML = `<h2 class="sec-h"><span class="sec-n">1</span>The event</h2><div class="card as-row"><label class="field"><span>What</span><select id="so-ev">${types.map(x => `<option ${x === AS.sev ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="field"><span>Date</span><input type="date" id="so-d" value="${AS.sdate}"></label><label class="field"><span>Where</span><input id="so-p" value="${esc(AS.splace)}"></label><button type="button" class="btn" id="so-q">Use the current quote</button></div>
    <h2 class="sec-h"><span class="sec-n">2</span>Ready to post<small>Captions are written to work for Deaf and hearing followers</small></h2><div class="as-msgs">${posts.map((p, i) => `<div class="card as-msg"><div class="card-h"><h2>${p[0]}</h2></div><pre>${esc(p[1])}</pre><button type="button" class="btn" data-post="${i}">Copy</button></div>`).join('')}</div>`;
  document.getElementById('so-ev').onchange = e => { AS.sev = e.target.value; asRender(); };
  document.getElementById('so-d').onchange = e => { AS.sdate = e.target.value; asRender(); };
  document.getElementById('so-p').onchange = e => { AS.splace = e.target.value; asRender(); };
  document.getElementById('so-q').onclick = () => { const map = { cart: 'Standard booking', ss: 'Sign & Sip workshop', ps: 'Pour & Sign workshop', em: 'Espresso martini evening', ba: 'Brand activation day' }; AS.sev = map[Q.product]; AS.sdate = Q.client.date || ''; AS.splace = Q.client.venue || Q.client.org || AS.splace; asRender(); };
  document.querySelectorAll('[data-post]').forEach(b => b.onclick = async () => { const t = posts[+b.dataset.post][1]; const ok = await copyRich(`<div style="white-space:pre-wrap;font-family:Arial,sans-serif">${esc(t)}</div>`, t); toast(ok ? 'Copied: paste it into Instagram or TikTok.' : 'Copying is blocked here.'); });
}
/* ---- 7. host outreach emails ---- */
function asOutreach() {
  const sc = G.ol, P = id => C.P(id, sc) || 0, auds = ['LSE department or careers team', 'Student society or students’ union', 'Brand or sponsor', 'Another university'], kinds = ['First contact', 'Follow-up (no reply yet)', 'Term package proposal'];
  const who = AS.oname ? AS.oname.split(' ')[0] : 'there', org = AS.oorg || 'your team', dh = Math.round(C.T3(MODEL.UE.bk.dh, sc)), aud = AS.oaud, kind = AS.otype;
  const offer = aud === 1 ? `Our community rate starts at ${m0(P('T01'))} for a Small booking (about ${P('T03')} drinks), and ${m0(P('T06'))} for a Standard booking.` : aud === 2 ? `Brand activation days are priced on cost plus a fair margin, and every free drink carries your brand and supports Deaf employment.` : `A Standard booking (about ${P('T08')} drinks over ${P('T09')} hours) is ${m0(P('T07'))} plus VAT; hosted selling days start from a ${m0(P('H01'))} host fee.`;
  const bodies = [
    `<p>Hi ${esc(who)},</p><p>I run <b>I Love Coffee</b>, a London social enterprise that trains and employs Deaf baristas. We have launched <b>Roaming Roast</b>, a campus coffee cart, and I would love to bring it to ${esc(org)}.</p><p>Guests get great coffee and can order in British Sign Language: our team shows them how. ${offer} Each booking creates about ${dh} paid hours of work for Deaf staff.</p><p>Would you have 15 minutes for a quick call next week?</p>`,
    `<p>Hi ${esc(who)},</p><p>I wanted to follow up on my note about bringing <b>Roaming Roast</b>, our Deaf-led coffee cart, to ${esc(org)}. ${offer}</p><p>If now is not the right time, I would be grateful for the name of the best person to speak to.</p>`,
    `<p>Hi ${esc(who)},</p><p>Following our conversation, here is a term package for ${esc(org)}:</p><ul><li>Regular hosted selling days at a ${m0(P('H01'))} host fee, with ${Math.round(P('H09') * 100)}% off when booked for a whole term</li><li>Booked events at our ${aud === 1 ? 'community' : 'corporate'} rate when you need them</li><li>A short impact report at the end of term: paid hours of work created for Deaf staff</li></ul><p>Happy to adjust the dates and mix to suit you. Shall I send a calendar of suggested days?</p>`];
  const subject = [`Deaf-led coffee cart for ${org}?`, `Following up: Roaming Roast at ${org}`, `Term package: Roaming Roast at ${org}`][kind], html = mailWrap(bodies[kind]);
  document.getElementById('as-body').innerHTML = `<h2 class="sec-h"><span class="sec-n">1</span>Who and what</h2><div class="card as-row"><label class="field"><span>Who is it for?</span><select id="or-a">${auds.map((x, i) => `<option value="${i}" ${i === aud ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="field"><span>Which email?</span><select id="or-k">${kinds.map((x, i) => `<option value="${i}" ${i === kind ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="field"><span>Contact name</span><input id="or-n" value="${esc(AS.oname)}" placeholder="e.g. Sam Patel"></label><label class="field"><span>Organisation</span><input id="or-o" value="${esc(AS.oorg)}" placeholder="e.g. LSE Careers"></label></div>
    <h2 class="sec-h"><span class="sec-n">2</span>The email<small>Prices and impact come from the model</small></h2><div class="card"><div class="as-actions"><button type="button" class="btn primary" id="or-c">Copy email</button><button type="button" class="btn" id="or-m">Open in email app</button></div><div class="as-subj"><small>Subject</small> ${esc(subject)}</div><div class="as-prev">${html}</div></div>`;
  [['or-a', 'oaud', true], ['or-k', 'otype', true], ['or-n', 'oname'], ['or-o', 'oorg']].forEach(([id, k, num]) => { document.getElementById(id).onchange = e => { AS[k] = num ? +e.target.value : e.target.value; asRender(); }; });
  document.getElementById('or-c').onclick = async () => { const ok = await copyRich(`<p style="font-family:Arial,sans-serif;font-size:12px;color:#7A888E">Subject: ${esc(subject)}</p>` + html, `Subject: ${subject}\n\n${toText(html)}`); toast(ok ? 'Email copied.' : 'Copying is blocked here.'); };
  document.getElementById('or-m').onclick = () => mailto('', subject, toText(html));
}
/* ---------- download the financial model as Excel: the team's workbook with the current inputs written in ---------- */
function loadJSZip() { return new Promise((res, rej) => { if (window.JSZip) return res(window.JSZip); /* bundled; the fallback below is only used if it is missing */ const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'; s.onload = () => res(window.JSZip); s.onerror = () => rej(new Error('the Excel writer could not load (it needs an internet connection)')); document.head.appendChild(s); }); }
async function downloadExcel() {
  try {
    toast('Preparing your Excel model…');
    const JSZip = await loadJSZip(), zip = await JSZip.loadAsync(MODEL_XLSX, { base64: true });
    const wbx = await zip.file('xl/workbook.xml').async('string'), rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
    const rid = (wbx.match(/<sheet [^>]*name="Inputs"[^>]*r:id="(rId\d+)"/) || [])[1];
    const tgt = ((rels.match(new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`)) || rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${rid}"`)) || [])[1] || 'worksheets/sheet2.xml');
    const path = tgt.replace(/^\//, '').startsWith('xl/') ? tgt.replace(/^\//, '') : 'xl/' + tgt.replace(/^\//, '');
    let x = await zip.file(path).async('string'), n = 0;
    const setCell = (ref, val) => { const re = new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`), m = x.match(re); if (!m) return; const s = (m[1].match(/ s="\d+"/) || [''])[0];
      x = x.replace(re, typeof val === 'number' ? `<c r="${ref}"${s} t="n"><v>${val}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t>${esc(String(val))}</t></is></c>`); n++; };
    ENG.changes().forEach(c => setCell('EFG'[c.i] + ENG.byId[c.id].row, c.to));
    setCell('F3', ['Worst', 'Base', 'Best'][SCX[G.ol]]);
    zip.file(path, x);
    if (!/fullCalcOnLoad/.test(wbx)) zip.file('xl/workbook.xml', wbx.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>'));
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const fname = `ILC_financial_model_${SCN[G.ol][0]}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    if (typeof CLOUD !== 'undefined' && CLOUD.dl) { await CLOUD.dl.save({ filename: fname, data: blob }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove(); }
    try { localStorage.setItem('ilc-backup-key', JSON.stringify(ENG.changes())); } catch (e) { } noteRender();
    const k = ENG.changes().length; toast(`Excel model ready: ${SCN[G.ol][0]} scenario${k ? `, with your ${k} change${k > 1 ? 's' : ''}` : ''}. Excel recalculates it when opened.`);
  } catch (e) { toast('The Excel file could not be made: ' + e.message); }
}
/* ---------- backup: the downloaded Excel model can be read back in ---------- */
async function restoreExcel(file) {
  try {
    const JSZip = await loadJSZip(), zip = await JSZip.loadAsync(await file.arrayBuffer());
    const wbx = await zip.file('xl/workbook.xml').async('string'), rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
    const rid = (wbx.match(/<sheet [^>]*name="Inputs"[^>]*r:id="(rId\d+)"/) || [])[1]; if (!rid) throw new Error('this is not the ILC financial model (no Inputs sheet)');
    const tgt = (rels.match(new RegExp(`Id="${rid}"[^>]*Target="([^"]+)"`)) || rels.match(new RegExp(`Target="([^"]+)"[^>]*Id="${rid}"`)) || [])[1];
    const path = tgt.replace(/^\//, '').startsWith('xl/') ? tgt.replace(/^\//, '') : 'xl/' + tgt.replace(/^\//, '');
    const x = await zip.file(path).async('string'), ssf = zip.file('xl/sharedStrings.xml'), ss = ssf ? [...(await ssf.async('string')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m => [...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join('')) : [];
    const unx = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
    const cell = ref => { const m = x.match(new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>([\\s\\S]*?)</c>)`)); if (!m || !m[2]) return undefined; const tAttr = (m[1].match(/ t="(\w+)"/) || [])[1];
      if (tAttr === 'inlineStr') return unx((m[2].match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] || ''); const v = (m[2].match(/<v>([\s\S]*?)<\/v>/) || [])[1]; if (v === undefined) return undefined;
      if (tAttr === 's') return unx(ss[+v] || ''); if (tAttr === 'str' || tAttr === 'b') return unx(v); return parseFloat(v); };
    ENG.resetAll(); let n = 0;
    ENG.INPUTS.forEach(r => [0, 1, 2].forEach(i => { if (!r.editable[i]) return; const v = cell('EFG'[i] + r.row); if (v === undefined || (typeof v === 'number' && !isFinite(v))) return;
      const same = typeof v === 'number' && typeof r.orig[i] === 'number' ? Math.abs(v - r.orig[i]) < 1e-9 : String(v) === String(r.orig[i]); if (!same) { ENG.set(r.id, i, v); n++; } }));
    const sc = { Worst: 'worst', Base: 'base', Best: 'best' }[cell('F3')]; modelChanged(); if (sc && sc !== G.ol) setOutlook(sc);
    try { localStorage.setItem('ilc-backup-key', JSON.stringify(ENG.changes())); } catch (e) { } noteRender(); miRender();
    toast(n ? `Restored ${n} change${n > 1 ? 's' : ''} from your Excel model.` : 'That Excel model has no changes from the original: nothing to restore.');
  } catch (e) { toast('That file could not be restored: ' + e.message); }
}
document.getElementById('mi-restore').onchange = e => { const f = e.target.files[0]; if (f) restoreExcel(f); e.target.value = ''; };
document.getElementById('mi-xls').onclick = downloadExcel;
document.getElementById('m-xls').onclick = downloadExcel;

/* ---------- one-click business summary (PDF) ---------- */
function summaryDoc() {
  const sc = G.ol, i = SCX[sc], vol = yDefaults(), p = C.plan(vol, sc), ys = p.yrs, d = moneyData(), s = d.sum, today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const row = pre => (d.fs.is.find(r => r.lab.startsWith(pre)) || { vals: [0, 0, 0, 0] }).vals.slice(1);
  const lines = [['Revenue', row('TOTAL REVENUE')], ['Direct costs (staff, drinks, other)', row('Total direct costs').map(v => -v)], ['Gross profit', row('GROSS PROFIT')], ['Operating profit', row('OPERATING PROFIT')], ['Net profit after tax', row('NET PROFIT')]];
  const names = { bk: 'Booked events', hs: 'Hosted selling days', ba: 'Brand activation days', ps: 'Pour & Sign', ss: 'Sign & Sip', em: 'Espresso martini evenings' };
  const mix = Object.entries(ys[0].byStream).sort((x, y) => y[1] - x[1]);
  const scen = ['worst', 'base', 'best'].map(k => [SCN[k][0], C.plan(yDefaults_for(k), k)]);
  const metric = v2 => C.plan(v2, sc).yrs[0].profit, base0 = metric(vol);
  const drivers = YROWS.filter(r => !r[5]).map(([k, lab]) => { const o = ENG.byId[QID[k]].orig, lo = Math.min(o[0], o[2]), hi = Math.max(o[0], o[2]); return [lab, metric({ ...vol, [k]: lo }) - base0, metric({ ...vol, [k]: hi }) - base0]; }).sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1])).slice(0, 4);
  const fte = ys[0].deafHours / (C.P('S14', sc) || 1820), val = fte * ((C.P('V01', sc) || 0) + (C.P('V02', sc) || 0)) * (1 - (C.P('V03', sc) || 0));
  const kpi = (l, v, sub) => `<div class="sk"><small>${l}</small><b>${v}</b>${sub ? `<i>${sub}</i>` : ''}</div>`;
  const tbl = (head, rows) => `<table class="items"><thead><tr>${head.map((h, k) => `<th class="${k ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, k) => `<td class="${k ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const head = (t2, sub) => `<div class="doc-head"><span class="doc-logo" role="img" aria-label="I Love Coffee"></span><div class="doc-title"><b>${t2}</b><small>${sub}</small></div></div>`;
  return `<div class="doc print-doc sum-doc"><div class="doc-top"></div><div class="doc-in">
    ${head('Business summary', `Roaming Roast, the campus coffee cart<br>${SCN[sc][0]} scenario · ${today}`)}
    <p class="sum-lead">Roaming Roast is I Love Coffee’s campus coffee cart, staffed by a Deaf barista and a hearing team member. In the ${SCN[sc][0].toLowerCase()} scenario it earns <b>${m0(ys[0].rev)}</b> in Year 1 with an operating profit of <b>${m0(ys[0].profit)}</b>, ${p.pays ? 'pays for itself every year' : 'does not pay for itself every year'}${p.grows ? ' and grows each year' : ''}.</p>
    <div class="sum-kpis">${kpi('Revenue, Year 1', m0(ys[0].rev), `${m0(ys[2].rev)} by Year 3`)}${kpi('Operating profit', `${m0(ys[0].profit)} → ${m0(ys[2].profit)}`, 'Year 1 → Year 3')}${kpi('Break-even', isFinite(p.breakEven) ? `${Math.round(p.breakEven)} bookings` : 'not reached', `${vol.bk} planned a year`)}${kpi('Money to arrange before launch', m0(s.need || 0), `lowest cash ${monLab(s.lowMonth)}`)}${kpi('Cash at the end of Year 3', m0(s.end), typeof s.back === 'number' ? `positive from ${monLab(s.back)}` : String(s.back || ''))}${kpi('Paid hours for Deaf staff', Math.round(ys[0].deafHours).toLocaleString('en-GB'), `${Math.round(ys[2].deafHours).toLocaleString('en-GB')} by Year 3`)}</div>
    <h3 class="sum-h">Three-year results</h3>${tbl(['£', 'Year 1', 'Year 2', 'Year 3'], lines.map(([l, v]) => [l, ...v.map(x => m0(x || 0))]))}
    <h3 class="sum-h">Where Year-1 revenue comes from</h3>${tbl(['Stream', 'Revenue', 'Share'], mix.map(([k, v]) => [names[k], m0(v), Math.round(v / (ys[0].rev || 1) * 100) + '%']))}
    <div class="doc-foot"><span>I Love Coffee · Roaming Roast · from the team’s financial model</span><span>Page 1 of 2</span></div></div>
    <div class="doc-in pb">${head('Business summary', `Cash, impact and risks<br>${SCN[sc][0]} scenario`)}
    <h3 class="sum-h">Cash and funding</h3><p class="sum-p">Cash is lowest in <b>${monLab(s.lowMonth)}</b> at <b>${m0(s.low)}</b>, so ILC should arrange <b>${m0(s.need || 0)}</b> before launch. ${typeof s.back === 'number' ? `Cash is back above zero from <b>${monLab(s.back)}</b>` : 'Cash does not turn positive within three years'}, reaching <b>${m0(s.end)}</b> by the end of Year 3.</p>
    ${U.steps ? tbl(['How to raise it, cheapest first', ''], U.steps.map(x => [x[0], x[2]])) : ''}
    <h3 class="sum-h">Impact</h3><div class="sum-kpis three">${kpi('Paid hours for Deaf staff, Year 1', Math.round(ys[0].deafHours).toLocaleString('en-GB'))}${kpi('Equivalent full-time jobs', fte.toFixed(2))}${kpi('Estimated social value', m0(val))}</div>
    <h3 class="sum-h">The three scenarios</h3>${tbl(['', 'Profit, Year 1', 'Profit, Year 3', 'Break-even'], scen.map(([n, q]) => [n, m0(q.yrs[0].profit), m0(q.yrs[2].profit), isFinite(q.breakEven) ? Math.round(q.breakEven) + ' bookings' : '—']))}
    <h3 class="sum-h">What moves Year-1 profit most</h3>${tbl(['Assumption', 'Cautious value', 'Optimistic value'], drivers.map(([l, lo, hi]) => [l, sg(lo), sg(hi)]))}
    <div class="doc-terms">Figures exclude VAT and come from the team’s financial model running live${ENG.changes().length ? `, with ${ENG.changes().length} assumption${ENG.changes().length > 1 ? 's' : ''} changed by the user` : ''}. Social value uses the model’s TOMs and HACT inputs less deadweight. Plans, not results, until the cart is trading.</div>
    <div class="doc-foot"><span>I Love Coffee · Roaming Roast</span><span>Page 2 of 2</span></div></div></div>`;
}
document.getElementById('sum-btn').onclick = () => { uRender(); printDoc(summaryDoc()); };
/* ---------- guided tour ---------- */
const TOUR = [[null, 'Welcome, Gary', 'This is the campus coffee cart planner. It runs the team’s financial model live, so every number you see comes from it. This short tour shows you around.'],
  ['#o-scn', 'Choose a scenario', 'Cautious, Expected or Optimistic. Click a card and every page switches to it.'],
  ['#sum-btn', 'One-click business summary', 'A two-page PDF with the key numbers, cash, impact and scenarios: ready for funders, sponsors or LSE.'],
  ['.side nav a[data-k="assist"]', 'Your assistant', 'Ready-written emails, invoices, rota messages, supplier orders, social posts and impact reports.'],
  ['.side nav a[data-k="year"]', 'Plan the year', 'Change bookings, selling days and growth with big − and + buttons. Profit and break-even update straight away.'],
  ['.side nav a[data-k="money"]', 'Cash flow and statements', 'Cash month by month and the income statement, balance sheet and cash flow statement, ready to copy into slides.'],
  ['.side nav a[data-k="quote"]', 'Quote a booking', 'Build a quote in four steps, then copy it as an email or save it as a PDF.'],
  ['.side nav a[data-k="inputs"]', 'Financial model', 'Every assumption, by subject. Change one and the whole model recalculates. Download the Excel model from here.'],
  [null, 'You are all set', 'You can restart this tour any time with “Take the tour” at the bottom of the menu.']];
let tourI = 0;
function tourShow(i) {
  tourI = i; const [sel, title, text] = TOUR[i], ov = document.getElementById('tour'), spot = document.getElementById('tour-spot'), card = document.getElementById('tour-card');
  ov.hidden = false; let el = sel && document.querySelector(sel), r = el && el.getBoundingClientRect();
  if (el && (!r.width || !r.height) && window.innerWidth <= 1024 && sel.startsWith('.side')) { setNav(true); r = el.getBoundingClientRect(); }
  else if (window.innerWidth <= 1024) setNav(false);
  const vis = el && r && r.width > 0 && r.height > 0;
  card.innerHTML = `<small class="tour-n">Step ${i + 1} of ${TOUR.length}</small><h2 id="tour-t">${title}</h2><p>${text}</p><div class="tour-dots">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><div class="tour-btns"><button type="button" class="lnk" id="tour-skip">${i === TOUR.length - 1 ? '' : 'Skip the tour'}</button><span>${i ? '<button type="button" class="btn" id="tour-back">Back</button>' : ''}<button type="button" class="btn primary" id="tour-next">${i === TOUR.length - 1 ? 'Start using it' : 'Next'}</button></span></div>`;
  if (vis) { if (!sel.startsWith('.side')) el.scrollIntoView({ block: 'center' }); const q = el.getBoundingClientRect(); ov.classList.remove('dim');
    spot.style.cssText = `display:block;left:${q.left - 6}px;top:${q.top - 6}px;width:${q.width + 12}px;height:${q.height + 12}px`;
    const cw = Math.min(360, innerWidth - 24); let left = q.right + 16, top = q.top; if (left + cw > innerWidth - 12) { left = Math.min(Math.max(12, q.left), innerWidth - cw - 12); top = q.bottom + 14; }
    card.style.cssText = `left:${left}px;top:${Math.min(Math.max(12, top), innerHeight - 260)}px;width:${cw}px`; }
  else { spot.style.display = 'none'; ov.classList.add('dim'); card.style.cssText = `left:50%;top:50%;transform:translate(-50%,-50%);width:${Math.min(420, innerWidth - 24)}px`; }
  document.getElementById('tour-next').onclick = () => i === TOUR.length - 1 ? tourEnd() : tourShow(i + 1);
  const bk = document.getElementById('tour-back'); if (bk) bk.onclick = () => tourShow(i - 1);
  document.getElementById('tour-skip').onclick = tourEnd; document.getElementById('tour-next').focus();
}
function tourStart() { location.hash = 'home'; setTimeout(() => tourShow(0), 60); }
function tourEnd() { document.getElementById('tour').hidden = true; if (window.innerWidth <= 1024) setNav(false); try { localStorage.setItem('ilc-tour-v1', '1'); } catch (e) { } }
document.getElementById('tour-btn').onclick = tourStart;
document.addEventListener('keydown', e => { if (document.getElementById('tour').hidden) return; if (e.key === 'Escape') tourEnd(); else if (e.key === 'ArrowRight') tourI < TOUR.length - 1 ? tourShow(tourI + 1) : tourEnd(); else if (e.key === 'ArrowLeft' && tourI > 0) tourShow(tourI - 1); });
window.addEventListener('resize', () => { if (!document.getElementById('tour').hidden) tourShow(tourI); });

/* ---------- motion: page entrance and numbers that count ---------- */
const CALM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NUMS = new Map();
function countUp(root) {
  if (!root || CALM()) return;
  root.querySelectorAll('.hb, .tile .tv, .sc-val, .dres, .big, .mi-live b, .m-vals b').forEach(el => {
    if (el.children.length || el.closest('[data-nocount]')) return;
    const txt = el.textContent, m = txt.match(/^([^\d−\-]*?)([−\-]?)([£]?)([\d,]+(?:\.\d+)?)(.*)$/); if (!m) return;
    const card = el.closest('.tile, .scard, .hero, th, .mi-live, .m-vals span, .result, .out') || el.parentElement;
    const key = (card && (card.querySelector('.tl, .hl, b, small, .lab') || {}).textContent || '') + '|' + (el.closest('[data-view]') || {}).dataset?.view + '|' + Array.prototype.indexOf.call(card ? card.querySelectorAll(el.tagName) : [], el);
    const dec = (m[4].split('.')[1] || '').length, target = parseFloat(m[4].replace(/,/g, '')) * (m[2] ? -1 : 1);
    const from = NUMS.has(key) ? NUMS.get(key) : 0; NUMS.set(key, target); if (Math.abs(from - target) < 1e-9) return;
    const fmt = v => `${m[1]}${v < 0 ? '−' : (m[2] ? '' : '')}${m[3]}${Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[5]}`;
    const t0 = performance.now(), dur = 650, step = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (target - from) * e); if (k < 1) requestAnimationFrame(step); else el.textContent = txt; };
    requestAnimationFrame(step);
  });
}
function viewIn(sec) { if (!sec || CALM()) return; sec.classList.remove('view-in'); void sec.offsetWidth; sec.classList.add('view-in'); clearTimeout(sec._vt); sec._vt = setTimeout(() => sec.classList.remove('view-in'), 1200); countUp(sec); }
const curView = () => document.querySelector('[data-view]:not([hidden])');
function glowResults() { if (CALM()) return; document.querySelectorAll('[data-view]:not([hidden]) .tile, [data-view]:not([hidden]) .hero, [data-view]:not([hidden]) .mi-ctx, [data-view]:not([hidden]) .scard.on, [data-view]:not([hidden]) .dres').forEach(el => el.animate([{ boxShadow: '0 0 0 0 rgba(232,206,121,0)' }, { boxShadow: '0 0 0 4px rgba(232,206,121,.6)' }, { boxShadow: '0 0 0 0 rgba(232,206,121,0)' }], { duration: 900, easing: 'ease-out' })); }

/* ---------- small touches: sliding menu highlight, reveal on scroll ---------- */
function navPill() { const pill = document.getElementById('nav-pill'), cur = document.querySelector('.side nav a[aria-current="page"]'); if (!pill || !cur) return;
  pill.style.cssText = `transform:translateY(${cur.offsetTop}px);height:${cur.offsetHeight}px;background:${getComputedStyle(cur).getPropertyValue('--tile') || 'var(--soft)'};opacity:1`; }
const REVEAL = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('rv-in'); REVEAL.unobserve(e.target); } }), { rootMargin: '0px 0px -40px 0px' }) : null;
function revealBelow(sec) { if (!sec || !REVEAL || CALM()) return; sec.querySelectorAll('.card, .tile, .scard, .ai-card, .route, .qa a, .ai-skill').forEach(el => { if (el.getBoundingClientRect().top > innerHeight && !el.classList.contains('rv')) { el.classList.add('rv'); REVEAL.observe(el); } }); }
window.addEventListener('resize', () => navPill());
document.getElementById('sd-plan').onclick = () => sellingToPlan();

/* ---------- WHAT MATTERS MOST: tornado and break-even explorer, computed by the live model ---------- */
const RK = { metric: 'three' };
const DRIVERS = [['Q01', 'Booked events a year'], ['Q03', 'Hosted selling days'], ['Q02', 'Brand activation days'], ['Q04', 'Sign & Sip workshops'], ['Q05', 'Pour & Sign workshops'], ['Q06', 'Espresso martini evenings'], ['Q07', 'Growth in Year 2'], ['Q08', 'Growth in Year 3'], ['T07', 'Standard booking price, corporate'], ['T06', 'Standard booking price, community'], ['T18', 'Share of corporate bookings'], ['T25', 'Travel per booking'], ['H01', 'Host fee per selling day'], ['FC01', 'Conversion of passers-by'], ['P01', 'Walk-up price, milk drinks'], ['C05', 'Milk per latte'], ['S15', 'Pay rate'], ['S12', 'Employment Allowance'], ['S13', 'Wage growth'], ['S09', 'Paid coordinator time'], ['R11', 'Marketing budget']];
function withInputs(pairs, fn) { const i = SCX[G.ol], prev = pairs.map(([id]) => ENG.get(id, i)); try { pairs.forEach(([id, v]) => ENG.set(id, i, v)); return fn(ENG.buildModel()); } finally { pairs.forEach(([id], k) => ENG.set(id, i, prev[k])); } }
function rMetric(M) { const i = SCX[G.ol]; return RK.metric === 'y1' ? M.p1[i * 3] : M.p1[i * 3] + M.p1[i * 3 + 1] + M.p1[i * 3 + 2]; }
function rShow(r, v) { if (typeof v !== 'number') return String(v); if (r.unit === '%') return Math.round(v * 1000) / 10 + '%'; if (r.unit === '£') return m0(v); return String(+v.toFixed(2)); }
function rRender() {
  if (!document.getElementById('r-tor')) return;
  const key = JSON.stringify([ENG.changes(), G.ol, RK.metric]);
  document.getElementById('r-metric').innerHTML = [['three', 'Profit over three years'], ['y1', 'Profit in Year 1']].map(([k, l]) => `<button type="button" data-m="${k}" aria-pressed="${RK.metric === k}">${l}</button>`).join('');
  document.querySelectorAll('#r-metric button').forEach(b => b.onclick = () => { RK.metric = b.dataset.m; rRender(); });
  if (RK.key === key && RK.out) { ['r-base', 'r-tor', 'r-kpis', 'r-be'].forEach((id, k) => { document.getElementById(id).innerHTML = RK.out[k]; }); return; }
  document.getElementById('r-tor').innerHTML = '<p class="muted" style="padding:14px 0">Running the model for each assumption…</p>'; document.getElementById('r-be').innerHTML = '';
  clearTimeout(RK.t); RK.t = setTimeout(() => { rCompute(); RK.key = key; RK.out = ['r-base', 'r-tor', 'r-kpis', 'r-be'].map(id => document.getElementById(id).innerHTML); }, CALM() ? 30 : 650);
}
function rCompute() {
  const i = SCX[G.ol], base = rMetric(MODEL);
  document.getElementById('r-base').textContent = `${SCN[G.ol][0]} scenario now: ${m0(base)}`;
  const rows = DRIVERS.map(([id, lab]) => { const r = ENG.byId[id]; if (!r || !r.editable[i]) return null; const cur = ENG.get(id, i);
    let lo = r.orig[0], hi = r.orig[2];
    if (typeof cur === 'number' && (lo === hi || typeof lo !== 'number')) { lo = cur * 0.9; hi = cur * 1.1; }
    if (typeof cur !== 'number') { const opts = OPTS[id] || ['No', 'Yes']; lo = opts[0]; hi = opts[1]; }
    const a = withInputs([[id, lo]], rMetric) - base, b = withInputs([[id, hi]], rMetric) - base;
    return { lab, r, lo, hi, a, b, sw: Math.abs(b - a) }; }).filter(x => x && x.sw > 0.5).sort((x, y) => y.sw - x.sw);
  const mx = Math.max(1, ...rows.flatMap(x => [Math.abs(x.a), Math.abs(x.b)]));
  const bar = v => `<i class="${v >= 0 ? 'g' : 'l'}" style="width:${(Math.abs(v) / mx * 50).toFixed(1)}%;${v >= 0 ? 'left:50%' : `right:50%`}"></i>`;
  document.getElementById('r-tor').innerHTML = `<div class="tor-h"><span>Assumption (Cautious → Optimistic value)</span><span>Effect on profit</span><span>Range</span></div>` + rows.map(x => `<div class="tor-row"><span class="tor-l"><b>${esc(x.lab)}</b><small>${esc(rShow(x.r, x.lo))} → ${esc(rShow(x.r, x.hi))}</small></span><span class="tor-t">${bar(x.a)}${bar(x.b)}<em class="tor-a">${sg(x.a)}</em><em class="tor-b">${sg(x.b)}</em></span><span class="tor-s">${m0(x.sw)}</span></div>`).join('');
  const p = C.plan(yDefaults(), G.ol), be = p.breakEven, plan = yDefaults().bk, mos = isFinite(be) && plan > 0 ? (plan - be) / plan : 0;
  document.getElementById('r-kpis').innerHTML = `<div class="tile tile-hero"><span class="tl">Break-even</span><span class="tv">${isFinite(be) ? Math.round(be) + ' bookings' : 'Not reached'}</span><span class="ts">a year, on booked events alone</span></div>` + tileHtml('Planned bookings', plan, 'Year 1') + tileHtml('Margin of safety', Math.round(mos * 100) + '%', mos >= 0 ? 'bookings can fall this much before a loss' : 'below break-even') + tileHtml('Profit per booking', m0(p.bkCon), `fixed costs ${m0(p.fixedY1)} a year`);
  const groups = [['Booking prices', ['T01', 'T02', 'T06', 'T07', 'T11', 'T12']], ['Staff pay rates', ['S01', 'S01d', 'S01c']], ['Travel per booking', ['T25']], ['Running costs', ['R11', 'R12', 'R13', 'R14']], ['Milk per drink', ['C05']]];
  const beFor = f => withInputs(f, M => mk(M).plan(yDefaults(), G.ol).breakEven);
  document.getElementById('r-be').innerHTML = `<thead><tr><th></th><th>10% lower</th><th>Now</th><th>10% higher</th></tr></thead><tbody>` + groups.map(([lab, ids]) => { const ok = ids.filter(id => ENG.byId[id] && ENG.byId[id].editable[i] && typeof ENG.get(id, i) === 'number');
    const lo = beFor(ok.map(id => [id, ENG.get(id, i) * 0.9])), hi = beFor(ok.map(id => [id, ENG.get(id, i) * 1.1])), f = v => isFinite(v) ? v.toFixed(1) : '—', d = v => isFinite(v) && isFinite(be) ? `<small class="${v <= be ? 'g' : 'l'}">${v <= be ? '−' : '+'}${Math.abs(v - be).toFixed(1)}</small>` : '';
    return `<tr><td>${lab}</td><td>${f(lo)} ${d(lo)}</td><td><b>${f(be)}</b></td><td>${f(hi)} ${d(hi)}</td></tr>`; }).join('') + '</tbody>';
}
/* ---------- connect the tools to the year plan (writes model inputs; the tools stay as they are) ---------- */
function usePlan(pairs, what) { const i = SCX[G.ol]; let n = 0; pairs.forEach(([id, v]) => { const r = ENG.byId[id]; if (!r || !r.editable[i] || v === undefined || v === null || (typeof v === 'number' && !isFinite(v))) return; const nv = typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v, cur = ENG.get(id, i); if (typeof nv === 'number' ? Math.abs(nv - cur) < 1e-9 : String(nv) === String(cur)) return; ENG.set(id, i, nv); n++; }); if (!n) { toast(`Your year plan already uses these terms (${SCN[G.ol][0]} scenario).`); return; } modelChanged(); toast(`${what} is now in your year plan: ${n} input${n === 1 ? '' : 's'} updated (${SCN[G.ol][0]} scenario). Undo with Reset all.`); }
function sellingToPlan() {
  if (S.deal === 'none') { toast('“No help” is not a hosted-day deal in the model. Choose a host deal to use it in the year plan.'); return; }
  const hrs = S.end - S.start, setup = (C.P('H07', G.ol) || 6) - (C.P('H06', G.ol) || 4), mix = { supported: [1, 0], minimum: [0, 1], sponsored: [0, 0] }[S.deal] || [null, null];
  usePlan([['FC06', S.start], ['H06', hrs], ['H07', hrs + setup], ['FC07', S.day], ['H11', mix[0]], ['H12', mix[1]]], `Your selling day (${DAYLAB[S.day]}, ${t12(S.start)}–${t12(S.end)})`);
}
function dealToPlan(i) {
  const t = dTerms(i), name = DSHORT[i][1], disc = 1 - (C.P('H10', G.ol) || 0) * (C.P('H09', G.ol) || 0), host = [['H14', t.share], ['H15', t.rent], ['H07', t.paid], ['T25', t.transport]];
  const map = { 0: [['T07', t.fee], ['T10', t.paid], ['T25', t.transport]], 1: [['T06', t.fee], ['T10', t.paid], ['T25', t.transport]], 3: [['H01', disc ? t.fee / disc : t.fee], ...host], 4: [['H02', t.minimum], ...host], 5: [['H04', t.fee], ...host], 6: [['B02', t.paid], ['B03', t.free], ['T25', t.transport]], 7: host, 8: [['H14', t.share], ['H07', t.paid]] }[i];
  if (!map) { toast('This deal type has no matching inputs in the year plan.'); return; }
  usePlan(map, `“${name}”`);
}

/* ---------- live model: one refresh for every page ---------- */
const PMAP = { cPast: 'FC01', cOut: 'FC02', cIn: 'FC03', f8: 'FC04', f9: 'FC05', cap1: 'D06', cap2: 'D06b', transport: 'T25', fee: 'H01', termShare: 'H10', termDisc: 'H09', minSpend: 'H02', sponsorPrice: 'H03', sponsorFee: 'H04', uplift: 'H05', commission: 'H14', rent: 'H15', utilities: 'H16', pitch: 'H17', priceMilk: 'P01', priceBlack: 'P01b', vat: 'P03', cardPct: 'F01', cardFixed: 'F02', stamps: 'L01', redeem: 'L06', pif: 'L08' };
function plannerToModel(k, val) { const id = PMAP[k], r = id && ENG.byId[id]; if (!r || !r.editable[SCX[G.ol]]) return false; ENG.set(id, SCX[G.ol], val); modelChanged(); toast(`Saved to the model (${id}): every page updated.`); return true; }
function noteRender() { const n = ENG.changes().length, box = document.getElementById('ov-note'); box.hidden = n === 0; if (!n) return; let saved = false; try { saved = localStorage.getItem('ilc-backup-key') === JSON.stringify(ENG.changes()); } catch (e) { }
  box.querySelector('span').innerHTML = `${n} assumption${n > 1 ? 's' : ''} changed from the financial model. ${saved ? 'Backed up in your Excel model.' : '<button type="button" class="lnk" id="ov-backup">Back up to Excel</button>'}`; const bb = document.getElementById('ov-backup'); if (bb) bb.onclick = downloadExcel; }
function modelChanged(scope) {
  Object.assign(MODEL, ENG.buildModel()); DATA.presets = ENG.buildPresets(MODEL);
  if (scope !== 'plan') yBuild(); yRender(); qInit(); dInit(); sInit(); uRender(); mRender(); asRender(); if (document.body.dataset.page === 'risk') rRender();
  if (typeof S !== 'undefined' && S.a) { S.a = { ...DATA.presets[G.ol] }; S.prev = null; buildAdv(); render(); }
  noteRender(); miRefreshCalc(); countUp(curView()); glowResults(); saveChanges();
}
const MI = { sec: 'prices', q: '', changes: false, base: null }, SCN3 = ['worst', 'base', 'best'];
const OPTS = { S15: ['London Living Wage', 'National Living Wage'], S16: ['Employed', 'Freelance'], T23: ['(a) Two baristas', '(b) Barista + helper'], T24: ['(a) Two baristas', '(b) Barista + helper'] };
const MI_SECS = [
  ['prices', 'Booking prices and packages', 'What clients pay for a booked cart, what each package includes, the add-ons and the booking terms.', 'var(--c-sell)', 'var(--c-sell-50)', { Ladder: 'Package prices and hours', Mix: 'Booking mix', 'Add-on': 'Add-ons and extras', Team: 'Team per booking', Terms: 'Booking terms', Costs: 'Travel' }],
  ['walkup', 'Walk-up coffee and loyalty', 'Prices for students buying at the cart, the sign card and the launch incentives.', 'var(--c-sell)', 'var(--c-sell-50)', { 'Walk-up': 'Walk-up prices', 'Sign card': 'Sign card and pay-it-forward', Incentive: 'Launch incentives' }],
  ['experiences', 'Workshops, evenings and brand days', 'Sign & Sip, Pour & Sign, espresso martini evenings and brand activation days.', 'var(--c-rose)', 'var(--c-rose-50)', { 'Sign & Sip': 'Sign & Sip workshops', 'Pour & Sign': 'Pour & Sign workshops', Martini: 'Espresso martini evenings', Activation: 'Brand activation days' }],
  ['supplies', 'Coffee, milk and supplies', 'What goes into every drink, packaging, card fees and how the cost per drink is worked out.', 'var(--c-sky)', 'var(--c-sky-50)', { Ingredients: 'Ingredients', Packaging: 'Cups and packaging', 'Cost per drink': 'Cost per drink', Fees: 'Card fees', Method: 'Calculation methods' }],
  ['staff', 'Staff and pay', 'Wages, contract type, Employment Allowance, coordinator time and interpreting.', 'var(--c-run)', 'var(--c-run-50)', { Pay: 'Pay and contracts', Overheads: 'Coordinator and admin time', Interpreting: 'Interpreting', Staff: 'Rota', Constant: 'Constants' }],
  ['selling', 'Selling days and footfall', 'Hosted selling days, host deals, footfall, conversion and the selling window.', 'var(--c-plan)', 'var(--c-plan-50)', { Hosted: 'Hosted selling days and host deals', Conversion: 'Conversion from footfall', Footfall: 'Footfall outside counted hours', Window: 'Selling window', Capacity: 'Cart capacity', Demand: 'Demand chain (cross-check)' }],
  ['volumes', 'Volumes, growth and seasonality', 'How much ILC sells in Year 1, how it grows, inflation, and the busiest months for each stream.', 'var(--c-plan)', 'var(--c-plan-50)', { Volume: 'Activity in Year 1', Growth: 'Growth and inflation', _season: 'Seasonality: share of the year in the peak month', Timing: 'Launch timing', Market: 'Market size' }],
  ['kit', 'Kit, set-up and running costs', 'The coffee machine route, equipment, set-up and the yearly running costs.', 'var(--c-ref)', 'var(--c-ref-50)', { Kit: 'Coffee machine and kit', 'Set-up': 'Set-up costs', Running: 'Running costs' }],
  ['funding', 'Funding, tax and rules', 'Funding sources, VAT, LSE’s supplier rules and social impact values.', 'var(--c-home)', 'var(--c-home-50)', { Funding: 'Funding sources', Tax: 'VAT', 'LSE rules': 'LSE supplier rules', Impact: 'Social impact' }]];
function miPlace(r) {
  if (r.id === 'ID') return null;
  if (/^SE\d/.test(r.id)) return ['volumes', '_season'];
  for (const s of MI_SECS) if (s[5][r.cat]) return [s[0], r.cat];
  return ['funding', r.cat || 'Other'];
}
const miList = () => ENG.INPUTS.filter(r => miPlace(r));
const miShow = (r, x) => typeof x === 'number' ? String(+((r.unit === '%' ? x * 100 : x).toFixed(6))) : (x ?? '');
const miCalc = (r, x) => { if (typeof x !== 'number') return x ?? ''; const v = r.unit === '%' ? x * 100 : x; return Math.abs(v) >= 1 ? v.toLocaleString('en-GB', { maximumFractionDigits: 2 }) : String(+v.toFixed(4)); };
const miUnit = r => r.unit === '%' ? '%' : r.unit === '£' ? '£' : (r.unit || '');
function miCtl(r, i, chg) {
  const val = ENG.get(r.id, i);
  if (!r.editable[i]) return `<span class="calc" data-c="${r.id}|${i}" title="Calculated by the model from other inputs">${esc(miCalc(r, val))}</span>`;
  const opts = OPTS[r.id] || (['Yes', 'No'].includes(String(r.orig[i])) ? ['Yes', 'No'] : null);
  const ctl = opts ? `<select data-id="${r.id}" data-i="${i}" aria-label="${esc(r.name)}, ${SCN[SCN3[i]][0]}">${opts.map(o => `<option ${String(val) === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`
    : `<input data-id="${r.id}" data-i="${i}" ${typeof r.orig[i] === 'number' ? 'type="number" step="any" inputmode="decimal"' : 'type="text"'} value="${esc(miShow(r, val))}" aria-label="${esc(r.name)}, ${SCN[SCN3[i]][0]}">`;
  return ctl + (chg ? `<small class="was">was ${esc(miShow(r, r.orig[i]))}</small>` : '');
}
function miRow(r, ch) {
  const any = [0, 1, 2].some(i => ch.has(r.id + '|' + i)), src = String(r.src || '').trim();
  return `<div class="mi-row ${any ? 'is-ch' : ''}"><div class="mi-name"><b>${esc(r.name)}</b><small><span class="mi-id">${esc(r.id)}</span>${miUnit(r) ? ' · ' + esc(miUnit(r)) : ''}${r.editable.some(e => !e) ? ' · calculated by the model' : ''}</small>${src ? `<small class="mi-src" title="${esc(src)}">Source: ${esc(src)}</small>` : ''}</div>` +
    [0, 1, 2].map(i => `<div class="mi-val ${ch.has(r.id + '|' + i) ? 'ch' : ''}"><span class="mi-lab">${SCN[SCN3[i]][0]}</span>${miCtl(r, i, ch.has(r.id + '|' + i))}</div>`).join('') +
    `<div class="mi-act">${any ? `<button type="button" class="rs" data-r="${r.id}">Reset</button>` : ''}</div></div>`;
}
function miGroup(title, rows, ch) {
  return `<div class="mi-grp card"><div class="mi-grp-h"><h3>${esc(title)}</h3><span class="sub">${rows.length} input${rows.length === 1 ? '' : 's'}</span></div><div class="mi-head"><span>Assumption</span><span>Cautious</span><span>Expected</span><span>Optimistic</span><span></span></div>${rows.map(r => miRow(r, ch)).join('')}</div>`;
}
function miLive() {
  const sc = G.ol, i = SCX[sc], now = MODEL.p1[i * 3], base = MI.base ? MI.base[i * 3] : now, d = now - base;
  document.getElementById('mi-live').innerHTML = `<span class="sub">Year-1 profit · ${SCN[sc][0]}</span><b class="${now >= 0 ? 'g' : 'l'}">${m0(now)}</b><span class="mi-delta ${Math.abs(d) < 0.5 ? '' : d > 0 ? 'g' : 'l'}">${Math.abs(d) < 0.5 ? 'same as the model' : `${sg(d)} vs the model`}</span>`;
  const n = ENG.changes().length; document.getElementById('mi-chg-n').textContent = n;
  const cx = document.getElementById('mi-ctx'); if (cx) cx.innerHTML = `<span class="sub">Year-1 profit · ${SCN[sc][0]}</span> <b class="${now >= 0 ? 'g' : 'l'}">${m0(now)}</b> <span class="mi-delta2 ${Math.abs(d) < 0.5 ? '' : d > 0 ? 'g' : 'l'}">${Math.abs(d) < 0.5 ? 'same as the model' : sg(d)}</span>`;
}
function miRender() {
  const ch = new Set(ENG.changes().map(c => c.id + '|' + c.i)), list = miList(), q = MI.q.trim().toLowerCase();
  const count = s => list.filter(r => miPlace(r)[0] === s).length, changed = s => list.filter(r => miPlace(r)[0] === s && [0, 1, 2].some(i => ch.has(r.id + '|' + i))).length;
  document.getElementById('mi-nav').innerHTML = '<div class="mi-nav-h">Subjects</div>' + MI_SECS.map(s => `<button type="button" class="mi-nav-b ${!q && !MI.changes && MI.sec === s[0] ? 'on' : ''}" data-s="${s[0]}" style="--tint:${s[3]};--tile:${s[4]}"><span class="mi-dot"></span><span class="mi-nt">${s[1]}</span><span class="mi-nc">${changed(s[0]) ? `<em>${changed(s[0])} changed</em>` : count(s[0])}</span></button>`).join('');
  document.querySelectorAll('.mi-nav-b').forEach(b => b.onclick = () => { MI.sec = b.dataset.s; MI.q = ''; MI.changes = false; document.getElementById('mi-q').value = ''; document.getElementById('mi-chg').setAttribute('aria-pressed', 'false'); miRender(); document.getElementById('mi-main').scrollIntoView({ block: 'start' }); });
  const main = document.getElementById('mi-main'); let html = '';
  const bySub = (rows, s) => { const subs = s[5], order = Object.keys(subs), g = {}; rows.forEach(r => { const k = miPlace(r)[1]; (g[k] = g[k] || []).push(r); });
    return Object.keys(g).sort((x, y) => (order.indexOf(x) + 1 || 99) - (order.indexOf(y) + 1 || 99)).map(k => miGroup(subs[k] || k, g[k], ch)).join(''); };
  if (q || MI.changes) {
    const rows = list.filter(r => MI.changes ? [0, 1, 2].some(i => ch.has(r.id + '|' + i)) : `${r.id} ${r.name} ${r.cat} ${r.src}`.toLowerCase().includes(q));
    html += `<div class="mi-sec-h"><div class="mi-ctx" id="mi-ctx"></div><div><h2>${MI.changes ? 'Your changes' : `Results for “${esc(MI.q.trim())}”`}</h2><p>${rows.length ? `${rows.length} input${rows.length === 1 ? '' : 's'}, grouped by subject.` : MI.changes ? 'Nothing changed yet: the site matches the financial model as delivered.' : 'No inputs match. Try another word.'}</p></div>${MI.changes && rows.length ? '<button type="button" class="btn" id="mi-reset2">Reset all changes</button>' : ''}</div>`;
    MI_SECS.forEach(s => { const rs = rows.filter(r => miPlace(r)[0] === s[0]); if (rs.length) html += `<div class="mi-sub-sec" style="--tint:${s[3]}"><span class="mi-dot"></span>${s[1]}</div>` + bySub(rs, s); });
  } else {
    const s = MI_SECS.find(x => x[0] === MI.sec), rows = list.filter(r => miPlace(r)[0] === s[0]), nCh = changed(s[0]);
    html += `<div class="mi-sec-h" style="--tint:${s[3]};--tile:${s[4]}"><div class="mi-ctx" id="mi-ctx"></div><div><span class="cat-chip" style="--accent:${s[3]};--accent-50:${s[4]}">${rows.length} inputs${nCh ? ` · ${nCh} changed` : ''}</span><h2>${s[1]}</h2><p>${s[2]}</p></div>${nCh ? '<button type="button" class="btn" id="mi-reset-sec">Reset this subject</button>' : ''}</div>` + bySub(rows, s);
  }
  main.innerHTML = html;
  main.querySelectorAll('[data-id]').forEach(c => c.onchange = () => { const r = ENG.byId[c.dataset.id], i = +c.dataset.i; let val = c.value;
    if (c.type === 'number') { val = parseFloat(c.value); if (isNaN(val)) return; if (r.unit === '%') val /= 100; }
    ENG.set(r.id, i, val); modelChanged(); miRender(); });
  main.querySelectorAll('.rs').forEach(b => b.onclick = () => { [0, 1, 2].forEach(i => ENG.reset(b.dataset.r, i)); modelChanged(); miRender(); });
  const rsec = document.getElementById('mi-reset-sec'); if (rsec) rsec.onclick = () => { list.filter(r => miPlace(r)[0] === MI.sec).forEach(r => [0, 1, 2].forEach(i => ENG.reset(r.id, i))); modelChanged(); miRender(); };
  const r2 = document.getElementById('mi-reset2'); if (r2) r2.onclick = () => { ENG.resetAll(); modelChanged(); miRender(); };
  miLive();
}
function miRefreshCalc() { document.querySelectorAll('#mi-main .calc').forEach(s => { const [id, i] = s.dataset.c.split('|'); s.textContent = miCalc(ENG.byId[id], ENG.get(id, +i)); }); if (document.getElementById('mi-live')) miLive(); }
function miPayload() { return JSON.stringify({ model: 'ILC campus cart financial model', saved: new Date().toISOString(), changes: ENG.changes().map(c => ({ id: c.id, scenario: SCN3[c.i], was: c.from, value: c.to })) }, null, 2); }
function miInit() { if (!MI.base) MI.base = MODEL.p1.slice(); miRender(); }
document.getElementById('mi-chg').onclick = e => { MI.changes = !MI.changes; MI.q = ''; document.getElementById('mi-q').value = ''; e.currentTarget.setAttribute('aria-pressed', String(MI.changes)); miRender(); };
document.getElementById('mi-q').oninput = e => { MI.q = e.target.value; MI.changes = false; document.getElementById('mi-chg').setAttribute('aria-pressed', 'false'); miRender(); };
document.getElementById('mi-reset').onclick = () => { ENG.resetAll(); modelChanged(); miRender(); toast('Back to the financial model as delivered.'); };

/* ---------- automatic online backup: when opened on claude.ai while signed in, saved privately to the viewer's account ---------- */
const CLOUD = { ref: null, t: null, dl: null };
function cloudPayload() { return { v: 1, saved: Date.now(), changes: ENG.changes().map(c => ({ id: c.id, i: c.i, to: c.to })), rota: { staff: ROTA.staff, shifts: ROTA.shifts, next: ROTA.next } }; }
function cloudSave() { if (!CLOUD.ref) return; clearTimeout(CLOUD.t); CLOUD.t = setTimeout(() => { CLOUD.ref.set(cloudPayload()).catch(() => { }); }, 1200); }
(async () => { try {
  if (!window.claude || typeof window.claude.use !== 'function') return;
  CLOUD.dl = await window.claude.use('downloads');
  const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return;
  const uid = await user.id(); if (!uid) return;
  const ref = db.collection('data/users/' + uid).doc('planner');
  const snap = await Promise.race([ref.get(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]);
  CLOUD.ref = ref;
  const d = snap.exists ? snap.data() : null;
  if (d && Array.isArray(d.changes)) {
    ENG.resetAll(); d.changes.forEach(c => { const r = ENG.byId[c.id]; if (r && r.editable[c.i]) ENG.set(c.id, c.i, c.to); });
    if (d.rota && Array.isArray(d.rota.staff)) { ROTA.staff = d.rota.staff; ROTA.shifts = d.rota.shifts || []; ROTA.next = d.rota.next || 100; rotaSave(); }
    modelChanged(); if (d.changes.length || (d.rota && d.rota.shifts && d.rota.shifts.length)) toast('Welcome back: your saved plan is restored.');
  } else cloudSave();
} catch (e) { } })();
/* ---------- automatic online saving on GitHub (Supabase, email sign-in link): set up once with CLOUD_SETUP.md ---------- */
const SB = { c: null, user: null, t: null, loadedFor: null };
function sbSave() { if (!SB.c || !SB.user) return; clearTimeout(SB.t); SB.t = setTimeout(async () => { try { const { error } = await SB.c.from('planner_state').upsert({ user_id: SB.user.id, data: cloudPayload(), updated_at: new Date().toISOString() }); SB.err = !!error; sbStatus(); } catch (e) { SB.err = true; sbStatus(); } }, 1200); }
async function sbLoad() {
  if (!SB.user || SB.loadedFor === SB.user.id) return; SB.loadedFor = SB.user.id;
  try { const { data, error } = await SB.c.from('planner_state').select('data').eq('user_id', SB.user.id).maybeSingle(); if (error) { SB.err = true; sbStatus(); return; }
    const d = data && data.data;
    if (d && Array.isArray(d.changes)) { ENG.resetAll(); d.changes.forEach(c => { const r = ENG.byId[c.id]; if (r && r.editable[c.i]) ENG.set(c.id, c.i, c.to); });
      if (d.rota && Array.isArray(d.rota.staff)) { ROTA.staff = d.rota.staff; ROTA.shifts = d.rota.shifts || []; ROTA.next = d.rota.next || 100; try { localStorage.setItem('ilc-rota-v1', JSON.stringify(ROTA)); } catch (e) { } }
      modelChanged(); toast('Welcome back: your saved plan is restored.'); }
    else sbSave();
  } catch (e) { SB.err = true; sbStatus(); }
}
function sbStatus() {
  const el = document.getElementById('cloud-row'); if (!el) return; if (!SB.c) { el.hidden = true; return; } el.hidden = false;
  if (SB.user) { el.innerHTML = `<span class="cl-ok ${SB.err ? 'bad' : ''}">${SB.err ? 'Saving paused: will retry' : '✓ Saving automatically'}</span><small>${esc(SB.user.email || '')} · <button type="button" class="lnk" id="cl-out">Sign out</button></small>`; document.getElementById('cl-out').onclick = async () => { await SB.c.auth.signOut(); SB.loadedFor = null; toast('Signed out. Your plan stays saved online.'); }; return; }
  el.innerHTML = `<b>Keep your plan safe</b><small>Sign in with your email: everything then saves online automatically and comes back on any device.</small><input type="email" id="cl-email" placeholder="your email" aria-label="Your email"><button type="button" class="btn primary" id="cl-in">Email me a sign-in link</button>`;
  document.getElementById('cl-in').onclick = async () => { const email = (document.getElementById('cl-email').value || '').trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('Please type your email address.'); return; }
    const { error } = await SB.c.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname.replace(/index\.html$/, '') } }); toast(error ? 'The sign-in email could not be sent: ' + error.message : 'Check your email and click the link: you will be signed in here.'); };
}
(() => { try {
  if (!CLOUD_CONFIG || !CLOUD_CONFIG.url || !CLOUD_CONFIG.anonKey) return;
  const go = () => { if (!window.supabase) return;
  SB.c = window.supabase.createClient(CLOUD_CONFIG.url, CLOUD_CONFIG.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  SB.c.auth.onAuthStateChange((ev, session) => { SB.user = session ? session.user : null; sbStatus(); if (SB.user) sbLoad(); });
  SB.c.auth.getSession().then(({ data }) => { SB.user = data && data.session ? data.session.user : null; sbStatus(); if (SB.user) sbLoad(); });
  sbStatus(); };
  if (window.supabase) go(); else { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/dist/umd/supabase.js'; s.onload = go; document.head.appendChild(s); }
} catch (e) { } })();
/* ask the browser to keep this site's saved data permanently (no automatic clearing) */
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => { }); } catch (e) { }
/* keep Gary's model changes between visits (saved in this browser only) */
function saveChanges() { try { localStorage.setItem('ilc-model-changes-v1', JSON.stringify(ENG.changes().map(c => ({ id: c.id, i: c.i, to: c.to })))); } catch (e) { } if (typeof cloudSave === 'function') cloudSave(); if (typeof sbSave === 'function') sbSave(); }
(() => { try { const saved = JSON.parse(localStorage.getItem('ilc-model-changes-v1') || '[]'); let n = 0;
  saved.forEach(c => { const r = ENG.byId[c.id]; if (r && r.editable[c.i]) { ENG.set(c.id, c.i, c.to); n++; } });
  if (n) { Object.assign(MODEL, ENG.buildModel()); DATA.presets = ENG.buildPresets(MODEL); if (typeof S !== 'undefined' && S.a) S.a = { ...DATA.presets[G.ol] }; } } catch (e) { } })();
scnInit(); miInit(); yInit(); qInit(); dInit(); sInit(); uInit(); route(); setOutlook('base');
noteRender();
(() => { const bt = document.getElementById('boot'), done = () => { bt.hidden = true; };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
  const wait = Math.max(0, 900 - (performance.now() - (window.__boot0 || 0)));
  setTimeout(() => { bt.classList.add('boot-out'); viewIn(curView()); setTimeout(() => { done(); let seen = false; try { seen = !!localStorage.getItem('ilc-tour-v1'); } catch (e) { } if (!seen && !/[?&]notour/.test(location.search)) tourStart(); }, 550); }, wait); })();
