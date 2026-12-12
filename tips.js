// Plain-language explanations for key terms. Hover (mouse) or tap (touch) a dotted term or ⓘ marker.
(() => {
  const TIPS = [
    [/^(heat pump )?cop( now)?$|^cop [\d/°f ]+$|^cop \d+°f$|^cop 5\/17\/47°f$/i, 'COP (coefficient of performance) is how much heat the heat pump delivers for each unit of electricity it uses. A COP of 3 gives three times the heat of a plain electric heater for the same electricity. It drops as it gets colder outside.'],
    [/^break-even cop$/i, 'The COP at which the heat pump and the gas boiler cost the same for the same amount of heat, at your rates. When the heat pump\'s COP is above this, it is the cheaper choice.'],
    [/^crossover( temp)?/i, 'The outdoor temperature where the heat pump\'s COP falls to the break-even COP. Warmer than this, the heat pump is cheaper; colder, the gas boiler is.'],
    [/^(heat pump|gas boiler) heat$/i, 'What one million Btu (MMBtu) of heat delivered into your home costs from this system. One MMBtu is about what 10 therms of gas would give in a perfect boiler, a common yardstick for comparing fuels.'],
    [/^cheaper by$/i, 'How much less the cheaper system costs for the same heat right now.'],
    [/^load now$/i, 'How much heat per hour your house needs right now to stay at its indoor temperature, from your house model.'],
    [/^rates used$/i, 'The electric and gas prices used for today, including any scheduled change from the rate calendar.'],
    [/^backup heat source/i, 'The other way you can heat the house when the heat pump is the more expensive choice: a gas, oil or propane boiler or furnace, a wood stove, or electric baseboard. The app compares the heat pump against it hour by hour.'],
    [/^price per (gallon|cord)/i, 'What you pay per unit of fuel delivered. Oil and propane: per gallon; firewood: per full cord (4 × 4 × 8 ft stack).'],
    [/^efficiency \(%\)$|^efficiency$/i, 'The share of the fuel\'s energy that ends up as heat in your home. Typical: gas or propane boiler 80–95%, oil burner 80–87%, EPA-certified wood stove about 70%, older stove 50%, baseboard 100%.'],
    [/(oil burner|propane heat|wood stove|electric baseboard) heat$/i, 'What one million Btu (MMBtu) of heat delivered into your home costs from this system, at its price and efficiency.'],
    [/^boiler efficiency|^afue/i, 'The share of the gas\'s energy that ends up as heat in your home. 82% means 18% goes up the chimney. AFUE is the official seasonal rating on the yellow EnergyGuide label.'],
    [/^electric \$\/kwh$|^electric$/i, 'What you pay per kilowatt-hour (kWh) of electricity, counting supply and delivery but not the fixed monthly customer charge, which you pay either way.'],
    [/^gas \$\/therm$|^gas$/i, 'What you pay per therm of gas (100,000 Btu of energy), counting supply and delivery but not the fixed monthly customer charge.'],
    [/winter heat pump rate/i, 'Massachusetts utilities offer homes heated by a heat pump a lower electric delivery rate from November through April.'],
    [/^rate calendar/i, 'Utilities change rates on set dates (Jan 1, Feb 1, May 1, Nov 1 in Massachusetts). Enter new prices here and the forecast and PDF use them from that date on.'],
    [/^max (5|17|47)°f$|^max output|^max btu/i, 'The most heat the heat pump can make at that outdoor temperature, in Btu per hour. If the house needs more, the boiler has to help.'],
    [/^min (cop|btu)/i, 'Heat pumps slow down when little heat is needed, and are usually more efficient running slowly. These are the published numbers at minimum speed (the NEEP list\'s "min" column).'],
    [/^peak defrost penalty/i, 'In damp air near freezing, ice forms on the outdoor unit and it briefly reverses to melt it, wasting some energy. This is the most efficiency lost to that, near 35°F in humid weather.'],
    [/^field derate/i, 'An optional cut to the published COP to allow for real-world losses such as fans, pumps and installation quality. 0% uses the published numbers.'],
    [/^design load|heating load at|heat pump load at/i, 'The heat your house needs per hour, in Btu, on a very cold night at the design temperature. Heating equipment is sized from this.'],
    [/^at design temp|^design temp/i, 'A "design" cold temperature: your area is colder than this only about 1% of winter hours. Around 6–10°F in southeastern Massachusetts.'],
    [/^balance point/i, 'The outdoor temperature above which the house needs no heating, because sun, people, lights and appliances keep it warm enough.'],
    [/^indoor temp/i, 'The temperature you keep the house at. Heat loss, the Emporia fit, the house estimate, weekly costs and the backtest are all figured against this. Use the indoor temperature plan to test setbacks.'],
    [/^indoor load as heat/i, 'Most electricity used indoors (lights, fridge, TV) ends up as heat in the house, which lowers what the heating system has to supply. This is the share counted as heat.'],
    [/^skip days with a low/i, 'Mild days, when the heat pump was probably off or cooling, are left out so they don\'t distort the heat-loss fit.'],
    [/^heat loss$|btu\/h·°f$/i, 'How much heat the house loses per hour for each degree of difference between inside and outside. Lower means a tighter, better-insulated house.'],
    [/^r²/i, 'How well the fitted line matches your daily data, from 0 to 1. Above about 0.7 is a good fit.'],
    [/btu\/h·ft²/i, 'Heating load per square foot of floor at the design temperature: a quick way to compare houses. Older homes often run 15–25; new code-built homes about 10–12.'],
    [/^u-value$/i, 'How easily heat passes through a part of the house (Btu per hour, per square foot, per °F). Lower is better; it is 1 divided by the R-value.'],
    [/^air leakage/i, 'Heat carried out by outside air leaking in through gaps. ACH50 is the blower-door test result: how many times an hour the house\'s air is replaced when a fan pulls it to a set pressure.'],
    [/^(switching hour by hour|smart switching|switching|weekly heating cost, with smart switching)$/i, 'Using whichever system is cheaper each hour: the heat pump when it is warmer than the crossover temperature, the gas boiler when it is colder.'],
    [/^gas boiler only$|^gas only$/i, 'The cost if the gas boiler did all the heating.'],
    [/^heat pump only$|^hp only$/i, 'The cost if the heat pump did all the heating, with the boiler only covering hours when the heat pump can\'t keep up.'],
    [/^total charges/i, 'Your bill\'s total current charges for that fuel, not including any past balance.'],
    [/^customer charge/i, 'A fixed monthly fee you pay no matter how much you use, so it doesn\'t change which system is cheaper to run.'],
    [/^usage \(/i, 'How much energy the bill charged for: kilowatt-hours (kWh) of electricity or therms of gas.'],
    [/^heat needed$/i, 'Total heat the house needed over the period, in million Btu (MMBtu), from your house model and the weather.'],
    [/^peak load$/i, 'The most heat needed in any single hour.'],
    [/heat pump short of load|short of load/i, 'Hours when the house needed more heat than the heat pump can make, so the boiler had to help.'],
    [/^windows \(% of floor/i, 'Total window area as a share of floor area. About 15% is typical.'],
    [/^indoor heat gains/i, 'Heat from people, lights and appliances, in Btu per hour. About 1,500 is typical for a family home.'],
    [/^wall construction/i, 'How the outside walls are built. 2x6 walls hold thicker insulation than 2x4, and foam board on the outside stops heat leaking through the wood studs. "Typical for the era" uses what was common when the house was built. The U-value in brackets is heat lost per square foot per °F; lower is better.'],
    [/^windows$/i, 'The kind of windows the house has. A single pane of glass loses about twice the heat of the same window with a storm window, and five to six times a new ENERGY STAR window. "Typical for the era" uses what was common when the house was built. The U-value in brackets is heat lost per square foot per °F; lower is better.'],
    [/^adults$/i, 'Grown-ups living in the house. Each gives off about 230 Btu/h of body heat when awake and about 160 asleep, a little like a 60-watt heater.'],
    [/^children$/i, 'Kids living in the house. A child gives off about three-quarters of an adult\'s body heat. Assumed at school 8 AM–3 PM on weekdays.'],
    [/^adults working from home/i, 'Adults who are home during the workday. Others are assumed away 8 AM–5 PM on weekdays, so the house gets less body heat then.'],
    [/^house settings$/i, 'Your house model: how much heat the house needs as the weather changes. Get it from Emporia data (option A) or the house\'s details (option B).'],
    [/^heated floor area/i, 'Finished, heated floor space above ground, in square feet.']
  ];
  const find = t => { const s = t.replace(/\s+/g, ' ').trim(); if (!s || s.length > 60) return null; for (const [re, tip] of TIPS) if (re.test(s)) return tip; return null; };
  const box = document.createElement('div'); box.id = 'hs-tip'; box.setAttribute('role', 'tooltip'); document.body.appendChild(box);
  let cur = null;
  function show(el) {
    cur = el; box.textContent = el.dataset.tip; box.style.display = 'block';
    const r = el.getBoundingClientRect(), bw = Math.min(300, innerWidth - 16); box.style.maxWidth = bw + 'px';
    let x = Math.min(Math.max(8, r.left), innerWidth - box.offsetWidth - 8), y = r.bottom + 6;
    if (y + box.offsetHeight > innerHeight - 8) y = r.top - box.offsetHeight - 6;
    box.style.left = x + scrollX + 'px'; box.style.top = y + scrollY + 'px';
  }
  function hide() { cur = null; box.style.display = 'none'; }
  function tipify() {
    // labels: attach to an ⓘ marker after the label's own text, so tapping doesn't interfere with the input
    for (const lab of document.querySelectorAll('label:not([data-tipped])')) {
      lab.dataset.tipped = 1;
      const tn = [...lab.childNodes].find(n => n.nodeType === 3 && n.textContent.trim()); if (!tn) continue;
      const tip = find(tn.textContent); if (!tip) continue;
      const m = document.createElement('span'); m.className = 'tipi'; m.textContent = 'ⓘ'; m.tabIndex = 0; m.dataset.tip = tip; m.setAttribute('aria-label', 'What is this?');
      const w = document.createElement('span'); w.className = 'lt'; tn.replaceWith(w); w.append(tn, m);
    }
    for (const el of document.querySelectorAll('.kv span, .kv b.wrap, .res span, .sum span, .wk small:first-child, th, .bres span, .legend span')) {
      if (el.dataset.tip || el.dataset.tipped) continue; el.dataset.tipped = 1;
      const tip = find(el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild.textContent : el.textContent);
      if (tip) { el.dataset.tip = tip; el.classList.add('tipt'); el.tabIndex = 0; }
    }
  }
  const hover = matchMedia('(hover: hover)').matches;
  document.addEventListener('mouseover', e => { if (!hover) return; const t = e.target.closest('[data-tip]'); if (t && t !== cur) show(t); else if (!t && cur) hide(); });
  document.addEventListener('click', e => { const t = e.target.closest('[data-tip]'); if (t) { e.preventDefault(); cur === t ? hide() : show(t); } else if (cur) hide(); });
  document.addEventListener('focusin', e => { const t = e.target.closest('[data-tip]'); if (t) show(t); });
  document.addEventListener('focusout', hide); addEventListener('scroll', () => cur && show(cur), { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
  let q = 0; new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; tipify(); }); }).observe(document.body, { childList: true, subtree: true });
  tipify();
})();
