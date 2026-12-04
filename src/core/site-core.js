// SITECORE START
const SCI = { worst: 0, base: 1, best: 2 };
function mk(M) {
  const P0 = (id, sc) => { const v = M.IN[id]; return v ? v[SCI[sc]] : undefined; };
  // M.staffOv (set by the Staff page) replaces team costs everywhere; null = the financial model's own values
  const P = (id, sc) => (id === 'S17' && M.staffOv) ? M.staffOv.bar : P0(id, sc);
  const T3 = (arr, sc) => arr[SCI[sc]];
  const teamA = sc => M.staffOv ? M.staffOv.teamA : T3(M.teamA, sc), teamB = sc => M.staffOv ? M.staffOv.teamB : T3(M.teamB, sc);
  function staffRatios(sc) {
    const o = M.staffOv; if (!o) return { bk: 1, ba: 1, hs: 1, ss: 1, ps: 1, em: 1, bar: 1, A: 1 };
    const tA = T3(M.teamA, sc), tB = T3(M.teamB, sc), rA = o.teamA / tA, rB = o.teamB / tB;
    const hB = P0('T19', sc) * P0('T05', sc) + P0('T20', sc) * P0('T10', sc) + (1 - P0('T19', sc) - P0('T20', sc) - P0('T21', sc)) * P0('T10', sc), hA = P0('T21', sc) * P0('T15', sc);
    const rBk = (hB * o.teamB + hA * o.teamA) / (hB * tB + hA * tA);
    const rSs = (P0('X06', sc) * o.bar + P0('X07', sc) * o.teamB) / (P0('X06', sc) * P0('S17', sc) + P0('X07', sc) * tB);
    return { bk: rBk, ba: rA, hs: rB, ss: rSs, ps: rB, em: rA, bar: o.bar / P0('S02', sc), A: rA };
  }

  function quoteCart(o, sc) {
    const tiers = { Small: ['T01', 'T02', 'T03', 'T04', 'T05'], Standard: ['T06', 'T07', 'T08', 'T09', 'T10'], Large: ['T11', 'T12', 'T13', 'T14', 'T15'] };
    const payg = o.tier === 'Pay-as-you-go';
    const t = payg ? tiers.Small : tiers[o.tier];
    const base = P(o.rate === 'Corporate' ? t[1] : t[0], sc);
    const drinks = payg ? o.guests : P(t[2], sc);
    const hours = (payg ? P('T09', sc) : P(t[3], sc)) + o.extraHours;
    const paid = (payg ? P('T10', sc) : P(t[4], sc)) + o.extraHours;
    const large = o.tier === 'Large';
    const team = large ? 'Two baristas' : 'Deaf barista + helper';
    const tc = large ? teamA(sc) : teamB(sc);
    const cap = large ? P('D06b', sc) : P('D06', sc);
    const guestSales = payg ? o.guests * T3(M.wu_rev, sc) : 0;
    const pkg = payg ? Math.max(base, guestSales) : base;
    const add = {
      hours: o.extraHours * P('A01', sc), drinks: o.extraDrinks * P('A03', sc),
      bsl: o.bsl ? (o.rate === 'Corporate' ? P('A07', sc) : P('A06', sc)) : 0,
      tasting: o.tasting ? P('A12', sc) : 0, bags: o.bags * P('A15', sc),
      sleeves: o.sleeves ? (drinks + o.extraDrinks) * P('A19', sc) * (1 + P('A20', sc)) : 0, travel: o.travel
    };
    const quote = pkg + add.hours + add.drinks + add.bsl + add.tasting + add.bags + add.sleeves + add.travel;
    const vat = quote * P('P03', sc);
    const staff = paid * tc;
    const drinkCost = (drinks + o.extraDrinks + o.extraHours * P('A01b', sc)) * P('C09', sc);
    const cardLoy = payg ? o.guests * (T3(M.wu_card, sc) + T3(M.loy, sc)) : 0;
    const addCost = (o.bsl ? P('A08', sc) * P('S17', sc) + P('A09', sc) * P('A10', sc) : 0) + (o.tasting ? P('A13', sc) : 0) + o.bags * P('A16', sc)
      + (o.sleeves ? (drinks + o.extraDrinks) * P('A19', sc) : 0) + (o.extraDrinks > 0 ? 0.2 * tc : 0);
    const transport = P('T25', sc) + o.travel;
    const floor = staff + drinkCost + cardLoy + addCost + transport;
    const flags = [];
    if (quote < floor) flags.push(['bad', 'Below the price floor: do not quote this.']);
    if (drinks + o.extraDrinks > hours * cap) flags.push(['warn', 'More drinks than the team can make: add an hour or a second barista.']);
    if (o.tier === 'Small' && o.extraDrinks > 0) flags.push(['warn', 'Extra drinks are sold on Standard and Large only: suggest Standard.']);
    if (o.lse) flags.push(['info', `LSE can use ILC as a single supplier until total orders pass £${P('LS01', sc).toLocaleString('en-GB')} (about ${Math.round(P('LS01', sc) / Math.max(1, quote))} bookings like this). LSE pays 30 days later and cannot pay a deposit.`]);
    return { kind: 'cart', quote, vat, total: quote + vat, clientCost: o.reclaim ? quote : quote + vat, floor, contribution: quote - floor,
      parts: [['Package', pkg], ['Extra hours', add.hours], ['Extra drinks', add.drinks], ['Mini BSL moment', add.bsl], ['Coffee tasting', add.tasting], ['Bean gift bags', add.bags], ['Branded sleeves', add.sleeves], ['Extra travel', add.travel]],
      costs: [['Staff', staff], ['Coffee, milk and cups', drinkCost], ['Card fees and loyalty', cardLoy], ['Add-on costs', addCost], ['Travel', transport]],
      deafHours: paid + (o.bsl ? P('A08', sc) : 0), cancel: quote * P('T26', sc), team, paid, drinks: drinks + o.extraDrinks, hours, flags };
  }
  function quoteSS(size, sc) {
    const n = Math.min(size, P('X05', sc));
    const rev = P('X01', sc) + Math.max(0, n - P('X02', sc)) * P('X03', sc);
    const staff = P('X06', sc) * P('S17', sc) + P('X07', sc) * teamB(sc);
    const drinks = n * P('C09', sc), other = n * P('A10', sc) + P('T25', sc);
    return { kind: 'ss', quote: rev, n, floor: staff + drinks + other, costs: [['Deaf presenter and cart team', staff], ['Coffee for guests', drinks], ['Sign cards and travel', other]], deafHours: P('X06', sc) + P('X07', sc) };
  }
  function quotePS(guests, rate, sc) {
    const n = Math.max(guests, P('X11', sc));
    const price = rate === 'Corporate' ? P('X09', sc) : P('X08', sc);
    const rev = n * price, staff = P('X12', sc) * teamB(sc), milk = P('X13', sc) * P('C09', sc), other = P('T25', sc);
    return { kind: 'ps', quote: rev, n, price, floor: staff + milk + other, costs: [['Barista and helper', staff], ['Practice milk and coffee', milk], ['Travel', other]], deafHours: P('X12', sc) };
  }
  function quoteMartini(guests, perHead, sc) {
    const rev = guests * perHead, cocktails = guests * P('X16', sc);
    const staff = P('X18', sc) * teamA(sc), ingr = cocktails * P('X17', sc), other = P('X19', sc) * P('X20', sc) + P('T25', sc);
    return { kind: 'em', quote: rev, floor: staff + ingr + other, costs: [['Two baristas', staff], ['Cocktail ingredients', ingr], ['Event notice share and travel', other]], deafHours: P('X18', sc), cocktails };
  }
  function quoteBrand(hours, paid, drinks, markup, sc) {
    const staff = paid * teamA(sc), dc = drinks * P('C09', sc), tr = P('T25', sc), floor = staff + dc + tr, rate = floor * (1 + markup);
    return { kind: 'ba', quote: rate, floor, costs: [['Two baristas', staff], ['Free drinks', dc], ['Travel', tr]], deafHours: paid, perHour: rate / hours,
      capOk: drinks <= hours * P('D06b', sc), market: rate >= 850 && rate <= 1450 ? 'within the London range (£850–£1,450)' : rate < 850 ? 'below the London range' : 'above the London range' };
  }
  const STREAMS = ['bk', 'ba', 'hs', 'ss', 'ps', 'em'];
  function plan(vol, sc) {
    const u = M.UE, g = [1, 1 + vol.g2, (1 + vol.g2) * (1 + vol.g3)], R = staffRatios(sc);
    const s13 = P('S13', sc), c16 = P('C16', sc), r15 = P('R15', sc), pIdx = P('Q09', sc) === 'Yes';
    const yrs = [0, 1, 2].map(n => {
      const wi = Math.pow(1 + s13, n), ii = Math.pow(1 + c16, n), oi = Math.pow(1 + r15, n), pi = pIdx ? wi : 1;
      const units = STREAMS.map(k => vol[k] * g[n]);
      const sum = f => STREAMS.reduce((t, k, i) => t + units[i] * f(k), 0);
      const revU = k => T3(u[k].rev, sc) + (k === 'ba' ? T3(u.ba.staff, sc) * (R.ba - 1) * (1 + P0('B04', sc)) : 0);
      const rev = sum(revU) * pi;
      const byStream = Object.fromEntries(STREAMS.map((k, i) => [k, units[i] * revU(k) * pi]));
      const staff = sum(k => T3(u[k].staff, sc) * R[k]) * wi, drinks = sum(k => T3(u[k].drinks, sc)) * ii, other = sum(k => T3(u[k].other, sc)) * oi;
      const loyx = n === 0 ? T3(M.loyx, sc) * (vol.hs * T3(u.hs.dr, sc) + vol.bk * P('T22', sc) * P('T16', sc)) / Math.max(1e-9, (P('Q03', sc) * T3(u.hs.dr, sc) + P('Q01', sc) * P('T22', sc) * P('T16', sc))) : 0;
      const contribution = rev - staff - drinks - other - loyx;
      const fixed = T3(u.fix, sc) * oi, coord = T3(u.coord, sc) * wi * R.bar, dep = T3(u.dep, sc), oneoff = n === 0 ? T3(M.oneoff, sc) : 0;
      const profit = contribution - fixed - coord - dep - oneoff;
      return { units, rev, byStream, staff, drinks, other, loyx, contribution, fixed, coord, dep, oneoff, profit,
        deafHours: sum(k => T3(u[k].dh, sc)), cups: sum(k => T3(u[k].dr, sc)), personHours: sum(k => T3(u[k].ph, sc)) };
    });
    const fixedY1 = T3(M.UE.fix, sc) + T3(M.UE.coord, sc) * R.bar + T3(M.UE.dep, sc);
    const bkCon = T3(M.UE.bk.con, sc) - T3(M.UE.bk.staff, sc) * (R.bk - 1);
    return { yrs, pays: yrs.every(y => y.profit >= 0), grows: yrs[1].profit > yrs[0].profit && yrs[2].profit > yrs[1].profit,
      breakEven: bkCon > 0 ? fixedY1 / bkCon : Infinity, fixedY1, bkCon };
  }
  function deal(t, sc) {
    const sales = t.guests * T3(M.wu_rev, sc);
    const revenue = t.fee + Math.max(sales, t.minimum);
    const staff = t.paid * (t.team === 'a' ? teamA(sc) : teamB(sc));
    const drinks = (t.guests + t.free) * P('C09', sc) + t.guests * (T3(M.wu_card, sc) + T3(M.loy, sc));
    const host = sales * t.share + t.rent;
    const result = revenue - staff - drinks - host - t.transport;
    return { sales, revenue, staff, drinks, host, transport: t.transport, result, verdict: result < 0 ? 'Loses money' : result < 100 ? 'Thin: under £100' : 'Worth doing' };
  }
  function staffCost(o) {
    const R = M.rules;
    const one = (wage, hours, under21) => {
      const gross = wage * hours * (o.freelance ? 1 : 1 + R.hol);
      const ni = (o.freelance || o.ea || under21) ? 0 : Math.max(0, gross - R.niThr) * R.niRate;
      const pen = o.freelance ? 0 : (gross > R.aeTrig ? (Math.min(gross, R.penHi) - R.penLo) * R.pen : 0);
      return { gross, ni, pen, total: gross + ni + pen, perHour: (gross + ni + pen) / hours };
    };
    const b = one(o.wage, o.hoursB, false), h = one(o.helperWage, o.hoursH, true);
    return { barista: b, helper: h, teamA: 2 * b.perHour, teamB: b.perHour + h.perHour, teamC: b.perHour + h.perHour + o.presenter };
  }
  function placement(o, sc) {
    const margin = o.charge - o.cost, hours = o.perWeek * o.weeks;
    return { margin, hours, annual: margin * hours, fte: hours / P('S14', sc), hostCharge: o.charge * hours };
  }
  function startup(route, sc, wc) {
    const e = M.equip, up = { 'Free-on-loan': T3(e.folUp, sc), Lease: T3(e.leaseUp, sc), Buy: T3(e.buyUp, sc) }[route];
    const yearly = { 'Free-on-loan': T3(e.folYr, sc), Lease: T3(e.leaseYr, sc), Buy: 0 }[route];
    const writeOff = { 'Free-on-loan': T3(e.folWo, sc), Lease: T3(e.leaseWo, sc), Buy: T3(e.buyWo, sc) }[route];
    const three = { 'Free-on-loan': T3(e.cost3fol, sc), Lease: T3(e.cost3lease, sc), Buy: T3(e.cost3buy, sc) };
    const L = M.launchParts; const parts = [['Cart and kit (' + route.toLowerCase() + ')', up], ['Opening stock', T3(L.stock, sc)], ['First-year insurance and hygiene training', T3(L.prepaid, sc)], ['Card reader, jugs, stencil, sign cards', T3(L.oneoff, sc)]];
    const launch = parts.reduce((t, p) => t + p[1], 0);
    return { parts, launch, wc, total: launch + wc, yearly, writeOff, three };
  }
  return { P, T3, quoteCart, quoteSS, quotePS, quoteMartini, quoteBrand, plan, deal, staffCost, placement, startup, STREAMS, teamA, teamB };
}
// SITECORE END