// CORE START
const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
const DAYS = ['Typical weekday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function slotStats(slots) {
  return slots.map(s => {
    const [hh, mm] = s.start.split(':').map(Number);
    const mid = hh * 60 + mm + s.mins / 2;
    const k = 60 / s.mins;
    return { ...s, hour: Math.floor(mid / 60), inH: s.inn * k, outH: s.out * k, pastH: s.past * k, movH: (s.inn + s.out + s.past) * k };
  });
}

function buildProfile(slots, a) {
  const st = slotStats(slots);
  const counted = {};
  st.forEach(s => { (counted[s.hour] = counted[s.hour] || []).push(s); });
  const avg = (arr, key) => arr.reduce((t, x) => t + x[key], 0) / arr.length;
  const typ = {};
  const cHours = Object.keys(counted).map(Number).sort((x, y) => x - y);
  cHours.forEach(h => { typ[h] = { inn: avg(counted[h], 'inH'), out: avg(counted[h], 'outH'), past: avg(counted[h], 'pastH'), how: 'counted', n: counted[h].length }; });
  HOURS.forEach(h => {
    if (typ[h]) return;
    if (h === 8 || h === 9) {
      const f = h === 8 ? a.f8 : a.f9, b = typ[10];
      typ[h] = { inn: b.inn * f, out: b.out * f, past: b.past * f, how: 'estimated', n: 0 };
      return;
    }
    const lo = Math.max(...cHours.filter(x => x < h)), hi = Math.min(...cHours.filter(x => x > h));
    const t = (h - lo) / (hi - lo), L = typ[lo], H = typ[hi];
    typ[h] = { inn: L.inn + (H.inn - L.inn) * t, out: L.out + (H.out - L.out) * t, past: L.past + (H.past - L.past) * t, how: 'interpolated', n: 0 };
  });
  // day factors: each slot's movements vs its hour's average, averaged by weekday
  const hourAvgMov = {};
  cHours.forEach(h => { hourAvgMov[h] = avg(counted[h], 'movH'); });
  const factors = { 'Typical weekday': 1 };
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach(d => {
    const ds = st.filter(s => s.day === d);
    factors[d] = ds.length ? ds.reduce((t, s) => t + s.movH / hourAvgMov[s.hour], 0) / ds.length : 1;
  });
  const own = {};
  ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].forEach(d => {
    own[d] = {};
    const ds = st.filter(s => s.day === d);
    [...new Set(ds.map(s => s.hour))].forEach(h => {
      const hs = ds.filter(s => s.hour === h);
      own[d][h] = { inn: avg(hs, 'inH'), out: avg(hs, 'outH'), past: avg(hs, 'pastH') };
    });
  });
  return { typ, factors, slots: st, own };
}

function unitEconomics(a) {
  const shelf = (1 - a.blackShare) * a.priceMilk + a.blackShare * a.priceBlack;
  const rev = shelf / (1 + a.vat);
  const card = shelf * a.cardPct + a.cardFixed;
  const loyalty = (a.redeem / a.stamps) * rev + (a.redeem / a.stamps) * a.pif * (a.priceMilk / (1 + a.vat));
  const commission = a.commission * rev;
  const unitCost = a.cupCost + card + loyalty + commission;
  return { shelf, rev, card, loyalty, commission, unitCost, perCup: rev - unitCost };
}

function hourly(prof, a, day, support, team) {
  const f = prof.factors[day] || 1;
  const cap = team === 'two' ? a.cap2 : a.cap1;
  const teamCost = team === 'two' ? a.teamA : a.teamB;
  const u = unitEconomics(a);
  const lift = support === 'sponsored' ? a.uplift : 1;
  return HOURS.map(h => {
    const p = prof.typ[h];
    const o = day !== 'Typical weekday' && prof.own && prof.own[day] ? prof.own[day][h] : null;
    const inn = o ? o.inn : p.inn * f, out = o ? o.out : p.out * f, past = o ? o.past : p.past * f;
    const how = o ? 'counted that day' : (day === 'Typical weekday' ? p.how : (p.how === 'counted' ? 'counted on other days' : p.how));
    const demand = (past * a.cPast + out * a.cOut + inn * a.cIn) * lift;
    const sold = Math.min(demand, cap);
    return { h, how, inn, out, past, mov: inn + out + past, demand, cap, sold, lost: Math.max(0, demand - cap),
             conv: (inn + out + past) ? sold / (inn + out + past) : 0, contribution: sold * u.perCup, pays: sold * u.perCup - teamCost, teamCost };
  });
}

function dayResult(rows, a, start, end, support, team) {
  const u = unitEconomics(a);
  const open = rows.filter(r => r.h >= start && r.h < end);
  const hrs = end - start;
  const teamCost = team === 'two' ? a.teamA : a.teamB;
  const cups = open.reduce((t, r) => t + r.sold, 0);
  const mov = open.reduce((t, r) => t + r.mov, 0);
  const lost = open.reduce((t, r) => t + r.lost, 0);
  const revenue = cups * u.rev;
  const cupCosts = cups * u.unitCost;
  const staffService = hrs * teamCost;
  const staffSetup = a.setup * teamCost;
  const other = a.transport + a.rent + a.utilities + a.pitch;
  const base = revenue - cupCosts - staffService - staffSetup - other;
  const termFee = a.fee * (1 - a.termShare * a.termDisc);
  let support$ = 0;
  if (support === 'supported') support$ = termFee;
  if (support === 'minimum') support$ = Math.max(0, a.minSpend - revenue);
  if (support === 'sponsored') support$ = a.sponsorFee;
  const result = base + support$;
  const fixed = staffService + staffSetup + other;
  let beCups;
  if (support === 'minimum') beCups = a.minSpend >= fixed ? 0 : Math.max(fixed / u.perCup, a.minSpend / u.rev);
  else beCups = Math.max(0, (fixed - support$) / u.perCup);
  return { start, end, hrs, cups, mov, lost, revenue, cupCosts, staffService, staffSetup, other, support$, result, base,
           beCups, beConv: mov ? beCups / mov : 0, conv: mov ? cups / mov : 0, paidHours: hrs + a.setup, perPaidHour: result / (2 * (hrs + a.setup)) };
}

function bestWindows(rows, a, support, team) {
  const all = [];
  for (let s = 8; s <= 18; s++) for (let e = s + 1; e <= 19; e++) all.push(dayResult(rows, a, s, e, support, team));
  const byLen = {};
  all.forEach(w => { if (!byLen[w.hrs] || w.result > byLen[w.hrs].result) byLen[w.hrs] = w; });
  const best = all.reduce((b, w) => (!b || w.result > b.result ? w : b), null);
  return { all, byLen, best };
}
// CORE END