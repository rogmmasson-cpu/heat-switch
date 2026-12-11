// Bill reader: pulls per-unit charges ("1264 kWh X .18590", "13 Therms X 1.20080", or "0.08776 x 600 kWh")
// out of bill text, from a PDF's text layer or from OCR of a photo/screenshot. Runs entirely in the browser.
// Safari can't iterate a ReadableStream with for-await, which PDF.js relies on for text extraction. Add it.
if (typeof ReadableStream !== 'undefined' && !ReadableStream.prototype[Symbol.asyncIterator]) {
  ReadableStream.prototype[Symbol.asyncIterator] = async function* () {
    const r = this.getReader();
    try { for (;;) { const { done, value } = await r.read(); if (done) return; yield value; } } finally { r.releaseLock(); }
  };
}
window.HSReader = (() => {
  const TESS = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/tesseract.min.js';
  const PDFJS = new URL('vendor/pdfjs/pdf.min.mjs?v=4', document.baseURI).href; // PDF.js 6.4.299 legacy build, served from this site
  const PDFW = new URL('vendor/pdfjs/pdf.worker.min.mjs?v=4', document.baseURI).href;
  let tessP = null, pdfP = null, progressCb = null;
  const loadScript = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Could not load ' + src)); document.head.appendChild(s); });

  async function ocr(source, onProgress) {
    progressCb = onProgress;
    if (!tessP) tessP = loadScript(TESS).then(() => window.Tesseract.createWorker('eng', 1, { logger: m => m.status === 'recognizing text' && progressCb && progressCb(m.progress) }));
    const w = await tessP; const r = await w.recognize(source); return r.data.text;
  }
  async function pdfText(file, onProgress) {
    if (!pdfP) pdfP = import(PDFJS).then(m => { m.GlobalWorkerOptions.workerSrc = PDFW; return m; });
    let pdfjs, doc;
    try { pdfjs = await pdfP; } catch (e) { pdfP = null; throw new Error('The PDF reader could not load (' + (e.message || e) + '). Check your connection and try again, or upload a screenshot of the bill.'); }
    try { doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise; }
    catch (e) {
      if (e && e.name === 'PasswordException') throw new Error('This PDF is password-protected. Open it, take a screenshot of the charges, and upload that instead.');
      throw new Error('Could not open ' + file.name + ' as a PDF (' + (e.message || e) + ').');
    }
    let out = '';
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p), tc = await page.getTextContent(), lines = [];
      for (const it of tc.items) {
        if (!it.str || !it.str.trim()) continue;
        const y = it.transform[5], x = it.transform[4];
        let L = lines.find(l => Math.abs(l.y - y) < 2.5); if (!L) lines.push(L = { y, parts: [] }); L.parts.push({ x, s: it.str });
      }
      lines.sort((a, b) => b.y - a.y);
      out += lines.map(l => l.parts.sort((a, b) => a.x - b.x).map(q => q.s).join(' ')).join('\n') + '\n';
      if (out.replace(/\s/g, '').length < 200 * p) { // scanned page: render and OCR it
        const vp = page.getViewport({ scale: 2.5 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        out += await ocr(c, onProgress) + '\n';
      }
    }
    return out;
  }
  async function readFile(file, onProgress) {
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) return pdfText(file, onProgress);
    if (/^image\//.test(file.type) || /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name)) {
      let src = file;
      try { // decode with the browser (handles iPhone HEIC) and cap size so OCR stays fast
        const bmp = await createImageBitmap(file), k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); src = c;
      } catch (e) {}
      return ocr(src, onProgress);
    }
    return file.text();
  }

  const UNIT = { kwh: 'kWh', therm: 'therm', therms: 'therm', ccf: 'ccf' };
  const numTok = '-?\\$?\\s?-?\\d[\\d,]*\\.?\\d*|-?\\.\\d+';
  // qty UNIT x rate [amount]   |   rate x qty UNIT [amount]
  const RE1 = new RegExp(`(${numTok})\\s*(kwh|therms?|ccf)\\s*[x×*]\\s*(${numTok})(?:\\s+(-?\\$?\\s?-?[\\d,]*\\.\\d{2}))?`, 'i');
  const RE2 = new RegExp(`(${numTok})\\s*[x×*]\\s*(${numTok})\\s*(kwh|therms?|ccf)(?:\\s+(-?\\$?\\s?-?[\\d,]*\\.\\d{2}))?`, 'i');
  const clean = s => s.replace(/[$,\s]/g, '');
  function label(pre) {
    const w = pre.trim().split(/\s+/), keep = [];
    for (let i = w.length - 1; i >= 0 && keep.length < 5; i--) {
      if (!/^[A-Z][A-Za-z\-\/&']*$/.test(w[i]) && !/^(of|and|&|the|for)$/i.test(w[i])) break;
      keep.unshift(w[i]);
    }
    while (keep.length && (/^(of|and|&|the|for)$/i.test(keep[0]) || /^(days|monthly|therm|use|contact|information|total|current|charges?)$/i.test(keep[0]) && keep.length > 2)) keep.shift();
    return keep.join(' ') || 'Per-unit charge';
  }
  // OCR often drops the decimal point (".18590" -> "18590"). Recover it from the dollar amount when possible.
  function fixRate(raw, qty, amt) {
    const s = clean(raw), neg = s.startsWith('-'), d = s.replace('-', '');
    if (d.includes('.')) return { r: +s, fixed: false };
    const digits = +d;
    if (isFinite(amt) && qty > 0) {
      const want = Math.abs(amt) / qty; let best = null;
      for (let k = 1; k <= 7; k++) { const v = digits / 10 ** k, e = Math.abs(v - want) / (want || 1); if (!best || e < best.e) best = { v, e }; }
      if (best && best.e < 0.05) return { r: (neg ? -1 : 1) * best.v, fixed: true };
    }
    return { r: (neg ? -1 : 1) * digits / 10 ** d.length, fixed: true };
  }
  function parse(text) {
    const lines = [];
    for (const raw of text.split(/\n/)) {
      const ln = raw.replace(/[|]/g, ' ').replace(/\s+/g, ' ');
      let m = RE1.exec(ln), q, u, r, a, idx;
      if (m) { q = m[1]; u = m[2]; r = m[3]; a = m[4]; idx = m.index; }
      else if ((m = RE2.exec(ln))) { r = m[1]; q = m[2]; u = m[3]; a = m[4]; idx = m.index; }
      else continue;
      if (/factor/i.test(ln.slice(idx, idx + m[0].length + 12))) continue;
      const qty = +clean(q), amt = a != null ? +clean(a) : NaN;
      if (!(qty > 0)) continue;
      const fr = fixRate(r, qty, amt);
      if (!isFinite(fr.r) || Math.abs(fr.r) > 50) continue;
      lines.push({ unit: UNIT[u.toLowerCase()], label: label(ln.slice(0, idx)), qty, rate: fr.r, amt, fixed: fr.fixed, use: true });
    }
    return dedup(lines);
  }
  // Same charge billed in two pieces (rate changed mid-period): keep the later, newer rate.
  function dedup(lines) {
    const seen = {};
    lines.forEach((l, i) => { const k = l.unit + '|' + l.label.toLowerCase().split(' ').slice(-2).join(' '); if (seen[k] != null) { lines[seen[k]].use = false; lines[seen[k]].note = 'older rate, replaced'; } seen[k] = i; });
    return lines;
  }
  // Whole-bill numbers: total charges, usage and the fixed customer charge, for each fuel on the bill.
  function money(str) { const c = clean(str); if (!c) return NaN; return c.includes('.') ? +c : +c / 100; }
  function summarize(text) {
    const t = text.replace(/[|]/g, ' ');
    const lines = parse(text), out = [];
    const units = [...new Set(lines.map(l => l.unit))];
    if (!units.length) { if (/kwh/i.test(t)) units.push('kWh'); else if (/therm/i.test(t)) units.push('therm'); }
    // Find "total" style labels and the first dollar amount after them (same line, or the next two lines).
    const LBL = /(total\s+(?:current\s+charges|cost\s+of\s+(electricity|gas)|charges\s+for\s+(electricity|gas)|(electric(?:ity)?|gas)\s+(?:charges|cost)|new\s+charges|charges|amount\s+due|due)|amount\s+due|current\s+charges|new\s+charges|balance\s+due)/i;
    const tl = t.split('\n'), cands = [];
    tl.forEach((ln, i) => {
      const m = ln.match(LBL); if (!m) return;
      const after = [ln.slice(m.index + m[0].length), tl[i + 1] || '', tl[i + 2] || ''];
      for (let k = 0; k < after.length; k++) {
        const mm = after[k].match(/\$\s*-?[\d,]*\.?\d+|(?<![\d.])-?\d[\d,]*\.\d{2}(?![\d])/);
        if (mm) {
          const raw = mm[0], kind = m[1].toLowerCase(), fuel = (m[2] || m[3] || m[4] || '').toLowerCase();
          const score = (/cost of|charges for|electric|gas/.test(kind) ? 4 : /current charges|new charges/.test(kind) ? 3 : /total/.test(kind) ? 2 : 1) - k * 0.5;
          cands.push({ kind, fuel, raw, dec: /\.\d{2}\s*$/.test(raw), v: money(raw), score });
          break;
        }
      }
    });
    cands.splice(0, cands.length, ...cands.filter(c => isFinite(c.v) && c.v > 0));
    const custM = t.match(/customer\s+charge[^$\d\n]{0,12}\$?\s*([\d,]*\.\d{2})/i), cust = custM ? +clean(custM[1]) : NaN;
    for (const u of units) {
      const fuel = u === 'kWh' ? 'elec' : 'gas';
      let pool = cands.filter(c => c.fuel && (c.fuel.startsWith(fuel === 'elec' ? 'elec' : 'gas')));
      if (!pool.length && units.length === 1) pool = cands.filter(c => !/amount due/.test(c.kind)).concat(cands.filter(c => /amount due/.test(c.kind)));
      if (pool.some(c => c.dec)) pool = pool.filter(c => c.dec);
      const sc = {}; pool.forEach(c => sc[c.v] = (sc[c.v] || 0) + c.score);
      let total = pool.length ? +Object.entries(sc).sort((a, b) => b[1] - a[1])[0][0] : NaN, how = 'read from the bill';
      const qf = {}; lines.filter(l => l.unit === u).forEach(l => qf[l.qty] = (qf[l.qty] || 0) + 1);
      let usage = Object.keys(qf).length ? +Object.entries(qf).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0] : NaN;
      if (!isFinite(usage)) { const m = t.match(new RegExp('([\\d,]+(?:\\.\\d+)?)\\s*' + (u === 'kWh' ? 'kwh' : 'therms?') + '\\s*(?:billed\\s+)?usage', 'i')); if (m) usage = +clean(m[1]); }
      const ul = lines.filter(l => l.unit === u && l.use);
      const rebuilt = ul.length ? ul.reduce((a, l) => a + l.qty * l.rate, 0) + (isFinite(cust) ? cust : 0) : NaN;
      if (!isFinite(total) && isFinite(rebuilt)) { total = Math.round(rebuilt * 100) / 100; how = 'rebuilt from the line charges'; }
      out.push({ unit: u, total, usage, cust: units.length === 1 ? cust : NaN, how });
    }
    return out;
  }
  function parseBoiler(text) {
    const t = text.replace(/[@]/g, '0').replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0');
    const pct = [...t.matchAll(/(?:this model'?s? efficiency|afue|efficiency)[^\d\n]{0,25}(\d{2}(?:\.\d)?)\s*%/gi)].map(m => +m[1]).filter(v => v >= 50 && v <= 99);
    const btu = re => { const m = t.match(re); if (!m) return NaN; const v = +m[1].replace(/[,\s]/g, ''); return v >= 10000 && v <= 1000000 ? v : NaN; };
    return { afue: pct.length ? pct[0] : NaN, input: btu(/input[^\d\n]{0,10}([\d,\s]{5,9})\s*btu/i), output: btu(/output[^\d\n]{0,10}([\d,\s]{5,9})\s*btu/i) };
  }
  // Optional: Claude reads the photo or PDF (more accurate on dot-matrix tags and phone photos). Uses the viewer's own API key.
  async function toBlock(file) {
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) {
      const b = new Uint8Array(await file.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
      return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: btoa(s) } };
    }
    const bmp = await createImageBitmap(file), k = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.9).split(',')[1] } };
  }
  const PROMPTS = {
    bill: 'This is a utility bill. For each fuel on it (electricity and/or gas), give the total current charges for that fuel for this billing period (not including any past balance), the billed usage, and the fixed monthly customer charge. Reply with JSON only: {"bills":[{"unit":"kWh"|"therm"|"ccf","total_charges":number|null,"usage":number|null,"customer_charge":number|null}]}',
    boiler: 'This is a boiler rating plate or EnergyGuide label. Reply with JSON only: {"afue":number|null,"input_btuh":number|null,"output_btuh":number|null,"manufacturer":string|null,"model":string|null}. afue is the efficiency percentage the EnergyGuide gives for this model, not the range of similar models. Use null for anything not shown.'
  };
  async function claude(file, kind, key) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 2000, messages: [{ role: 'user', content: [await toBlock(file), { type: 'text', text: PROMPTS[kind] }] }] })
    });
    const j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || 'Claude request failed (' + r.status + ')');
    const txt = j.content.map(c => c.text || '').join(''), a = txt.indexOf('{'), b = txt.lastIndexOf('}');
    const o = JSON.parse(txt.slice(a, b + 1));
    if (kind === 'boiler') return { afue: o.afue ?? NaN, input: o.input_btuh ?? NaN, output: o.output_btuh ?? NaN, model: [o.manufacturer, o.model].filter(Boolean).join(' ') };
    return (o.bills || []).map(b => ({ unit: /kwh/i.test(b.unit) ? 'kWh' : /ccf/i.test(b.unit) ? 'ccf' : 'therm', total: b.total_charges ?? NaN, usage: b.usage ?? NaN, cust: b.customer_charge ?? NaN }));
  }
  return { readFile, parse, summarize, parseBoiler, claude };
})();
