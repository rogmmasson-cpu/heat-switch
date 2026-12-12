{
const D = window.HS_DATA;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem('hs2_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hs2_' + k, JSON.stringify(v)); } catch (e) {} }
};
const FIELDS = ['zip','tman','eutil','gutil','hprate','eprice','gprice','model','c5','c17','c47','q5','q17','q47','cm5','cm17','cm47','qm5','qm17','qm47','derate','defrost','eff','dload','dtemp','tbal','tin','fitcut','tday','tnight','nfrom','nto','hstyle','hsqft','hwall','hwint','hera','hfound','huwall','huattic','huair','hwin','hgain','occA','occC','occW','fuel','fprice'];
const TP = [5, 17, 47];
let S = { calendar: [], models: [], lat: null, lon: null, place: '', state: '' };
let wx = null, emp = null, fitR = null;

/* ---------- profile state ---------- */
function snapshot() {
  const o = {};
  for (const k of FIELDS) { const el = $(k); o[k] = el.type === 'checkbox' ? el.checked : el.value; }
  return { v: 2, inputs: o, calendar: S.calendar, models: S.models, lat: S.lat, lon: S.lon, place: S.place, state: S.state, fsave: S.fsave || {} };
}
function persist() { LS.set('profile', snapshot()); }
function load(p) {
  const base = D.defaults, inp = Object.assign({}, base, (p && p.inputs) || {});
  if (inp.huwin && (!p.inputs.hwint || p.inputs.hwint === 'era')) inp.hwint = 'repl';
  S.calendar = (p && p.calendar) || base.calendar.slice();
  S.models = (p && p.models) || [];
  S.fsave = (p && p.fsave) || {};
  S.lat = p && p.lat; S.lon = p && p.lon; S.place = (p && p.place) || ''; S.state = (p && p.state) || '';
  fillSelects();
  for (const k of FIELDS) { const el = $(k); if (!el) continue; if (el.type === 'checkbox') el.checked = !!inp[k]; else el.value = inp[k] ?? ''; }
  if (!allModels().some(m => m.id === $('model').value)) $('model').value = D.models[0].id;
  const m = allModels().find(x => x.id === $('model').value);
  const anyCop = ['c5','c17','c47'].some(k => $(k).value !== '');
  if (!anyCop) setModel(m.id); else showSrc(m);
  if (!$('eprice').value || !$('gprice').value) applyRates(); else rateMsg();
  $('where').textContent = S.place ? S.place + ' ' + $('zip').value : 'Enter a ZIP code below';
  lastFuel = $('fuel').value; if (typeof fuelUI === 'function') fuelUI(false);
  drawCal();
}

/* ---------- selects, models, rates ---------- */
const allModels = () => [...S.models, ...D.models];
function fillSelects() {
  $('eutil').innerHTML = D.elec.map(u => `<option value="${u.id}">${esc(u.n)}</option>`).join('');
  $('gutil').innerHTML = D.gas.map(u => `<option value="${u.id}">${esc(u.n)}</option>`).join('');
  $('hwint').innerHTML = Object.entries(D.windows).map(([k, w]) => `<option value="${k}">${esc(w.n)}${w.u != null ? ` (U ${w.u})` : ''}</option>`).join('');
  $('hwall').innerHTML = Object.entries(D.walls).map(([k, w]) => `<option value="${k}">${esc(w.n)}${w.u != null ? ` (U ${w.u})` : ''}</option>`).join('');
  $('model').innerHTML = (S.models.length ? `<optgroup label="My saved models">${S.models.map(m => `<option value="${esc(m.id)}">${esc(m.n)}</option>`).join('')}</optgroup>` : '') +
    `<optgroup label="Library">${D.models.map(m => `<option value="${m.id}">${esc(m.n)}</option>`).join('')}</optgroup>` +
    `<option value="custom">Custom — type my own numbers</option>`;
}
function showSrc(m) { $('modelsrc').textContent = 'Source: ' + (m ? m.s : 'your numbers.'); $('del').hidden = !S.models.some(s => m && s.id === m.id); }
function setModel(id) {
  const m = allModels().find(x => x.id === id);
  $('model').value = m ? m.id : 'custom';
  if (m) {
    const put = (keys, arr) => keys.forEach((k, i) => $(k).value = arr && arr[i] != null ? arr[i] : '');
    put(['c5','c17','c47'], m.c); put(['q5','q17','q47'], m.q); put(['cm5','cm17','cm47'], m.cmin); put(['qm5','qm17','qm47'], m.qmin);
  }
  showSrc(m);
}
function rateMsg(t) {
  if (t) { $('ratemsg').textContent = t; return; }
  const e = D.elec.find(u => u.id === $('eutil').value), g = D.gas.find(u => u.id === $('gutil').value);
  $('ratemsg').textContent = (e && e.std != null ? `Electric = supply + delivery${$('hprate').checked ? ' on the heat pump rate' : ''}, before the customer charge. ` : '') +
    (g && g.p != null ? 'Gas = winter supply + delivery, before the customer charge. ' : '') + `Built-in rates as of ${D.asOf}.`;
}
function applyRates() {
  const e = D.elec.find(u => u.id === $('eutil').value), g = D.gas.find(u => u.id === $('gutil').value);
  if (e && e.std != null) $('eprice').value = ($('hprate').checked ? e.hp : e.std).toFixed(5);
  if (g && g.p != null) $('gprice').value = g.p.toFixed(4);
  rateMsg();
}

/* ---------- rate calendar ---------- */
function drawCal() {
  const rows = S.calendar;
  $('cal').innerHTML = rows.length ? `<div class="r hint"><span>From</span><span>$/kWh</span><span>$/therm</span><span></span></div>` + rows.map((r, i) =>
    `<div class="r"><input type="date" data-i="${i}" data-f="d" value="${esc(r.d || '')}" aria-label="Effective date"><input type="number" step="0.00001" data-i="${i}" data-f="e" value="${r.e ?? ''}" placeholder="same" aria-label="Electric $/kWh"><input type="number" step="0.0001" data-i="${i}" data-f="g" value="${r.g ?? ''}" placeholder="same" aria-label="Gas $/therm"><button class="ghost sm" data-del="${i}" type="button" aria-label="Remove">✕</button></div>`).join('')
    : '<p class="hint">No changes scheduled.</p>';
  if (rows.length) $('caldet').open = true;
}
$('cal').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.i, f = t.dataset.f; if (!f) return;
  S.calendar[i][f] = f === 'd' ? t.value : (t.value === '' ? null : +t.value); persist(); render();
});
$('cal').addEventListener('click', e => { const i = e.target.dataset.del; if (i == null) return; S.calendar.splice(+i, 1); drawCal(); persist(); render(); });
$('caladd').onclick = () => {
  const now = new Date(); const y = now.getFullYear();
  const next = D.rateDates.map(r => { let d = `${y}-${r.d}`; if (d <= ymd(now)) d = `${y + 1}-${r.d}`; return d; }).sort()[0];
  S.calendar.push({ d: next, e: null, g: null }); drawCal(); persist(); render();
};
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Backup fuel. Every cost is figured per "therm-equivalent" (100,000 Btu of fuel energy), so G is the fuel's price per 100,000 Btu.
const FU = () => D.fuels[$('fuel').value] || D.fuels.gas;
function fuelG(E, G) {
  const f = FU();
  if (f === D.fuels.gas) return G;
  if (f === D.fuels.resist) return E * 100000 / f.btu;
  const p = num('fprice'); return isFinite(p) ? p * 100000 / f.btu : NaN;
}
const fUnits = th => { const f = FU(), u = th * 100000 / f.btu; return `${f.unit === 'cord' ? u.toFixed(2) : f.unit === 'kWh' ? Math.round(u).toLocaleString() : u.toFixed(1)} ${f.units}`; };
function rateAt(day, I) {
  let E = I.E, G = I.G;
  for (const r of [...S.calendar].filter(r => r.d).sort((a, b) => a.d < b.d ? -1 : 1)) {
    if (r.d <= day) { if (r.e != null && isFinite(r.e)) E = r.e; if (r.g != null && isFinite(r.g)) G = r.g; }
  }
  return { E, G: fuelG(E, G) };
}

/* ---------- physics ---------- */
const num = id => { const v = parseFloat($(id).value); return isFinite(v) ? v : NaN; };
function inputs() {
  return {
    E: num('eprice'), G: num('gprice'), eff: num('eff') / 100,
    c: [num('c5'), num('c17'), num('c47')], q: [num('q5'), num('q17'), num('q47')],
    cm: [num('cm5'), num('cm17'), num('cm47')], qm: [num('qm5'), num('qm17'), num('qm47')],
    der: (num('derate') || 0) / 100, dfr: (num('defrost') || 0) / 100,
    load: num('dload'), dt: num('dtemp'), tb: num('tbal'), tin: num('tin')
  };
}
function curve(T, arr, capMode) {
  const p = TP.map((t, i) => [t, arr[i]]).filter(x => x[1] > 0);
  if (!p.length) return NaN;
  if (p.length === 1) return p[0][1];
  if (T <= p[0][0]) { const [a, b] = p; const v = a[1] + (b[1] - a[1]) / (b[0] - a[0]) * (T - a[0]); return capMode ? Math.max(0, v) : v; }
  if (T >= p[p.length - 1][0]) {
    const a = p[p.length - 2], b = p[p.length - 1];
    if (capMode) return b[1];
    return Math.min(b[1] + (b[1] - a[1]) / (b[0] - a[0]) * (T - b[0]), b[1] * 1.25);
  }
  for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (T >= a[0] && T <= b[0]) return a[1] + (b[1] - a[1]) * (T - a[0]) / (b[0] - a[0]); }
}
const capMax = (T, I) => { const v = curve(T, I.q, true); return isFinite(v) && I.q.filter(x => x > 0).length >= 2 ? v : null; };
function frost(T, RH, I) {
  if (!(I.dfr > 0) || !isFinite(RH) || RH <= 60) return 1;
  const tri = T >= 25 && T <= 35 ? (T - 25) / 10 : T > 35 && T <= 45 ? (45 - T) / 10 : 0;
  return 1 - I.dfr * tri * Math.min(1, (RH - 60) / 40);
}
function cop(T, I, L, RH) {
  let c = curve(T, I.c);
  if (!isFinite(c)) return NaN;
  const cMin = curve(T, I.cm), qMin = curve(T, I.qm, true), qMax = capMax(T, I);
  if (L != null && isFinite(L) && isFinite(cMin) && isFinite(qMin) && qMax && qMax > qMin) {
    if (L < qMin) c = cMin * (1 - 0.25 * (1 - L / qMin));
    else if (L < qMax) c = cMin + (c - cMin) * (L - qMin) / (qMax - qMin);
  }
  return Math.max(1, c * frost(T, RH, I) * (1 - I.der));
}
// Heat load from the house model. sh = indoor temperature change from the model's indoor temp (°F): it shifts the balance point 1:1.
const loadAt = (T, I, sh = 0) => I.load > 0 && isFinite(I.tb) && I.tb > I.dt ? Math.max(0, I.load * (I.tb + sh - T) / (I.tb - I.dt)) : null;
// Body heat from the people at home in a given hour (t = 'YYYY-MM-DDTHH...'), Btu/h.
function occAt(t) {
  const P = D.people, A = Math.max(0, num('occA') || 0), C = Math.max(0, num('occC') || 0), Wfh = Math.min(A, Math.max(0, num('occW') || 0));
  if (!A && !C) return 0;
  const hr = +t.slice(11, 13), dow = new Date(t.slice(0, 10) + 'T12:00').getDay(), wkend = dow === 0 || dow === 6, all = A + P.child * C;
  if (hr >= 22 || hr < 6) return all * P.asleep;
  if (wkend) return all * P.awake * P.weekendHome;
  if (hr < 8 || hr >= 17) return all * P.awake;
  if (hr < 15) return Wfh * P.awake;
  return (Wfh + P.child * C) * P.awake;
}
// House load after body heat from the people at home that hour.
const netLoad = (L, t) => L == null ? null : Math.max(0, L - occAt(t));
const breakeven = (R, I) => R.E * 29.307 * I.eff / R.G;
function crossover(R, I, RH) {
  const bk = breakeven(R, I); if (!isFinite(bk)) return null;
  for (let T = -30; T <= 75; T += 0.1) if (cop(T, I, loadAt(T, I), RH) >= bk) return T;
  return null;
}

/* ---------- weather and lookups ---------- */
async function lookup() {
  const z = $('zip').value.trim();
  if (!/^\d{5}$/.test(z)) { $('locmsg').textContent = 'Enter a 5-digit ZIP.'; return; }
  $('locmsg').textContent = 'Looking up…';
  try {
    const r = await fetch('https://api.zippopotam.us/us/' + z); if (!r.ok) throw 0;
    const j = await r.json(), pl = j.places[0];
    S.place = pl['place name'] + ', ' + pl['state abbreviation']; S.state = pl['state abbreviation'];
    S.lat = +pl.latitude; S.lon = +pl.longitude; $('where').textContent = S.place + ' ' + z; persist();
    await forecast(); utilHint();
  } catch (e) { offline('Lookup failed.'); }
  render();
}
async function forecast() {
  if (S.lat == null) return;
  try {
    const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.lat}&longitude=${S.lon}&current=temperature_2m,relative_humidity_2m&hourly=temperature_2m,relative_humidity_2m&temperature_unit=fahrenheit&timezone=auto&forecast_days=7`);
    if (!w.ok) throw 1;
    wx = await w.json(); LS.set('wx', { at: Date.now(), wx });
    $('locmsg').textContent = `Live forecast loaded for ${S.place}.`; $('wxnote').hidden = true; $('fitgo').disabled = !emp;
  } catch (e) { offline('Weather could not load.'); }
}
function offline(msg) {
  const c = LS.get('wx', null);
  if (c && c.wx) {
    wx = c.wx; $('wxnote').hidden = false;
    $('wxnote').textContent = `Offline: showing the forecast saved ${new Date(c.at).toLocaleString()}.`;
  } else {
    wx = null; $('wxnote').hidden = false;
    $('wxnote').textContent = 'Live weather could not load. Type the outdoor temperature in the override box.';
  }
  $('locmsg').textContent = msg;
}
async function utilHint() {
  if (S.state && S.state !== 'MA' && $('eutil').value !== 'other') {
    $('eutil').value = 'other'; $('gutil').value = 'other';
    rateMsg(`${S.state} is outside the built-in Massachusetts tables: enter your per-unit rates, or fetch state averages from EIA.`);
  }
  try {
    const r = await fetch(`https://developer.nrel.gov/api/utility_rates/v3.json?api_key=DEMO_KEY&lat=${S.lat}&lon=${S.lon}`);
    const j = await r.json(), nm = j.outputs && j.outputs.utility_name;
    if (nm) $('locmsg').textContent += ` Electric utility on record: ${nm}.`;
  } catch (e) {}
}
async function eia() {
  const k = $('eiakey').value.trim(); if (!k || !S.state) { rateMsg('Look up a ZIP first, then enter an EIA key.'); return; }
  LS.set('eia', k);
  const base = 'https://api.eia.gov/v2/', q = '&frequency=monthly&sort[0][column]=period&sort[0][direction]=desc&length=1';
  try {
    const e = await (await fetch(`${base}electricity/retail-sales/data/?api_key=${encodeURIComponent(k)}&data[0]=price&facets[stateid][]=${S.state}&facets[sectorid][]=RES${q}`)).json();
    const g = await (await fetch(`${base}natural-gas/pri/sum/data/?api_key=${encodeURIComponent(k)}&data[0]=value&facets[duoarea][]=S${S.state}&facets[process][]=PRS${q}`)).json();
    const er = e.response.data[0], gr = g.response.data[0];
    $('eutil').value = 'other'; $('gutil').value = 'other';
    $('eprice').value = (er.price / 100).toFixed(4); $('gprice').value = (gr.value / 10.37).toFixed(4);
    rateMsg(`EIA ${S.state} residential averages: electricity ${er.price}¢/kWh (${er.period}); gas $${gr.value}/Mcf (${gr.period}) ÷ 10.37 therms/Mcf.`);
  } catch (err) { rateMsg('EIA lookup failed. Check the key, or enter rates by hand.'); }
  persist(); render();
}

/* ---------- main render ---------- */
const f2 = x => isFinite(x) ? x.toFixed(2) : '—', usd = x => isFinite(x) ? (x < 0 ? '-' : '') + '$' + Math.abs(x).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—';
function hours() {
  if (!wx || !wx.hourly) return [];
  const t = wx.hourly.time, v = wx.hourly.temperature_2m, rh = wx.hourly.relative_humidity_2m || [];
  const now = wx.current ? wx.current.time.slice(0, 13) : ymd(new Date()) + 'T' + String(new Date().getHours()).padStart(2, '0');
  let i0 = t.findIndex(s => s.slice(0, 13) >= now); if (i0 < 0) i0 = t.length;
  return t.slice(i0).map((s, i) => ({ t: s, T: v[i0 + i], RH: rh[i0 + i] })).filter(h => h.T != null);
}
function render() {
  const I = inputs(); persist();
  const today = ymd(new Date()), R = rateAt(today, I);
  const man = num('tman'), live = wx && wx.current;
  const Tn = isFinite(man) ? man : live ? wx.current.temperature_2m : NaN;
  const RHn = live ? wx.current.relative_humidity_2m : NaN;
  const L = netLoad(loadAt(Tn, I), (wx && wx.current ? wx.current.time : ymd(new Date()) + 'T' + String(new Date().getHours()).padStart(2, '0'))), cN = cop(Tn, I, L, RHn), bk = breakeven(R, I);
  const gas = R.G / I.eff * 10, hpN = R.E * 293.07 / cN, useHP = cN >= bk, xo = crossover(R, I, RHn);
  const Q = capMax(Tn, I), short = L != null && Q != null && Q < L;
  $('call').className = 'call' + (isFinite(Tn) && isFinite(bk) && !useHP ? ' gas' : '');
  $('nowlbl').textContent = isFinite(Tn) ? `Right now · ${Math.round(Tn)}°F${isFinite(man) ? ' (your override)' : ''}${isFinite(RHn) && !isFinite(man) ? ' · ' + RHn + '% RH' : ''}` : 'Right now · waiting for a temperature';
  $('verdict').textContent = !isFinite(Tn) || !isFinite(bk) || !isFinite(cN) ? '—' : useHP ? 'Run the heat pump' : FU().run;
  const rows = [['Heat pump COP now', f2(cN)], ['Break-even COP', f2(bk)],
    ['Crossover temp', xo == null ? 'none in range' : xo <= -30 ? 'below −30°F' : Math.round(xo) + '°F'],
    ['Heat pump heat', usd(hpN) + '/MMBtu'], [FU().N + ' heat', usd(gas) + '/MMBtu']];
  if (isFinite(hpN) && isFinite(gas) && isFinite(Tn)) rows.push(['Cheaper by', (Math.abs(gas - hpN) / Math.max(gas, hpN) * 100).toFixed(0) + '%']);
  if (L != null && isFinite(Tn)) rows.push(['Load now', Math.round(L).toLocaleString() + ' Btu/h']);
  if (short) rows.push(['⚠ Heat pump max', Math.round(Q).toLocaleString() + ' Btu/h, needs boiler help']);
  rows.push(['Rates used', `$${isFinite(R.E) ? R.E.toFixed(4) : '—'}/kWh · $${isFinite(R.G) ? R.G.toFixed(3) : '—'}/therm${R.E !== I.E || R.G !== I.G ? ' (calendar)' : ''}`]);
  rows.push(['Boiler efficiency', isFinite(I.eff) ? (I.eff * 100).toFixed(1) + '%' : '—']);
  if (isFinite(Tn)) {
    const base = curve(Tn, I.c), fr = frost(Tn, RHn, I), mdl = allModels().find(m => m.id === $('model').value);
    const parts = [`${mdl ? mdl.n.split(' (')[0] : 'Custom'}: COP ${I.c.map(x => isFinite(x) ? x : '–').join(' / ')} at 5/17/47°F → ${f2(base)} at ${Math.round(Tn)}°F`];
    if (isFinite(cN) && isFinite(base) && Math.abs(cN - base * fr * (1 - I.der)) > 0.005) parts.push(`part-load → ${f2(cN / (fr * (1 - I.der)))}`);
    if (fr < 0.999) parts.push(`defrost −${((1 - fr) * 100).toFixed(1)}%`);
    if (I.der > 0) parts.push(`field derate −${(I.der * 100).toFixed(0)}%`);
    rows.push(['COP source', parts.join(', ')]);
  }
  const warn = [];
  if (!(R.E >= 0.05 && R.E <= 0.8)) warn.push(`electric rate $${R.E}/kWh looks wrong (expected about $0.10–0.50)`);
  if (FU() === D.fuels.gas && !(R.G >= 0.5 && R.G <= 6)) warn.push(`gas rate $${R.G}/therm looks wrong (expected about $1–4)`);
  if (FU() !== D.fuels.gas && !isFinite(R.G)) warn.push(`enter a price for ${FU().s}`);
  if (!(I.eff >= 0.5 && I.eff <= 0.99)) warn.push(`boiler efficiency ${(I.eff * 100).toFixed(1)}% looks wrong (expected 50–99%)`);
  if (isFinite(man)) warn.push(`using your typed outdoor temperature of ${man}°F, not live weather`);
  $('kv').innerHTML = rows.map(r => r[0] === 'COP source' ? `<b class="wrap">COP source: ${esc(r[1])}</b>` : r[0] === 'Rates used' ? `<span>${esc(r[0])}</span><b class="rt">${esc(r[1])}</b>` : `<span>${esc(r[0])}</span><b>${esc(r[1])}</b>`).join('');
  $('callwarn').hidden = !warn.length; $('callwarn').textContent = warn.length ? 'Check: ' + warn.join('; ') + '.' : '';
  table(I); draw(I, xo); setupStatus(); basis();
}
function hourCalc(h, I, sh = 0) {
  const day = h.t.slice(0, 10), R = rateAt(day, I), L = netLoad(loadAt(h.T, I, sh), h.t), c = cop(h.T, I, L, h.RH);
  const gas = R.G / I.eff * 10, hp = R.E * 293.07 / c, Q = capMax(h.T, I);
  return { day, R, L, c, gas, hp, useHP: hp <= gas, short: L != null && Q != null && Q < L };
}
// Hour-by-hour heating cost under three strategies. The heat pump covers the load up to its capacity;
// any shortfall is met by the boiler (in the heat-pump-only and smart cases).
function hourCost(k, h, I) {
  if (k.L == null || !isFinite(k.c)) return null;
  const Q = capMax(h.T, I), hpHeat = Q != null ? Math.min(k.L, Q) : k.L, back = k.L - hpHeat;
  const thermsGas = k.L / 1e5 / I.eff;
  const kwhHP = hpHeat / 3412 / k.c, thermsBack = back / 1e5 / I.eff;
  const allGas = thermsGas * k.R.G, allHP = kwhHP * k.R.E + thermsBack * k.R.G;
  const smartHP = k.useHP;
  return { heat: k.L, allGas, allHP, thermsGas, kwhHP, thermsBack,
    smart: smartHP ? allHP : allGas, smKwh: smartHP ? kwhHP : 0, smTherms: smartHP ? thermsBack : thermsGas };
}
function table(I) {
  const H = hours(), days = {}; let nh = 0, ng = 0, anyShort = false;
  const W = { heat: 0, allGas: 0, allHP: 0, smart: 0, thermsGas: 0, kwhHP: 0, thermsBack: 0, smKwh: 0, smTherms: 0, n: 0 };
  for (const h of H) {
    const k = hourCalc(h, I), d = days[k.day] || (days[k.day] = { lo: 99, hi: -99, hp: 0, g: 0, allGas: 0, allHP: 0, smart: 0, n: 0, R: k.R });
    d.lo = Math.min(d.lo, h.T); d.hi = Math.max(d.hi, h.T); d.n++; k.useHP ? (d.hp++, nh++) : (d.g++, ng++);
    const c = hourCost(k, h, I);
    if (c) { for (const key of Object.keys(W)) if (key in c) W[key] += c[key]; W.n++; d.allGas += c.allGas; d.allHP += c.allHP; d.smart += c.smart; }
    if (k.short && k.useHP) anyShort = true;
  }
  const hasL = I.load > 0 && W.n > 0;
  $('days').tBodies[0].innerHTML = Object.entries(days).map(([d, D2]) => {
    const dt = new Date(d + 'T12:00');
    return `<tr><td>${dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</td><td>${Math.round(D2.lo)}° / ${Math.round(D2.hi)}°</td><td>${D2.hp}</td><td>${D2.g}</td><td>${hasL ? usd(D2.smart) : ''}</td><td>${hasL ? usd(D2.allGas) : ''}</td><td>${(D2.R.E * 100).toFixed(1)}¢ · $${D2.R.G.toFixed(2)}</td></tr>`;
  }).join('') || `<tr><td colspan="7" class="mut">The forecast appears here once live weather loads.</td></tr>`;
  const s = [[nh + ng ? Math.round(nh / (nh + ng) * 100) + '%' : '—', 'of hours the heat pump is cheaper']];
  if (hasL) s.push([usd(W.smart), 'Weekly Heating Cost, with Smart Switching']);
  $('sum').innerHTML = s.map(x => `<div><b>${esc(x[0])}</b><span class="mut">${esc(x[1])}</span></div>`).join('');
  $('shortlg').hidden = !anyShort;
  week(I, W, days, hasL, H.length);
}
function week(I, W, days, hasL, nHours) {
  if (!nHours) { $('wk').innerHTML = ''; $('dbars').innerHTML = ''; $('wknote').textContent = 'The weekly estimate appears once the forecast loads.'; return; }
  if (!hasL) {
    $('wk').innerHTML = ''; $('dbars').innerHTML = '';
    $('wknote').textContent = 'To price the week, the app needs your house\'s heat load: set up your house model on the Set up tab (step 5).';
    return;
  }
  const dd = Math.round(nHours / 24 * 10) / 10, cheaper = W.allHP <= W.allGas ? 'heat pump' : FU().n;
  const diff = Math.abs(W.allGas - W.allHP), save = W.allGas - W.smart, saveHP = W.allHP - W.smart;
  $('wkh').textContent = `Heating cost, next ${dd} days`;
  $('wk').innerHTML = [
    ['g', usd(W.allGas), FU().N + ' only', fUnits(W.thermsGas)],
    ['h', usd(W.allHP), 'Heat pump only', `${Math.round(W.kwhHP)} kWh${W.thermsBack > 0.05 ? ` + ${fUnits(W.thermsBack)} backup` : ''}`],
    ['', usd(W.smart), 'Switching hour by hour', `${Math.round(W.smKwh)} kWh + ${fUnits(W.smTherms)}`],
    ['', usd(diff), `Saved by the ${cheaper}`, `${(diff / Math.max(W.allGas, W.allHP) * 100).toFixed(0)}% vs. the other fuel alone`]
  ].map(x => `<div class="${x[0]}"><small class="mut">${esc(x[2])}</small><b>${esc(x[1])}</b><small class="mut">${esc(x[3])}</small></div>`).join('');
  const mx = Math.max(...Object.values(days).map(d => Math.max(d.allGas, d.allHP)), 0.01);
  $('dbars').innerHTML = Object.entries(days).filter(([, d]) => d.n).map(([k, d]) => {
    const dt = new Date(k + 'T12:00');
    return `<div class="dbar"><div class="t"><b>${dt.toLocaleDateString(undefined, { weekday: 'short' })}</b> ${dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}<br>${Math.round(d.lo)}–${Math.round(d.hi)}°F${d.n < 24 ? ` · ${d.n}h` : ''}</div>
      <div class="bl"><span class="bar" style="width:${(d.allGas / mx * 60).toFixed(1)}%;background:var(--gas)"></span>${usd(d.allGas)} ${FU().s}</div>
      <div class="bl"><span class="bar" style="width:${(d.allHP / mx * 60).toFixed(1)}%;background:var(--hp)"></span>${usd(d.allHP)} heat pump</div></div>`;
  }).join('');
  $('wknote').textContent = `Heat needed: ${(W.heat / 1e6).toFixed(2)} million Btu over ${Math.round(nHours)} forecast hours, from your heat-loss model (${Math.round(I.load).toLocaleString()} Btu/h at ${I.dt}°F, no heat above ${I.tb}°F). ` +
    `Rates follow the rate calendar for each day. Switching hour by hour saves ${usd(save)} vs. ${FU().s} only and ${usd(saveHP)} vs. heat pump only. ` +
    (W.thermsBack > 0.05 ? 'Some hours exceed the heat pump\'s capacity; the boiler covers the rest in the heat-pump-only case. ' : '') +
    'Customer charges are not included.';
  plan(I);
}
// Indoor temperature plan: reprice the week with an hourly setpoint, against holding the model's indoor temp.
function scenario(I, shFn) {
  const o = { smart: 0, allGas: 0, allHP: 0, kwh: 0, therms: 0, heat: 0 };
  for (const h of hours()) {
    const k = hourCalc(h, I, shFn(h)), c = hourCost(k, h, I); if (!c) continue;
    o.smart += c.smart; o.allGas += c.allGas; o.allHP += c.allHP; o.kwh += c.smKwh; o.therms += c.smTherms; o.heat += c.heat;
  }
  return o;
}
function plan(I) {
  const base = isFinite(I.tin) ? I.tin : 68;
  $('planbase').textContent = `${base}°F`;
  const day = isFinite(num('tday')) ? num('tday') : base, night = isFinite(num('tnight')) ? num('tnight') : day;
  const nf = isFinite(num('nfrom')) ? num('nfrom') : 22, nt = isFinite(num('nto')) ? num('nto') : 6;
  const isNight = hr => nf > nt ? (hr >= nf || hr < nt) : (hr >= nf && hr < nt);
  const setAt = h => isNight(+h.t.slice(11, 13)) ? night : day;
  if (!(I.load > 0) || !hours().length) { $('planout').innerHTML = '<p class="hint">Needs the forecast and a heat load (Set up tab, step 5).</p>'; return; }
  const B = scenario(I, () => 0), P = scenario(I, h => setAt(h) - base);
  const m1 = scenario(I, () => -1), p1 = scenario(I, () => 1);
  const nN = hours().filter(h => isNight(+h.t.slice(11, 13))).length, avgSet = hours().reduce((a, h) => a + setAt(h), 0) / hours().length;
  const pct = (a, b) => { if (!b) return '—'; const v = (a - b) / b * 100; return (v < 0 ? '−' : v > 0 ? '+' : '') + Math.abs(v).toFixed(1) + '%'; }, sign = x => (x > 0 ? '+' : x < 0 ? '−' : '') + '$' + Math.abs(x).toFixed(2);
  const row = (n, o, ref) => `<tr><td>${esc(n)}</td><td>${usd(o.smart)}</td><td>${usd(o.allGas)}</td><td>${usd(o.allHP)}</td><td>${Math.round(o.kwh)} kWh · ${fUnits(o.therms)}</td><td>${ref ? sign(o.smart - ref.smart) + ' (' + pct(o.smart, ref.smart) + ')' : '—'}</td></tr>`;
  $('planout').innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Setting</th><th>Smart switching</th><th>${FU().S} only</th><th>Heat pump only</th><th>Energy (smart)</th><th>vs. steady ${base}°F</th></tr></thead><tbody>
    ${row(`Steady ${base}°F`, B)}
    ${row(day === night ? `Your plan: ${day}°F all day` : `Your plan: ${day}°F day, ${night}°F night (${nN} night hours)`, P, B)}
    ${row(`Steady ${base - 1}°F`, m1, B)}${row(`Steady ${base + 1}°F`, p1, B)}
  </tbody></table></div>
  <p class="wknote">Each 1°F lower all week saves about <b>${usd(B.smart - m1.smart)}</b> (${((B.smart - m1.smart) / B.smart * 100).toFixed(1)}%); each 1°F higher costs about <b>${usd(p1.smart - B.smart)}</b>. Your plan averages ${avgSet.toFixed(1)}°F. ` +
  `The house model's heat loss (${Math.round(I.load / (I.tb - I.dt))} Btu/h per °F) sets how much each degree is worth. It treats every hour as steady, so it slightly overstates savings from short night setbacks: the house cools off gradually and the heat pump works harder to recover in the morning, at lower efficiency.</p>`;
}
function draw(I, xo) {
  const s = $('svg'), W = s.clientWidth, Hh = s.clientHeight; if (!W) return;
  const H = hours();
  if (!H.length) { s.innerHTML = `<text x="${W / 2}" y="${Hh / 2}" text-anchor="middle" fill="var(--mut)" font-size="14">7-day forecast will draw here</text>`; return; }
  const pl = W < 520 ? 30 : 40, pr = 10, pt = 12, pb = 26, iw = W - pl - pr, ih = Hh - pt - pb;
  const Ts = H.map(h => h.T); let lo = Math.min(...Ts), hi = Math.max(...Ts);
  if (xo != null && xo > -30) { lo = Math.min(lo, xo); hi = Math.max(hi, xo); }
  lo = Math.floor((lo - 3) / 5) * 5; hi = Math.ceil((hi + 3) / 5) * 5;
  const x = i => pl + i / Math.max(1, H.length - 1) * iw, y = T => pt + (hi - T) / (hi - lo) * ih, bw = iw / Math.max(1, H.length - 1);
  let g = '';
  H.forEach((h, i) => {
    const k = hourCalc(h, I), x0 = (x(i) - bw / 2).toFixed(1), w = (bw + 0.6).toFixed(1);
    g += `<rect x="${x0}" y="${pt}" width="${w}" height="${ih}" fill="var(${k.useHP ? '--hpb' : '--gasb'})"/>`;
    if (k.short && k.useHP) g += `<rect x="${x0}" y="${pt + ih - 5}" width="${w}" height="5" fill="var(--warn)"/>`;
  });
  for (let T = lo; T <= hi; T += (hi - lo > 40 ? 10 : 5)) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(T)}" y2="${y(T)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(T) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${T}°</text>`;
  H.forEach((h, i) => { if (h.t.slice(11, 13) === '00') { g += `<line x1="${x(i)}" x2="${x(i)}" y1="${pt}" y2="${pt + ih}" stroke="var(--line)"/>`; if (i < H.length - 12) g += `<text x="${x(i) + 4}" y="${Hh - 8}" font-size="12" fill="var(--mut)">${new Date(h.t).toLocaleDateString(undefined, { weekday: 'short' })}</text>`; } });
  if (xo != null && xo > lo && xo < hi) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(xo)}" y2="${y(xo)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="5 4"/><text x="${W - pr - 4}" y="${y(xo) - 6}" text-anchor="end" font-size="12" fill="var(--mut)">crossover ${Math.round(xo)}°F</text>`;
  g += `<polyline fill="none" stroke="var(--ink)" stroke-width="2" stroke-linejoin="round" points="${H.map((h, i) => x(i).toFixed(1) + ',' + y(h.T).toFixed(1)).join(' ')}"/>`;
  g += `<circle cx="${x(0)}" cy="${y(H[0].T)}" r="4.5" fill="var(--ink)"/><rect id="hit" x="${pl}" y="${pt}" width="${iw}" height="${ih}" fill="transparent"/>`;
  s.innerHTML = g;
  const tip = $('tip');
  $('hit').onpointermove = e => {
    const r = s.getBoundingClientRect(), i = Math.max(0, Math.min(H.length - 1, Math.round((e.clientX - r.left - pl) / bw))), h = H[i], k = hourCalc(h, I);
    tip.style.display = 'block';
    tip.textContent = `${new Date(h.t).toLocaleString(undefined, { weekday: 'short', hour: 'numeric' })} · ${Math.round(h.T)}°F · COP ${k.c.toFixed(2)} → ${k.useHP ? 'heat pump' : FU().s}`;
    tip.style.left = Math.min(e.clientX - r.left + 10, W - tip.offsetWidth - 4) + 'px'; tip.style.top = (e.clientY - r.top - 34) + 'px';
  };
  $('hit').onpointerleave = () => tip.style.display = 'none';
}

/* ---------- Emporia heat-loss fit ---------- */
function parseCSV(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  return lines.map(l => l.split(','));
}
function readEmporia(text) {
  const rows = parseCSV(text); const head = rows[0];
  if (!/time bucket/i.test(head[0])) throw new Error('This does not look like an Emporia export (first column should be "Time Bucket").');
  const names = head.map(h => h.replace(/\s*\((kWhs|kWatts|kWh)\)\s*$/i, '').trim());
  const unit = /kWatts/i.test(head[1] || '') ? 'kW' : 'kWh';
  const data = rows.slice(1).map(r => {
    const m = r[0].match(/(\d{2})\/(\d{2})\/(\d{4}) (\d{2})/); if (!m) return null;
    return { k: `${m[3]}-${m[1]}-${m[2]}T${m[4]}`, v: r.slice(1).map(x => { const n = parseFloat(x); return isFinite(n) ? n : NaN; }) };
  }).filter(Boolean);
  const cols = names.slice(1).map((n, i) => ({ i, n, has: data.some(d => isFinite(d.v[i])) })).filter(c => c.has);
  const daily = data.every(d => d.k.endsWith('T00')) && data.length > 1;
  if (unit !== 'kWh') throw new Error('Please upload the 1H or 1DAY export (energy in kWh), not the 1SEC/1MIN power file.');
  return { cols, data, daily, short: n => n.replace(/^[^-]+-/, '') };
}
function showCols() {
  const c = emp.cols, sh = emp.short;
  $('hpcols').innerHTML = c.filter(x => !/mains/i.test(x.n)).map(x => `<label><input type="checkbox" data-hp="${x.i}" ${/heat pump/i.test(x.n) ? 'checked' : ''}>${esc(sh(x.n))}</label>`).join('');
  $('excols').innerHTML = c.filter(x => !/mains/i.test(x.n)).map(x => `<label><input type="checkbox" data-ex="${x.i}" ${/electric vehicle|ev charger|hot tub|spa|pool/i.test(x.n) ? 'checked' : ''}>${esc(sh(x.n))}</label>`).join('');
  $('colsbox').hidden = false;
  const span = `${emp.data[0].k.slice(0, 10)} to ${emp.data[emp.data.length - 1].k.slice(0, 10)}`;
  $('fitmsg').textContent = `${emp.daily ? 'Daily' : 'Hourly'} data, ${span}. ${c.some(x => /mains/i.test(x.n)) ? 'Mains found: indoor loads will count as heat.' : 'No mains columns: indoor heat gains will be left out.'}`;
  $('fitgo').disabled = false;
}
$('emp').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { emp = readEmporia(await f.text()); showCols(); } catch (err) { emp = null; $('fitmsg').textContent = err.message; $('fitgo').disabled = true; }
};
let wxHist = null;
$('wxfile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const rows = parseCSV(await f.text()); const h = rows.findIndex(r => r[0] === 'time');
  if (h < 0) { $('fitmsg').textContent = 'Could not find the "time" header in that weather file.'; return; }
  const ti = rows[h].findIndex(c => /temperature/i.test(c));
  wxHist = {}; rows.slice(h + 1).forEach(r => { const v = parseFloat(r[ti]); if (isFinite(v)) wxHist[r[0].slice(0, 13)] = v; });
  $('fitmsg').textContent = `Weather file loaded: ${Object.keys(wxHist).length} hours.`;
};
async function historyTemps(start, end) {
  if (S.lat == null) throw new Error('Look up your ZIP code first so the app knows where to get weather.');
  const q = `latitude=${S.lat}&longitude=${S.lon}&start_date=${start}&end_date=${end}&hourly=temperature_2m&temperature_unit=fahrenheit&timezone=auto`;
  for (const host of ['https://historical-forecast-api.open-meteo.com/v1/forecast', 'https://archive-api.open-meteo.com/v1/archive']) {
    try {
      const r = await fetch(`${host}?${q}`); if (!r.ok) continue; const j = await r.json(); const out = {};
      j.hourly.time.forEach((t, i) => { const v = j.hourly.temperature_2m[i]; if (v != null) out[t.slice(0, 13)] = v; });
      if (Object.keys(out).length) return out;
    } catch (e) {}
  }
  throw new Error('Weather history could not download. Attach an Open-Meteo weather CSV instead.');
}
const addDay = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
async function runFit() {
  const I = inputs(); if (!emp) return;
  const tin = I.tin, gp = (num('gainpct') || 0) / 100;
  if (!isFinite(tin)) { $('fitmsg').textContent = 'Enter the indoor temperature.'; return; }
  const hpI = [...document.querySelectorAll('[data-hp]:checked')].map(x => +x.dataset.hp);
  const exI = [...document.querySelectorAll('[data-ex]:checked')].map(x => +x.dataset.ex);
  const mainsI = emp.cols.filter(c => /mains/i.test(c.n)).map(c => c.i);
  if (!hpI.length) { $('fitmsg').textContent = 'Tick at least one heat pump circuit.'; return; }
  $('fitmsg').textContent = 'Getting weather history…'; $('fitgo').disabled = true;
  try {
    const start = addDay(emp.data[0].k.slice(0, 10), -1), end = emp.data[emp.data.length - 1].k.slice(0, 10);
    const temps = wxHist || await historyTemps(start, end);
    const dayT = {};
    for (const [k, v] of Object.entries(temps)) { const d = k.slice(0, 10); (dayT[d] = dayT[d] || []).push(v); }
    const meanT = d => dayT[d] && dayT[d].length >= 20 ? dayT[d].reduce((a, b) => a + b, 0) / dayT[d].length : NaN;
    const dayLo = d => dayT[d] && dayT[d].length >= 20 ? Math.min(...dayT[d]) : NaN;
    const cut = isFinite(num('fitcut')) ? num('fitcut') : 50;
    const days = {};
    const sum = (v, idx) => idx.reduce((a, i) => a + (isFinite(v[i]) ? v[i] : 0), 0);
    for (const r of emp.data) {
      const d = r.k.slice(0, 10), T = emp.daily ? meanT(d) : temps[r.k];
      if (!isFinite(T)) continue;
      const hp = sum(r.v, hpI), heat = hp * cop(T, I, null, NaN) * 3412;
      const ind = mainsI.length ? Math.max(0, sum(r.v, mainsI) - hp - sum(r.v, exI)) : 0;
      const o = days[d] || (days[d] = { n: 0, hp: 0, heat: 0, gain: 0, occ: 0 });
      o.n++; o.hp += hp; o.heat += heat; o.gain += ind * gp * 3412;
      o.occ += emp.daily ? Array.from({ length: 24 }, (_, k) => occAt(`${d}T${String(k).padStart(2, '0')}`)).reduce((a, b) => a + b, 0) : occAt(r.k);
    }
    const todayS = ymd(new Date());
    let pts = Object.entries(days).filter(([d, o]) => d < todayS && (emp.daily ? o.n === 1 : o.n === 24)).map(([d, o]) => {
      const T = meanT(d), Tp = meanT(addDay(d, -1));
      return { d, Te: isFinite(Tp) ? 0.7 * T + 0.3 * Tp : T, lo: dayLo(d), ...o };
    }).filter(p => isFinite(p.Te));
    const cold = pts.filter(p => p.Te < tin - 8);
    const ratio = cold.map(p => p.hp / (tin - p.Te)).sort((a, b) => a - b), med = ratio[Math.floor(ratio.length / 2)] || 0;
    let nWarm = 0, nOff = 0;
    pts.forEach(p => {
      p.use = false;
      if (isFinite(p.lo) && p.lo > cut || p.Te >= tin - 8) { nWarm++; p.why = 'warm'; }
      else if (p.hp / (tin - p.Te) < 0.25 * med) { nOff++; p.why = 'off'; }
      else p.use = true;
    });
    const U = pts.filter(p => p.use);
    if (U.length < 5) throw new Error(`Only ${U.length} usable heating days. Use a longer or colder stretch of data.`);
    const X = U.map(p => (tin - p.Te) * 24), Y = U.map(p => p.heat + p.gain + p.occ);
    const UA = X.reduce((a, x, i) => a + x * Y[i], 0) / X.reduce((a, x) => a + x * x, 0);
    const ym = Y.reduce((a, b) => a + b, 0) / Y.length;
    const r2 = 1 - Y.reduce((a, y, i) => a + (y - UA * X[i]) ** 2, 0) / Y.reduce((a, y) => a + (y - ym) ** 2, 0);
    const gain = U.reduce((a, p) => a + p.gain, 0) / U.length / 24, occG = U.reduce((a, p) => a + p.occ, 0) / U.length / 24;
    const dt = isFinite(I.dt) ? I.dt : 9, bal = tin - gain / UA, dl = UA * (tin - dt) - gain;
    const minT = Math.min(...U.map(p => p.Te));
    fitR = { UA, bal, dl, dt, r2, gain, occG, n: U.length, skipped: pts.length - U.length, minT, pts, tin };
    $('fitres').innerHTML = [[Math.round(UA) + ' Btu/h·°F', 'heat loss'], [Math.round(dl).toLocaleString() + ' Btu/h', `heat pump load at ${dt}°F`],
      [Math.round(bal) + '°F', 'balance point'], [r2.toFixed(2), `R², ${U.length} days`]]
      .map(x => `<div><b>${esc(x[0])}</b><span class="mut">${esc(x[1])}</span></div>`).join('');
    $('fitmsg').textContent = `Used ${U.length} days. Skipped ${nWarm} with a low above ${cut}°F and ${nOff} with the heat pump barely running. Indoor electric gains averaged ${Math.round(gain).toLocaleString()} Btu/h${occG ? `, people ${Math.round(occG).toLocaleString()} Btu/h (counted hour by hour, not in the balance point)` : ''}. Coldest day in the data: ${Math.round(minT)}°F, so loads well below that are an extrapolation. Delivered heat uses the full-capacity COP curve with your field derate.`;
    $('fitapply').hidden = false; drawFit(); estimate();
  } catch (err) { $('fitmsg').textContent = err.message; }
  $('fitgo').disabled = false;
}
function drawFit() {
  const s = $('fitsvg'), W = s.clientWidth, Hh = s.clientHeight; if (!W || !fitR) return;
  const P = fitR.pts, pl = 46, pr = 10, pt = 10, pb = 30, iw = W - pl - pr, ih = Hh - pt - pb;
  const lo = Math.min(0, Math.floor(Math.min(...P.map(p => p.Te)) / 10) * 10), hi = Math.ceil(fitR.tin / 10) * 10;
  const line = T => Math.max(0, (fitR.UA * (fitR.tin - T) - fitR.gain - (fitR.occG || 0)) * 24 / 1000);
  const ymax = Math.ceil(Math.max(line(lo), ...P.map(p => p.heat / 1000)) / 100) * 100 || 100;
  const x = T => pl + (T - lo) / (hi - lo) * iw, y = v => pt + ih - v / ymax * ih;
  let g = '';
  for (let v = 0; v <= ymax; v += ymax > 400 ? 100 : 50) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${v}</text>`;
  for (let T = lo; T <= hi; T += 10) g += `<text x="${x(T)}" y="${Hh - 10}" text-anchor="middle" font-size="12" fill="var(--mut)">${T}°</text>`;
  g += `<polyline fill="none" stroke="var(--ink)" stroke-width="1.6" points="${[lo, fitR.bal, hi].map(T => x(T).toFixed(1) + ',' + y(line(T)).toFixed(1)).join(' ')}"/>`;
  P.forEach(p => {
    const cx = x(p.Te).toFixed(1), cy = y(p.heat / 1000).toFixed(1);
    g += p.use ? `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--hp)"/>`
      : p.why === 'off' ? `<circle cx="${cx}" cy="${cy}" r="4" fill="none" stroke="var(--gas)" stroke-width="1.6"/>`
      : `<circle cx="${cx}" cy="${cy}" r="4" fill="var(--mut)" opacity=".45"/>`;
  });
  g += `<text x="${pl + 4}" y="${pt + 12}" font-size="12" fill="var(--mut)">kBtu/day from heat pump</text>`;
  s.innerHTML = g;
  const cut = isFinite(num('fitcut')) ? num('fitcut') : 50;
  $('fitkey').innerHTML = `<span><svg width="12" height="12"><circle cx="6" cy="6" r="4.5" fill="var(--hp)"/></svg>Used in the fit</span>` +
    `<span><svg width="12" height="12"><circle cx="6" cy="6" r="4.5" fill="var(--mut)" opacity=".45"/></svg>Skipped: low above ${cut}°F, or too warm to need heat</span>` +
    `<span><svg width="12" height="12"><circle cx="6" cy="6" r="4.2" fill="none" stroke="var(--gas)" stroke-width="1.6"/></svg>Skipped: heat pump barely ran (off or away)</span>` +
    `<span><svg width="18" height="12"><line x1="0" y1="6" x2="18" y2="6" stroke="var(--ink)" stroke-width="1.6"/></svg>Fitted heat loss (heat pump's share after indoor gains)</span><span>Across: outdoor °F, 70% that day + 30% the day before</span>`;
}
$('fitgo').onclick = runFit;
$('fitcut').addEventListener('change', () => { if (fitR) runFit(); });
$('fitapply').onclick = () => {
  if (!fitR) return;
  $('dload').value = Math.round(fitR.dl / 100) * 100; $('dtemp').value = fitR.dt; $('tbal').value = Math.round(fitR.bal);
  render(); $('dload').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/* ---------- profile import/export ---------- */
$('exp').onclick = () => {
  const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'heat-switch-profile.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  $('profmsg').textContent = 'Profile file saved.';
};
$('imp').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const p = JSON.parse(await f.text()); if (!p || !p.inputs) throw 0; load(p); persist(); $('profmsg').textContent = 'Profile imported.'; render(); if ($('zip').value) await lookup(); }
  catch (err) { $('profmsg').textContent = 'That file is not a Heat switch profile.'; }
};
$('reset').onclick = () => { load(null); persist(); $('profmsg').textContent = 'Reset to defaults.'; render(); };

function occSummary() {
  const A = num('occA') || 0, C = num('occC') || 0;
  if (!A && !C) { $('occmsg').textContent = 'People give off body heat, which lowers what the heating has to supply. Leave at 0 to ignore. After entering people, re-run the Emporia fit or the house estimate so they aren\'t counted twice.'; return; }
  const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  let tot = 0; for (let d = 0; d < 7; d++) { const dd = new Date(mon); dd.setDate(mon.getDate() + d); for (let h = 0; h < 24; h++) tot += occAt(`${ymd(dd)}T${String(h).padStart(2, '0')}`); }
  const night = occAt(`${ymd(mon)}T02`), wkday = occAt(`${ymd(mon)}T11`), I = inputs(), UA = I.load > 0 ? I.load / (I.tb - I.dt) : NaN;
  $('occmsg').textContent = `Body heat averages ${Math.round(tot / 168).toLocaleString()} Btu/h over a week: ${Math.round(night).toLocaleString()} at night, ${Math.round(wkday).toLocaleString()} at 11 AM on a weekday.` +
    (isFinite(UA) ? ` On average that's like raising the outdoor temperature ${(tot / 168 / UA).toFixed(1)}°F for your house.` : '') + ' Re-run the Emporia fit or house estimate after changing these so people aren\'t counted twice.';
}
for (const id of ['occA', 'occC', 'occW']) $(id).addEventListener('input', occSummary);

/* ---------- heat loss estimated from house details (simplified Manual J) ---------- */
let estR = null;
function estimate() {
  const A = num('hsqft'), st = D.styles[$('hstyle').value], era = D.eras[$('hera').value], fd = D.foundations[$('hfound').value];
  if (!(A > 200) || !st || !era) { $('estres').innerHTML = ''; $('esttab').innerHTML = ''; $('estnote').textContent = 'Enter the heated floor area to see an estimate.'; $('estapply').hidden = true; estR = null; return; }
  const up = D.upgrades, I = inputs(), tin = isFinite(I.tin) ? I.tin : 68, dt = isFinite(I.dt) ? I.dt : 9;
  const F = A / st.s, W = Math.sqrt(F / 1.6), L = 1.6 * W, P = 2 * (L + W) * st.per;
  const winA = A * (isFinite(num('hwin')) ? num('hwin') : 15) / 100, doorA = 40, wallA = Math.max(0, P * st.h - winA - doorA), ceilA = F * st.roof;
  const wt = D.walls[$('hwall').value] || D.walls.era, wBase = wt.u != null ? wt.u : era.wall;
  const Uw = $('huwall').checked ? Math.min(wBase, up.wall) : wBase, Uc = $('huattic').checked ? Math.min(era.ceil, up.ceil) : era.ceil, wnt = D.windows[$('hwint').value] || D.windows.era, Uwin = wnt.u != null ? wnt.u : era.win;
  const ach50 = era.ach50 * ($('huair').checked ? up.air : 1), vol = A * 8.5 + (fd.vol ? F * fd.vol : 0), achN = ach50 / st.N;
  const parts = [
    ['Walls', wallA, Uw, false, ($('huwall').checked && Uw < wBase ? 'Insulated (dense-pack), was ' : '') + (wt.u != null ? wt.n : `Typical ${era.n}`)], ['Windows', winA, Uwin], ['Doors', doorA, 0.4], [st.roof > 1.1 ? 'Roof, sloped ceilings, knee walls' : 'Ceiling / roof', ceilA, Uc],
    [fd.n, fd.perFt2 ? F : P, fd.perFt2 || fd.perFt, !!fd.perFt],
    ['Air leakage', vol, 0.018 * achN, false, `${ach50.toFixed(1)} ACH50 → ${achN.toFixed(2)} air changes/h × ${Math.round(vol).toLocaleString()} ft³`]
  ].map(p => ({ n: p[0], a: p[1], u: p[2], ua: p[1] * p[2], perFt: p[3], note: p[4] }));
  const UA = parts.reduce((s, p) => s + p.ua, 0), gain = isFinite(num('hgain')) ? num('hgain') : 1500;
  const bal = tin - gain / UA, dl = UA * (tin - dt) - gain, per = UA * (tin - dt) / A;
  estR = { UA, bal, dl, dt };
  $('estres').innerHTML = [[Math.round(UA) + ' Btu/h·°F', 'heat loss'], [Math.round(dl).toLocaleString() + ' Btu/h', `heating load at ${dt}°F`], [Math.round(bal) + '°F', 'balance point'], [per.toFixed(1) + ' Btu/h·ft²', `at ${dt}°F (before gains)`]]
    .map(x => `<div><b>${esc(x[0])}</b><span class="mut">${esc(x[1])}</span></div>`).join('');
  $('esttab').innerHTML = `<thead><tr><th>Part</th><th>Area</th><th>U-value</th><th>Btu/h·°F</th><th>Share</th></tr></thead><tbody>` +
    parts.map(p => `<tr><td>${esc(p.n)}${p.note ? `<br><span class="mut" style="font-size:12px;white-space:normal">${esc(p.note)}</span>` : ''}</td><td>${p.n === 'Air leakage' ? '—' : Math.round(p.a).toLocaleString() + (p.perFt ? ' ft perimeter' : ' ft²')}</td><td>${p.n === 'Air leakage' ? '—' : p.u.toFixed(3)}</td><td>${Math.round(p.ua)}</td><td>${(p.ua / UA * 100).toFixed(0)}%</td></tr>`).join('') +
    `<tr><td><b>Total</b></td><td></td><td></td><td><b>${Math.round(UA)}</b></td><td>100%</td></tr></tbody>`;
  const fitTxt = fitR ? ` Your Emporia data measured ${Math.round(fitR.UA)} Btu/h·°F, so this estimate is ${Math.abs((UA / fitR.UA - 1) * 100).toFixed(0)}% ${UA > fitR.UA ? 'higher' : 'lower'}; trust the measurement.` : '';
  $('estnote').textContent = `Heating load and balance point leave out body heat; people at home are subtracted hour by hour. Footprint about ${Math.round(L)} × ${Math.round(W)} ft, ${Math.round(P)} ft of perimeter. U-values include framing; lower is better. Typical audited homes run about 12–19 Btu/h per ft² at 0°F; new code-built homes 10–12 at +8°F. Estimates like this usually come out 10–30% above measured heat loss, mostly from air leakage, which varies widely house to house; a blower-door test (free with a Mass Save assessment) pins it down.${fitTxt}`;
  $('estapply').hidden = false;
}
for (const id of ['hstyle', 'hsqft', 'hwall', 'hwint', 'hera', 'hfound', 'huwall', 'huattic', 'huair', 'hwin', 'hgain', 'tin', 'dtemp']) $(id).addEventListener(['hstyle', 'hwall', 'hwint', 'hera', 'hfound'].includes(id) || $(id).type === 'checkbox' ? 'change' : 'input', () => { persist(); estimate(); });
$('estapply').onclick = () => {
  if (!estR) return;
  $('dload').value = Math.round(estR.dl / 100) * 100; $('dtemp').value = estR.dt; $('tbal').value = Math.round(estR.bal);
  render(); $('dload').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/* ---------- one-page PDF report ---------- */
const JSPDF = 'https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js';
let jspdfP = null;
const pdfTxt = t => String(t).replace(/−/g, '-').replace(/[≈~]/g, 'about ').replace(/[⚠✓✕]/g, '').replace(/→/g, '->').replace(/×/g, 'x').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
const fmtHr = t => new Date(t).toLocaleString(undefined, { weekday: 'short', hour: 'numeric' });
function windows(H, I, test) { // contiguous runs of hours where test() is true
  const out = []; let cur = null;
  H.forEach((h, i) => {
    const k = hourCalc(h, I);
    if (test(k, h)) { if (!cur) cur = { a: h, b: h, lo: h.T }; else { cur.b = h; cur.lo = Math.min(cur.lo, h.T); } }
    else if (cur) { out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}
async function makeReport() {
  const btn = $('pdfgo'); btn.disabled = true; btn.textContent = 'Building PDF…';
  try {
    if (!jspdfP) jspdfP = new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = JSPDF; sc.onload = ok; sc.onerror = () => { jspdfP = null; no(new Error('Could not load the PDF library. Check your connection.')); }; document.head.appendChild(sc); });
    await jspdfP;
    const I = inputs(), H = hours();
    if (!H.length) throw new Error('Load the forecast first (look up your ZIP code).');
    const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' }), PW = 612, M = 36, CW = PW - 2 * M;
    const C = { ink: [20, 32, 43], mut: [91, 104, 115], line: [223, 229, 234], hp: [10, 124, 118], hpb: [214, 241, 238], gas: [217, 72, 15], gasb: [253, 227, 212], warn: [154, 103, 0] };
    const col = c => doc.setTextColor(...C[c]), fill = c => doc.setFillColor(...C[c]), stroke = c => doc.setDrawColor(...C[c]);
    const T = (str, x, y, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.s || 9); col(o.c || 'ink'); doc.text(pdfTxt(str), x, y, { align: o.a || 'left', maxWidth: o.w }); };
    const today = ymd(new Date()), R0 = rateAt(today, I);
    const first = new Date(H[0].t), last = new Date(H[H.length - 1].t);
    const span = `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    let y = M + 14;
    T(`Heating plan: ${FU().n} or heat pump`, M, y, { s: 18, b: true });
    y += 14;
    T(`${S.place || ''} ${$('zip').value}  |  forecast ${span}  |  made ${new Date().toLocaleString()}`, M, y, { s: 8.5, c: 'mut' });
    y += 10;
    // right now
    const man = num('tman'), Tn = isFinite(man) ? man : wx && wx.current ? wx.current.temperature_2m : NaN, RHn = wx && wx.current ? wx.current.relative_humidity_2m : NaN;
    const Ln = netLoad(loadAt(Tn, I), (wx && wx.current ? wx.current.time : ymd(new Date()) + 'T' + String(new Date().getHours()).padStart(2, '0'))), cN = cop(Tn, I, Ln, RHn), bk = breakeven(R0, I), xo = crossover(R0, I, RHn), nowHP = cN >= bk;
    fill(nowHP ? 'hpb' : 'gasb'); doc.roundedRect(M, y, CW, 46, 6, 6, 'F');
    T('Right now', M + 12, y + 16, { s: 8, c: 'mut' });
    T(nowHP ? 'Run the heat pump' : FU().run, M + 12, y + 35, { s: 17, b: true, c: nowHP ? 'hp' : 'gas' });
    const nowFacts = [[`${Math.round(Tn)}°F outside`, `COP ${f2(cN)}`], [`Break-even COP ${f2(bk)}`, `Crossover ${xo == null ? 'none' : Math.round(xo) + '°F'}`], [`HP heat $${(R0.E * 293.07 / cN).toFixed(2)}/MMBtu`, `${FU().S} heat $${(R0.G / I.eff * 10).toFixed(2)}/MMBtu`]];
    nowFacts.forEach((p, i) => { const x = M + 205 + i * 112; T(p[0], x, y + 20, { s: 8.5 }); T(p[1], x, y + 33, { s: 8.5 }); });
    y += 58;
    // week costs
    const days = {}, W = { allGas: 0, allHP: 0, smart: 0, thermsGas: 0, kwhHP: 0, thermsBack: 0, smKwh: 0, smTherms: 0, heat: 0 };
    for (const h of H) {
      const k = hourCalc(h, I), c = hourCost(k, h, I), d = days[k.day] || (days[k.day] = { lo: 99, hi: -99, hp: 0, g: 0, allGas: 0, allHP: 0, smart: 0, n: 0, R: k.R, short: 0 });
      d.lo = Math.min(d.lo, h.T); d.hi = Math.max(d.hi, h.T); d.n++; k.useHP ? d.hp++ : d.g++; if (k.short && k.useHP) d.short++;
      if (c) { for (const key of Object.keys(W)) if (key in c) W[key] += c[key]; d.allGas += c.allGas; d.allHP += c.allHP; d.smart += c.smart; }
    }
    const hasL = I.load > 0;
    T(`Heating cost forecast, next ${(H.length / 24).toFixed(1)} days`, M, y + 4, { s: 11, b: true }); y += 12;
    if (hasL) {
      const bw = (CW - 24) / 4, boxes = [['gasb', 'gas', FU().N + ' only', usd(W.allGas), fUnits(W.thermsGas)], ['hpb', 'hp', 'Heat pump only', usd(W.allHP), `${Math.round(W.kwhHP)} kWh${W.thermsBack > 0.05 ? ` + ${fUnits(W.thermsBack)} backup` : ''}`],
        ['line', 'ink', 'Switching hour by hour', usd(W.smart), `${Math.round(W.smKwh)} kWh + ${fUnits(W.smTherms)}`], ['line', 'ink', `Saved vs. ${W.allHP <= W.allGas ? FU().s + ' only' : 'heat pump only'}`, usd(Math.max(W.allGas, W.allHP) - W.smart), `${((Math.max(W.allGas, W.allHP) - W.smart) / Math.max(W.allGas, W.allHP) * 100).toFixed(0)}% lower`]];
      boxes.forEach((b, i) => { const x = M + i * (bw + 8); if (b[0] === 'line') { stroke('line'); doc.setLineWidth(1); doc.roundedRect(x, y, bw, 50, 5, 5, 'S'); } else { fill(b[0]); doc.roundedRect(x, y, bw, 50, 5, 5, 'F'); }
        T(b[2], x + 9, y + 13, { s: 7.5, c: 'mut' }); T(b[3], x + 9, y + 32, { s: 16, b: true, c: b[1] }); T(b[4], x + 9, y + 44, { s: 7.5, c: 'mut' }); });
      y += 60;
    } else { T('Add a design load (or fit it from Emporia data) to price the week in dollars.', M, y + 10, { c: 'warn' }); y += 22; }
    // forecast chart
    const ch = 118, pl = 26, x0 = M + pl, cw = CW - pl, Ts = H.map(h => h.T);
    let lo = Math.min(...Ts, xo != null && xo > -30 ? xo : 99), hi = Math.max(...Ts, xo != null && xo > -30 ? xo : -99);
    lo = Math.floor((lo - 3) / 5) * 5; hi = Math.ceil((hi + 3) / 5) * 5;
    const X = i => x0 + i / (H.length - 1) * cw, Y = t => y + (hi - t) / (hi - lo) * ch, bw = cw / (H.length - 1);
    H.forEach((h, i) => { const k = hourCalc(h, I); fill(k.useHP ? 'hpb' : 'gasb'); doc.rect(X(i) - bw / 2, y, bw + 0.4, ch, 'F'); if (k.short && k.useHP) { fill('warn'); doc.rect(X(i) - bw / 2, y + ch - 3, bw + 0.4, 3, 'F'); } });
    stroke('line'); doc.setLineWidth(0.5);
    for (let t = lo; t <= hi; t += (hi - lo > 40 ? 10 : 5)) { doc.line(x0, Y(t), x0 + cw, Y(t)); T(`${t}°`, x0 - 4, Y(t) + 3, { s: 7, c: 'mut', a: 'right' }); }
    H.forEach((h, i) => { if (h.t.slice(11, 13) === '00') { stroke('line'); doc.line(X(i), y, X(i), y + ch); if (i < H.length - 12) T(new Date(h.t).toLocaleDateString(undefined, { weekday: 'short' }), X(i) + 3, y + ch + 10, { s: 7.5, c: 'mut' }); } });
    if (xo != null && xo > lo && xo < hi) { stroke('mut'); doc.setLineWidth(0.8); doc.setLineDashPattern([3, 2], 0); doc.line(x0, Y(xo), x0 + cw, Y(xo)); doc.setLineDashPattern([], 0); T(`crossover ${Math.round(xo)}°F`, x0 + cw - 3, Y(xo) - 3, { s: 7, c: 'mut', a: 'right' }); }
    stroke('ink'); doc.setLineWidth(1.3); for (let i = 1; i < H.length; i++) doc.line(X(i - 1), Y(H[i - 1].T), X(i), Y(H[i].T));
    y += ch + 16;
    fill('hpb'); doc.rect(M, y - 6, 8, 8, 'F'); T('Heat pump cheaper', M + 11, y + 1, { s: 7.5, c: 'mut' });
    fill('gasb'); doc.rect(M + 92, y - 6, 8, 8, 'F'); T(FU().S + ' cheaper', M + 103, y + 1, { s: 7.5, c: 'mut' });
    stroke('ink'); doc.setLineWidth(1.3); doc.line(M + 162, y - 2, M + 174, y - 2); T('Outdoor temperature (hourly forecast)', M + 178, y + 1, { s: 7.5, c: 'mut' });
    y += 14;
    // daily table with decisions
    const gasWin = windows(H, I, k => !k.useHP), shortWin = windows(H, I, k => k.useHP && k.short);
    const cols = [['Day', 0, 'left'], ['Low / high', 92, 'left'], ['HP hrs', 168, 'right'], [FU().S.slice(0, 9) + ' hrs', 206, 'right'], ['Switching', 262, 'right'], [FU().S.slice(0, 9) + ' only', 316, 'right'], ['HP only', 368, 'right'], ['Decision', 382, 'left']];
    fill('line'); doc.rect(M, y, CW, 14, 'F'); cols.forEach(c => T(c[0], M + 4 + c[1], y + 10, { s: 7.5, b: true, c: 'mut', a: c[2] }));
    y += 14;
    Object.entries(days).forEach(([d, D2], i) => {
      const dt = new Date(d + 'T12:00'), dayWins = gasWin.filter(w => w.a.t.slice(0, 10) <= d && w.b.t.slice(0, 10) >= d);
      const hr = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' }).replace(':00', '').replace(/\s/g, ' ');
      const dec = D2.g === 0 ? 'Heat pump all day' : D2.hp === 0 ? FU().N + ' all day' : FU().S + ' ' + dayWins.map(w => `${w.a.t.slice(0, 10) < d ? '12 AM' : hr(w.a.t)}-${w.b.t.slice(0, 10) > d ? '12 AM' : hr(new Date(w.b.t).getTime() + 3600e3)}`).join(', ') + '; heat pump otherwise';
      doc.setFontSize(7.5); const dl = doc.splitTextToSize(pdfTxt(dec + (D2.short ? ` (heat pump short ${D2.short}h)` : '')), CW - 390), rh = Math.max(15, dl.length * 9 + 6);
      const rowY = y + 11;
      T(`${dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}${D2.n < 24 ? ` (${D2.n}h)` : ''}`, M + 4, rowY, { s: 8 });
      T(`${Math.round(D2.lo)}° / ${Math.round(D2.hi)}°`, M + 96, rowY, { s: 8 });
      T(String(D2.hp), M + 172, rowY, { s: 8, a: 'right' }); T(String(D2.g), M + 210, rowY, { s: 8, a: 'right' });
      T(hasL ? usd(D2.smart) : '-', M + 266, rowY, { s: 8, a: 'right', b: true }); T(hasL ? usd(D2.allGas) : '-', M + 320, rowY, { s: 8, a: 'right' }); T(hasL ? usd(D2.allHP) : '-', M + 372, rowY, { s: 8, a: 'right' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); col(D2.g ? 'gas' : 'hp'); doc.text(dl, M + 386, rowY, { lineHeightFactor: 1.2 });
      stroke('line'); doc.setLineWidth(0.5); doc.line(M, y + rh, M + CW, y + rh);
      y += rh;
    });
    y += 14;
    // decisions to make
    T('Decisions to make', M, y, { s: 11, b: true }); y += 6;
    const dec = [];
    if (!gasWin.length) dec.push(`Leave the heat pump on all week. It is cheaper than ${FU().s} every forecast hour; the coldest hour is ${Math.round(Math.min(...Ts))}°F against a ${xo == null ? 'n/a' : Math.round(xo) + '°F'} crossover.`);
    else dec.push(`Switch to the ${FU().n} during: ${gasWin.slice(0, 6).map(w => `${fmtHr(w.a.t)} - ${fmtHr(new Date(new Date(w.b.t).getTime() + 3600e3))} (low ${Math.round(w.lo)}°F)`).join('; ')}${gasWin.length > 6 ? '; and more' : ''}. Back to the heat pump above ${Math.round(xo)}°F.`);
    if (xo != null) dec.push(`Set any outdoor-temperature lockout or dual-fuel switchover to about ${Math.round(xo)}°F at current rates (break-even COP ${f2(bk)}).`);
    if (shortWin.length) dec.push(`The heat pump can't carry the full load during ${shortWin.slice(0, 3).map(w => `${fmtHr(w.a.t)} - ${fmtHr(new Date(new Date(w.b.t).getTime() + 3600e3))}`).join('; ')}: keep the boiler available as backup.`);
    if (hasL) {
      const base = isFinite(I.tin) ? I.tin : 68, B = scenario(I, () => 0), m1 = scenario(I, () => -1);
      const dayT = isFinite(num('tday')) ? num('tday') : base, nightT = isFinite(num('tnight')) ? num('tnight') : dayT;
      let t = `Thermostat: each 1°F lower all week saves about ${usd(B.smart - m1.smart)}.`;
      if (dayT !== base || nightT !== base) {
        const nf = isFinite(num('nfrom')) ? num('nfrom') : 22, nt = isFinite(num('nto')) ? num('nto') : 6, isN = hr => nf > nt ? (hr >= nf || hr < nt) : (hr >= nf && hr < nt);
        const P = scenario(I, h => (isN(+h.t.slice(11, 13)) ? nightT : dayT) - base);
        t += ` Your plan (${dayT}°F day, ${nightT}°F night) changes the week by ${(P.smart - B.smart < 0 ? '-' : '+')}${usd(Math.abs(P.smart - B.smart))} vs. a steady ${base}°F.`;
      }
      dec.push(t);
    }
    const soon = [...D.rateDates].map(r => { const yy = new Date().getFullYear(); let d = `${yy}-${r.d}`; if (d <= today) d = `${yy + 1}-${r.d}`; return { d, what: r.what }; }).sort((a, b) => a.d < b.d ? -1 : 1).filter(r => (new Date(r.d) - new Date()) / 864e5 <= 45);
    soon.forEach(r => { const has = S.calendar.some(c => c.d === r.d && (c.e != null || c.g != null)); dec.push(`${new Date(r.d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: ${r.what}. ${has ? 'New rates are in the rate calendar.' : 'Enter the new rates in the rate calendar when your utility publishes them.'}`); });
    if (!isFinite(man) && Math.min(...Ts) < 20) dec.push(`The forecast dips to ${Math.round(Math.min(...Ts))}°F: after it passes, refit the house model with a fresh Emporia export to firm up the heat load in cold weather.`);
    doc.setFontSize(8.5);
    dec.forEach(dtext => {
      const lines = doc.splitTextToSize(pdfTxt(dtext), CW - 14);
      if (y + lines.length * 11 > 662) return;
      fill('hp'); doc.circle(M + 3, y + 7.5, 1.8, 'F');
      doc.setFont('helvetica', 'normal'); col('ink'); doc.text(lines, M + 11, y + 10);
      y += lines.length * 11 + 3;
    });
    // key inputs box
    const kb = 670, kh = 78, cw4 = (CW - 24) / 4, mdl = allModels().find(m => m.id === $('model').value);
    stroke('line'); doc.setLineWidth(0.8); doc.roundedRect(M, kb, CW, kh, 5, 5, 'S');
    const eU = D.elec.find(u => u.id === $('eutil').value), gU = D.gas.find(u => u.id === $('gutil').value);
    const capTxt = I.q.some(v => isFinite(v)) ? `Max output ${[0, 1, 2].map(i => isFinite(I.q[i]) ? `${(I.q[i] / 1000).toFixed(1)}k` : '-').join(' / ')} Btu/h` : '';
    const minTxt = I.cm.some(v => isFinite(v)) ? `Min-output COP ${I.cm.map(v => isFinite(v) ? v : '-').join(' / ')}` : '';
    const upcoming = [...S.calendar].filter(r => r.d && r.d >= today && (r.e != null || r.g != null)).sort((p, q) => p.d < q.d ? -1 : 1)[0];
    const boxes = [
      ['Heat pump', [mdl ? mdl.n.split(' (')[0] : 'Custom model', ...[0, 1, 2].map(i => `${TP[i]}°F: COP ${f2(I.c[i])}${isFinite(I.q[i]) ? `, max ${Math.round(I.q[i]).toLocaleString()} Btu/h` : ''}`), minTxt, `Now: COP ${f2(cN)} at ${Math.round(Tn)}°F${I.der ? `, ${num('derate')}% derate` : ''}`].filter(Boolean)],
      [FU().N, [`Efficiency ${(I.eff * 100).toFixed(1)}%`, isFinite(num('tagin')) && isFinite(num('tagout')) ? `Input ${num('tagin').toLocaleString()} / output ${num('tagout').toLocaleString()} Btu/h` : '', `${FU().S} heat costs $${(R0.G / I.eff * 10).toFixed(2)}/MMBtu`].filter(Boolean)],
      ['Energy rates', [`Electric $${R0.E.toFixed(5)}/kWh${eU && eU.id !== 'other' ? ` (${eU.n})` : ''}`, (FU() === D.fuels.gas ? `Gas $${R0.G.toFixed(4)}/therm${gU && gU.id !== 'other' ? ` (${gU.n})` : ''}` : FU() === D.fuels.resist ? 'Baseboard uses the electric rate' : `${FU().S} $${num('fprice')}/${FU().unit}`), 'Per-unit, customer charges excluded', upcoming ? `Change on ${upcoming.d}: ${upcoming.e != null ? '$' + upcoming.e + '/kWh ' : ''}${upcoming.g != null ? '$' + upcoming.g + '/therm' : ''}` : `Break-even COP ${f2(bk)}`]],
      ['House model', hasL ? [`${Math.round(I.load).toLocaleString()} Btu/h at ${I.dt}°F`, `Heat loss ${Math.round(I.load / (I.tb - I.dt))} Btu/h per °F`, `No heat needed above ${I.tb}°F`, `Indoor ${isFinite(I.tin) ? I.tin : '-'}°F`] : ['No heat load set']]
    ];
    boxes.forEach((bx, i) => {
      const x = M + 10 + i * (cw4 + 8);
      T(bx[0], x, kb + 14, { s: 8.5, b: true, c: i === 0 ? 'hp' : i === 1 ? 'gas' : 'ink' });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); col('ink');
      let yy = kb + 26; for (const line of bx[1]) { const L2 = doc.splitTextToSize(pdfTxt(line), cw4 - 6); if (yy + L2.length * 9 > kb + kh - 4) break; doc.text(L2, x, yy); yy += L2.length * 9; }
    });
    const foot = 'Weather: Open-Meteo hourly forecast. Costs are estimates from the house model and the inputs above, not a bill; water heating and customer charges are not included.';
    doc.setFontSize(6.8); col('mut'); doc.text(doc.splitTextToSize(pdfTxt(foot), CW), M, kb + kh + 12);
    const name = `Heating plan ${today}.pdf`;
    try { doc.save(name); } catch (e) { window.open(doc.output('bloburl'), '_blank'); }
    btn.textContent = 'PDF saved ✓';
  } catch (e) { btn.textContent = 'Download one-page PDF'; $('pdfmsg').textContent = e.message; }
  setTimeout(() => { btn.disabled = false; btn.textContent = 'Download one-page PDF'; }, 2500);
}
$('pdfgo').onclick = makeReport;

/* ---------- backtest past winters ---------- */
const btCache = {};
function seasons() {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth() + 1, out = [];
  const lastFull = m >= 5 ? y : y - 1; // most recent season that ended Apr 30
  for (let k = 0; k < 5; k++) { const e = lastFull - k; out.push({ id: `w${e}`, n: `Winter ${e - 1}–${String(e).slice(2)} (Oct 1 – Apr 30)`, a: `${e - 1}-10-01`, b: `${e}-04-30` }); }
  const end = new Date(now); end.setDate(end.getDate() - 6); const st = new Date(end); st.setFullYear(st.getFullYear() - 1); st.setDate(st.getDate() + 1);
  out.push({ id: 'last12', n: 'Last 12 months', a: ymd(st), b: ymd(end) });
  out.push({ id: 'custom', n: 'Custom dates…' });
  return out;
}
async function pastHours(a, b) {
  const key = `${S.lat},${S.lon},${a},${b}`; if (btCache[key]) return btCache[key];
  if (S.lat == null) throw new Error('Look up your ZIP code on the Today tab first.');
  const q = `latitude=${S.lat}&longitude=${S.lon}&start_date=${a}&end_date=${b}&hourly=temperature_2m,relative_humidity_2m&temperature_unit=fahrenheit&timezone=auto`;
  for (const host of ['https://archive-api.open-meteo.com/v1/archive', 'https://historical-forecast-api.open-meteo.com/v1/forecast']) {
    try {
      const r = await fetch(`${host}?${q}`); if (!r.ok) continue; const j = await r.json();
      const H = j.hourly.time.map((t, i) => ({ t, T: j.hourly.temperature_2m[i], RH: (j.hourly.relative_humidity_2m || [])[i] })).filter(h => h.T != null);
      if (H.length) return (btCache[key] = H);
    } catch (e) {}
  }
  throw new Error('Could not download past weather for those dates.');
}
function replay(H, I) { // today's rates for every hour
  const R = { E: I.E, G: fuelG(I.E, I.G) }, months = {}, o = { allGas: 0, allHP: 0, smart: 0, heat: 0, thermsGas: 0, kwhHP: 0, thermsBack: 0, smKwh: 0, smTherms: 0, gasHrs: 0, shortHrs: 0, heatHrs: 0, lo: 99, peak: 0, n: H.length };
  for (const h of H) {
    const L = netLoad(loadAt(h.T, I), h.t), c = cop(h.T, I, L, h.RH), gas = R.G / I.eff * 10, hp = R.E * 293.07 / c, Q = capMax(h.T, I);
    const k = { R, L, c, gas, hp, useHP: hp <= gas, short: L != null && Q != null && Q < L };
    const x = hourCost(k, h, I), mk = h.t.slice(0, 7), M = months[mk] || (months[mk] = { allGas: 0, allHP: 0, smart: 0, heat: 0, tsum: 0, n: 0, gasHrs: 0 });
    M.tsum += h.T; M.n++; o.lo = Math.min(o.lo, h.T);
    if (!x) continue;
    for (const key of ['allGas', 'allHP', 'smart', 'heat', 'thermsGas', 'kwhHP', 'thermsBack', 'smKwh', 'smTherms']) o[key] += x[key];
    M.allGas += x.allGas; M.allHP += x.allHP; M.smart += x.smart; M.heat += x.heat;
    if (x.heat > 0) { o.heatHrs++; if (!k.useHP) { o.gasHrs++; M.gasHrs++; } if (k.short) o.shortHrs++; o.peak = Math.max(o.peak, x.heat); }
  }
  return { o, months };
}
function btInputs(I) {
  const m = allModels().find(x => x.id === $('model').value);
  $('btin').innerHTML = [['Heat pump', m ? m.n.split(' (')[0] : 'Custom'], ['COP 5/17/47°F', I.c.map(x => isFinite(x) ? x : '–').join(' / ')], ['Boiler efficiency', (I.eff * 100).toFixed(1) + '%'],
    ['Electric', `$${I.E}/kWh`], [FU().S, FU() === D.fuels.gas ? `$${I.G}/therm` : FU() === D.fuels.resist ? 'electric rate' : `$${num('fprice')}/${FU().unit}`], ['Efficiency', `${(I.eff * 100).toFixed(1)}%`], ['Heat load', I.load > 0 ? `${Math.round(I.load).toLocaleString()} Btu/h at ${I.dt}°F` : 'not set'], ['No heat above', `${I.tb}°F`]]
    .map(r => `<span>${esc(r[0])}</span><b>${esc(r[1])}</b>`).join('');
}
async function runBacktest() {
  const I = inputs(); btInputs(I);
  if (!(I.load > 0)) { $('btmsg').textContent = 'Set up your house model first (Set up tab, step 5).'; return; }
  const sel = seasons().find(x => x.id === $('btseason').value) || seasons()[0];
  const a = sel.id === 'custom' ? $('btfrom').value : sel.a, b = sel.id === 'custom' ? $('btto').value : sel.b;
  if (!a || !b || a > b) { $('btmsg').textContent = 'Pick a start and end date.'; return; }
  $('btgo').disabled = true; $('btmsg').textContent = 'Downloading hourly temperatures…'; $('btcmpout').innerHTML = '';
  try {
    const H = await pastHours(a, b), { o, months } = replay(H, I);
    const best = Math.min(o.allGas, o.allHP), worse = Math.max(o.allGas, o.allHP);
    $('btsum').innerHTML = [['g', usd(o.allGas), FU().N + ' only', fUnits(o.thermsGas)],
      ['h', usd(o.allHP), 'Heat pump only', `${Math.round(o.kwhHP).toLocaleString()} kWh${o.thermsBack >= 1.5 ? ` + ${fUnits(o.thermsBack)} backup` : ''}`],
      ['', usd(o.smart), 'Switching hour by hour', `${Math.round(o.smKwh).toLocaleString()} kWh + ${fUnits(o.smTherms)}`],
      ['', usd(worse - o.smart), `Saved vs. ${o.allHP <= o.allGas ? FU().s : 'heat pump'} only`, `${((worse - o.smart) / worse * 100).toFixed(0)}%; ${usd(best - o.smart)} vs. the cheaper fuel alone`]]
      .map(x => `<div class="${x[0]}"><small class="mut">${esc(x[2])}</small><b>${esc(x[1])}</b><small class="mut">${esc(x[3])}</small></div>`).join('');
    $('btstats').innerHTML = [[`${(o.heat / 1e6).toFixed(1)} MMBtu`, 'heat needed'], [`${o.gasHrs.toLocaleString()} h`, `on ${FU().s} (of ${o.heatHrs.toLocaleString()} heating hours)`],
      [`${Math.round(o.lo)}°F`, 'coldest hour'], [`${Math.round(o.peak).toLocaleString()} Btu/h`, 'peak load'], [`${o.shortHrs} h`, 'heat pump short of load']]
      .map(x => `<div><b>${esc(x[0])}</b><span class="mut">${esc(x[1])}</span></div>`).join('');
    const mx = Math.max(...Object.values(months).map(m => Math.max(m.allGas, m.allHP)), 0.01);
    $('btbars').innerHTML = Object.entries(months).map(([k, m]) => {
      const d = new Date(k + '-15T12:00');
      return `<div class="mbar"><div class="t"><b>${d.toLocaleDateString(undefined, { month: 'short' })}</b> ${d.getFullYear()}<br>avg ${Math.round(m.tsum / m.n)}°F</div>
        <div class="bl"><span class="bar" style="width:${(m.allGas / mx * 60).toFixed(1)}%;background:var(--gas)"></span>${usd(m.allGas)} ${FU().s}</div>
        <div class="bl"><span class="bar" style="width:${(m.allHP / mx * 60).toFixed(1)}%;background:var(--hp)"></span>${usd(m.allHP)} heat pump</div>
        <div class="bl" style="color:var(--mut)">${usd(m.smart)} switching · ${m.gasHrs} h on gas</div></div>`;
    }).join('');
    $('btmsg').textContent = `${a} to ${b}: ${H.length.toLocaleString()} hours of weather.`;
    $('btnote').textContent = `Every hour is priced at today's rates ($${I.E}/kWh, $${I.G}/therm), not what you actually paid then, so this isolates what weather does to the cost of each system. Customer charges and water heating are not included. Hours colder than your Emporia data covered rely on extending the heat-loss line.`;
  } catch (e) { $('btmsg').textContent = e.message; }
  $('btgo').disabled = false;
}
async function compareWinters() {
  const I = inputs(); btInputs(I);
  if (!(I.load > 0)) { $('btmsg').textContent = 'Set a heat load first.'; return; }
  $('btcmp').disabled = true; const rows = [];
  try {
    for (const w of seasons().filter(x => /^w/.test(x.id)).slice(0, 3)) {
      $('btmsg').textContent = `Downloading ${w.n}…`;
      const H = await pastHours(w.a, w.b), { o } = replay(H, I);
      rows.push(`<tr><td>${esc(w.n.replace(/ \(.*/, ''))}</td><td>${Math.round(o.lo)}°F</td><td>${(o.heat / 1e6).toFixed(1)}</td><td>${usd(o.allGas)}</td><td>${usd(o.allHP)}</td><td><b>${usd(o.smart)}</b></td><td>${o.gasHrs.toLocaleString()} h</td></tr>`);
    }
    $('btcmpout').innerHTML = `<h3 style="font-size:18px;margin-bottom:6px">Last 3 winters at today's rates</h3><div class="scroll"><table class="stack"><thead><tr><th>Winter</th><th>Coldest</th><th>Heat (MMBtu)</th><th>${FU().S} only</th><th>Heat pump only</th><th>Switching</th><th>Hours on ${FU().s}</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
    $('btmsg').textContent = 'Compared Oct 1 – Apr 30 of each winter.';
  } catch (e) { $('btmsg').textContent = e.message; }
  $('btcmp').disabled = false;
}
$('btseason').innerHTML = seasons().map(x => `<option value="${x.id}">${esc(x.n)}</option>`).join('');
$('btseason').onchange = () => { $('btcustom').hidden = $('btseason').value !== 'custom'; };
$('btgo').onclick = runBacktest; $('btcmp').onclick = compareWinters;
function route() {
  const h = location.hash, v = h === '#home' ? 'home' : h === '#backtest' ? 'backtest' : h === '#setup' || /^#st\d$/.test(h) ? 'setup' : 'today';
  document.body.dataset.view = v;
  for (const [id, k] of [['tab-home', 'home'], ['tab-today', 'today'], ['tab-setup', 'setup'], ['tab-bt', 'backtest']]) { if (k === v) $(id).setAttribute('aria-current', 'page'); else $(id).removeAttribute('aria-current'); }
  if (v === 'backtest') btInputs(inputs()); else render();
  if (/^#st\d$/.test(h)) { const t = $(h.slice(1)); if (t) setTimeout(() => t.scrollIntoView({ block: 'start' }), 0); }
  else scrollTo(0, 0);
}
// Setup progress: which steps are complete, shown on the Set up tab and as a reminder on This week.
function setupStatus() {
  const I = inputs(), R = rateAt(ymd(new Date()), I);
  const st = [['Location', S.lat != null], ['Energy prices', isFinite(I.E) && (FU() !== D.fuels.gas || isFinite(I.G))], ['Heat pump', I.c.some(x => isFinite(x))],
    ['Backup heat', isFinite(I.eff) && isFinite(R.G)], ['House model', I.load > 0]];
  st.forEach(([, ok], i) => { const n = document.querySelector(`#st${i + 1} .n`); if (n) { n.classList.toggle('done', ok); n.textContent = ok ? '✓' : String(i + 1); } });
  const miss = st.map((x, i) => [...x, i + 1]).filter(x => !x[1]);
  $('setupbar').hidden = !miss.length;
  $('setupbar').firstElementChild.innerHTML = miss.length ? `<b>Finish setting up for full results:</b>` + st.map(([n, ok], i) => `<span class="chk">${ok ? '✓' : '○'} ${ok ? esc(n) : `<a href="#st${i + 1}">${esc(n)}</a>`}</span>`).join('') : '';
}
// "What these numbers are based on" on the This week tab.
function basis() {
  const I = inputs(), R = rateAt(ymd(new Date()), I), m = allModels().find(x => x.id === $('model').value), f = FU();
  const A = num('occA') || 0, C = num('occC') || 0;
  $('basis').innerHTML = [
    ['Heat pump', `${m ? m.n.split(' (')[0] : 'Custom'} · COP ${I.c.map(x => isFinite(x) ? x : '–').join(' / ')} at 5/17/47°F`],
    ['Backup heat', `${f.N} · ${isFinite(I.eff) ? (I.eff * 100).toFixed(1) + '% efficient' : 'efficiency not set'}`],
    ['Prices', `Electric $${isFinite(R.E) ? R.E.toFixed(4) : '—'}/kWh · ${f === D.fuels.gas ? `gas $${isFinite(R.G) ? R.G.toFixed(3) : '—'}/therm` : f === D.fuels.resist ? 'baseboard on electric rate' : `${f.s} $${num('fprice') || '—'}/${f.unit}`}`],
    ['House', I.load > 0 ? `${Math.round(I.load).toLocaleString()} Btu/h at ${I.dt}°F · no heat above ${I.tb}°F · kept at ${I.tin}°F` : 'No house model yet'],
    ['People', A || C ? `${A} adult${A === 1 ? '' : 's'}, ${C} child${C === 1 ? '' : 'ren'}${num('occW') ? `, ${num('occW')} working from home` : ''}` : 'Not counted'],
    ['Weather', S.place ? `${S.place} · Open-Meteo hourly forecast` : 'No location yet']
  ].map(r => `<div><b>${esc(r[0])}</b>${esc(r[1])}</div>`).join('');
}
addEventListener('hashchange', route);

/* ---------- readers: bills, boiler tag, COP helper ---------- */
const R = window.HSReader;
const engine = () => $('engine').value;
async function readAny(file, kind, msgEl) {
  if (engine() === 'claude') {
    const key = $('akey').value.trim(); if (!key) throw new Error('Add your Anthropic API key in the Profile card, or switch the photo reader to "This device".');
    msgEl.textContent = `Claude is reading ${file.name}…`;
    return { claude: await R.claude(file, kind, key) };
  }
  msgEl.textContent = `Reading ${file.name}…`;
  return { text: await R.readFile(file, p => msgEl.textContent = `Reading ${file.name}… ${Math.round(p * 100)}%`) };
}
let bills = [];
const billPicked = () => ['billphotos', 'billcam', 'billfiles'].flatMap(id => [...$(id).files]);
for (const id of ['billphotos', 'billcam', 'billfiles']) $(id).addEventListener('change', () => {
  const f = billPicked(); $('billpicked').textContent = f.length ? `Selected: ${f.map(x => x.name).join(', ')}` : '';
});
$('billgo').onclick = async () => {
  const files = billPicked(), pasted = $('billtext').value.trim();
  if (!files.length && !pasted) { $('billmsg').textContent = 'Choose a bill or paste the bill text.'; return; }
  $('billgo').disabled = true; bills = []; const errs = [];
  for (const f of files) {
    try { const r = await readAny(f, 'bill', $('billmsg')); const got = r.claude || R.summarize(r.text); if (!got.length) errs.push(`${f.name}: no electric or gas usage found`); bills.push(...got.map(x => ({ ...x, src: f.name }))); }
    catch (e) { errs.push(`${f.name}: ${e.message}`); }
  }
  if (pasted) bills.push(...R.summarize(pasted).map(x => ({ ...x, src: 'pasted text' })));
  $('billmsg').textContent = (bills.length ? 'Check the numbers against your bill; you can correct any of them.' : 'Nothing found. Try a clearer image, the PDF, or the Claude photo reader.') + (errs.length ? ' Problems: ' + errs.join('; ') : '');
  $('billgo').disabled = false; drawBills();
};
const v = x => isFinite(x) ? x : '';
function drawBills() {
  $('billout').innerHTML = bills.map((b, i) => {
    const per = b.unit === 'kWh' ? 'kWh' : b.unit, conv = b.unit === 'ccf' ? 1.037 : 1;
    const avg = b.total / b.usage / conv, marg = (b.total - (b.cust || 0)) / b.usage / conv;
    const ok = isFinite(avg) && b.usage > 0, which = b.unit === 'kWh' ? 'E' : 'G', unitLbl = b.unit === 'kWh' ? '/kWh' : '/therm';
    return `<div class="bill"><h3>${b.unit === 'kWh' ? 'Electric' : 'Gas'} <span class="mut">· ${esc(b.src)}</span></h3>${b.how && b.how !== 'read from the bill' ? `<p class="hint">Total ${esc(b.how)}; check it against the bill.</p>` : !isFinite(b.total) ? '<p class="hint">Couldn\'t find the total charges; type it in from the bill.</p>' : ''}
      <div class="row">
        <label>Total charges ($)<input type="number" step="0.01" data-b="${i}" data-k="total" value="${v(b.total)}"></label>
        <label>Usage (${esc(per)})<input type="number" step="0.01" data-b="${i}" data-k="usage" value="${v(b.usage)}"></label>
        <label>Customer charge ($)<input type="number" step="0.01" data-b="${i}" data-k="cust" value="${v(b.cust)}"></label>
      </div>
      ${ok ? `<div class="bres"><span>Total ÷ usage: <b>$${avg.toFixed(5)}${unitLbl}</b></span><button class="ghost sm" data-use="${which}" data-v="${avg}" type="button">Use this</button></div>
      ${isFinite(marg) && b.cust > 0 ? `<div class="bres"><span>Without the $${b.cust.toFixed(2)} customer charge: <b>$${marg.toFixed(5)}${unitLbl}</b></span><button class="ghost sm" data-use="${which}" data-v="${marg}" type="button">Use this</button></div>` : ''}
      ${b.unit === 'ccf' ? '<p class="hint">Converted from ccf at 1.037 therms per ccf.</p>' : ''}` : '<p class="hint">Enter the total charges and usage to get a rate.</p>'}
    </div>`;
  }).join('') + (bills.some(b => b.cust > 0) ? '<p class="hint">The customer charge is the same whichever system heats the house, so the rate without it is the better guide for switching. Total ÷ usage is your average cost per unit.</p>' : '');
}
$('billout').addEventListener('change', e => { const t = e.target; if (t.dataset.b == null) return; bills[+t.dataset.b][t.dataset.k] = parseFloat(t.value); drawBills(); });
$('billout').addEventListener('click', e => {
  const b = e.target.closest('[data-use]'); if (!b) return; const val = +b.dataset.v;
  if (b.dataset.use === 'E') { $('eutil').value = 'other'; $('eprice').value = val.toFixed(5); }
  else { $('gutil').value = 'other'; $('gprice').value = val.toFixed(4); }
  rateMsg('Using a rate worked out from your bill.'); render();
  b.textContent = 'Applied ✓';
});
$('tagfile').onchange = $('tagcam').onchange = async e => {
  const files = [...e.target.files]; if (!files.length) return;
  const got = { afue: NaN, input: NaN, output: NaN };
  try {
    for (const f of files) {
      const r = await readAny(f, 'boiler', $('tagmsg')), o = r.claude || R.parseBoiler(r.text);
      for (const k of ['afue', 'input', 'output']) if (!isFinite(got[k]) && isFinite(o[k])) got[k] = o[k];
    }
    $('tagafue').value = isFinite(got.afue) ? got.afue : ''; $('tagin').value = isFinite(got.input) ? got.input : ''; $('tagout').value = isFinite(got.output) ? got.output : '';
    const found = ['afue', 'input', 'output'].filter(k => isFinite(got[k])).length;
    $('tagmsg').textContent = found ? 'Check the numbers against the tag, then choose which to use.' : 'Could not read the numbers. Type them in from the tag, or try the Claude photo reader.';
  } catch (err) { $('tagmsg').textContent = err.message; }
};
$('useafue').onclick = () => { const v = num('tagafue'); if (v > 40 && v < 100) { $('eff').value = v; render(); $('tagmsg').textContent = `Boiler efficiency set to ${v}% (AFUE).`; } };
$('useratio').onclick = () => { const i = num('tagin'), o = num('tagout'); if (i > 0 && o > 0 && o < i) { const v = Math.round(o / i * 1000) / 10; $('eff').value = v; render(); $('tagmsg').textContent = `Boiler efficiency set to ${v}% (output ÷ input).`; } };
const norm = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
$('hpmodel').addEventListener('input', () => {
  const m = $('hpmodel').value.trim(), n = norm(m);
  const codes = x => (x.n.match(/[A-Z0-9][A-Z0-9-]{6,}/g) || []).map(norm);
  const hit = n.length >= 6 && allModels().find(x => codes(x).some(c => c.includes(n) || n.includes(c)));
  $('hpmatch').innerHTML = hit ? `In the library: ${esc(hit.n)}. <button class="ghost sm" id="usehit" type="button">Use it</button>` : n.length >= 6 ? 'Not in the built-in library yet. Follow the steps below.' : '';
  if (hit) $('usehit').onclick = () => { setModel(hit.id); render(); };
  const q = encodeURIComponent(`${m} heat pump submittal heating capacity COP 5F 17F 47F`);
  $('weblink').href = 'https://www.google.com/search?q=' + q;
});
$('copymodel').onclick = async () => { try { await navigator.clipboard.writeText($('hpmodel').value.trim()); $('copymodel').textContent = 'Copied ✓'; } catch (e) { $('copymodel').textContent = 'Copy failed: select the box and copy'; } };
$('akey').value = LS.get('akey', ''); $('engine').value = LS.get('engine', 'device');
$('akey').onchange = () => LS.set('akey', $('akey').value.trim()); $('engine').onchange = () => LS.set('engine', $('engine').value);

/* ---------- backup fuel choice ---------- */
function fuelUI(changed) {
  const f = FU(), gas = f === D.fuels.gas, el = f === D.fuels.resist;
  if (changed) { $('eff').value = f.eff; $('fprice').value = f.price != null ? f.price : ''; }
  $('fprice').closest('label').hidden = gas || el;
  const lbl = $('fpricelbl').querySelector('.lt') || $('fpricelbl').firstChild; if (lbl) (lbl.firstChild || lbl).textContent = `Price per ${f.unit} ($)`;
  document.querySelectorAll('.fS').forEach(x => x.textContent = f.S);
  $('h1').textContent = `${f.S} or heat pump?`;
  $('fuelmsg').textContent = gas ? 'Gas price comes from the Rates card.' : el ? 'Electric baseboard uses your electric rate at 100% efficiency; a heat pump always beats it when its COP is above 1.' :
    f === D.fuels.wood ? `About ${(f.btu / 1e6).toFixed(0)} million Btu per full cord of seasoned hardwood. EPA-certified stoves run about 70% efficient, older stoves 50%, open fireplaces 10%. A stove heats the rooms near it best, and someone has to tend it.` :
    `${f.S}: about ${f.btu.toLocaleString()} Btu per gallon. Default price is the Massachusetts average from the state's weekly dealer survey; enter what you pay.`;
}
var lastFuel = null;
$('fuel').addEventListener('change', () => {
  // remember each fuel's own efficiency and price so switching back restores them
  S.fsave = S.fsave || {}; if (lastFuel) S.fsave[lastFuel] = { eff: $('eff').value, price: $('fprice').value };
  const sv = S.fsave[$('fuel').value]; lastFuel = $('fuel').value;
  if (sv) { fuelUI(false); $('eff').value = sv.eff; $('fprice').value = sv.price; } else fuelUI(true);
  persist(); render();
});

/* ---------- wiring ---------- */
$('eutil').onchange = $('gutil').onchange = $('hprate').onchange = () => { applyRates(); render(); };
$('model').onchange = () => { setModel($('model').value); render(); };
const modelKeys = ['c5','c17','c47','q5','q17','q47','cm5','cm17','cm47','qm5','qm17','qm47'];
for (const el of document.querySelectorAll('input')) {
  if (['zip','eiakey','newname','emp','wxfile','imp','gainpct','billfiles','billphotos','billcam','tagcam','hpmodel','tagfile','tagafue','tagin','tagout','akey','hsqft','hwin','hgain'].includes(el.id) || el.closest('#cal') || el.type === 'checkbox' && el.id !== 'hprate') continue;
  el.addEventListener('input', () => {
    if (el.id === 'eprice' || el.id === 'gprice') rateMsg('Using your typed rate.');
    if (modelKeys.includes(el.id) && !S.models.some(m => m.id === $('model').value)) { $('model').value = 'custom'; showSrc(null); }
    render();
  });
}
$('go').onclick = lookup; $('zip').onkeydown = e => { if (e.key === 'Enter') lookup(); }; $('eiago').onclick = eia;
$('save').onclick = () => {
  const n = $('newname').value.trim(); if (!n) return; const I = inputs(), cl = a => a.map(v => isFinite(v) ? v : null), id = 'my-' + Date.now();
  S.models.unshift({ id, n, c: cl(I.c), q: cl(I.q), cmin: cl(I.cm), qmin: cl(I.qm), s: 'Saved by you.' });
  fillSelects(); setModel(id); $('newname').value = ''; persist(); render();
};
$('del').onclick = () => { S.models = S.models.filter(m => m.id !== $('model').value); fillSelects(); setModel(D.models[0].id); persist(); render(); };
new ResizeObserver(() => draw(inputs(), crossover(rateAt(ymd(new Date()), inputs()), inputs(), wx && wx.current ? wx.current.relative_humidity_2m : NaN))).observe($('fig'));
const fro = new ResizeObserver(drawFit); fro.observe($('fitfig'));

const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
if (!standalone) $('installhint').textContent = /iphone|ipad/i.test(navigator.userAgent) ? 'Install: tap Share, then Add to Home Screen.' : 'Install: use your browser menu\'s "Install app" or "Add to Home screen".';
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

$('eiakey').value = LS.get('eia', '');
const firstVisit = LS.get('profile', null) == null;
load(LS.get('profile', null));
if (firstVisit && !location.hash) history.replaceState(null, '', '#home'); // new visitors start on the introduction
fuelUI(false);
render();
estimate();
occSummary();
route();
if ($('zip').value) lookup();
}
