// Built-in reference data. Rates: DOER/DPU "Guide to household heating costs in Massachusetts", winter 2026-27
// (gas as of Dec 1, 2026; electric Basic Service through Jan 31, 2027, delivery through Dec 31, 2026).
// Electric per-kWh = supply + delivery; gas per-therm = supply (GAF) + delivery. Customer charges excluded.
window.HS_DATA = {
  asOf: '2026-12-01',
  elec: [
    {id:'ma-es-e', n:'Eversource East (NSTAR)', std:0.35224, hp:0.32813, m:/nstar|boston edison|commonwealth elec|cambridge elec/i},
    {id:'ma-es-w', n:'Eversource West (WMECo)', std:0.33835, hp:0.26741, m:/western mass/i},
    {id:'ma-ng',   n:'National Grid (Mass. Electric)', std:0.40014, hp:0.35713, m:/massachusetts electric|national grid|nantucket/i},
    {id:'ma-un',   n:'Unitil (Fitchburg)', std:0.46719, hp:0.37208, m:/fitchburg|unitil/i},
    {id:'other',   n:'Other / my own rate', std:null, hp:null}
  ],
  gas: [
    {id:'nstar',  n:'NSTAR Gas (Eversource East)', p:2.6821},
    {id:'egma',   n:'Eversource Gas of Massachusetts', p:2.4726},
    {id:'ngb',    n:'National Grid (Boston Gas)', p:2.5563},
    {id:'ngc',    n:'National Grid (Colonial Gas)', p:2.3793},
    {id:'berk',   n:'Berkshire Gas', p:2.3782},
    {id:'libb',   n:'Liberty – Blackstone', p:2.9261},
    {id:'libf',   n:'Liberty – Fall River/N. Attleboro', p:2.6308},
    {id:'unitil', n:'Unitil gas', p:3.7419},
    {id:'other',  n:'Other / my own rate', p:null}
  ],
  // Known MA rate-change dates (values are entered when utilities publish them).
  rateDates: [
    {d:'01-01', what:'Electric delivery rates reset'},
    {d:'02-01', what:'Electric Basic Service (supply) resets'},
    {d:'05-01', what:'Winter heat pump rate ends; gas moves to summer supply rate'},
    {d:'11-01', what:'Winter heat pump rate starts; gas winter supply rate'}
  ],
  // Heat pump library. Points at 5, 17, 47 °F. c = COP at max (or rated) capacity, q = max capacity (Btu/h).
  // cmin/qmin = COP and capacity at minimum modulation, where published (NEEP). null = not published/unknown.
  models: [
    {id:'fuj-24', n:'Fujitsu AOU24RLXFZH (multi-zone 24k)', c:[2.09,2.60,4.04], q:[25000,26400,null], cmin:[null,null,null], qmin:[null,null,null],
     s:'COP: NEEP via Vermont DPS 2017 (47/17 °F rated, 5 °F max capacity). Capacity: Fujitsu catalog, non-ducted 9+7+7.'},
    {id:'mitsu-puz42', n:'Mitsubishi PUZ-HA42NKA1 + PVA-A42AA7 (ducted Hyper-Heat)', c:[2.05,2.12,3.08], q:[48000,48000,48000], cmin:[1.71,2.18,null], qmin:[10400,13700,null],
     s:'NEEP listing: COP at max and min capacity.'},
    {id:'fuj-12', n:'Fujitsu AOU12RLS3H (XLTH 12k)', c:[2.15,3.18,4.64], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null],
     s:'NEEP via Vermont DPS 2017: 47/17 °F rated, 5 °F max capacity.'},
    {id:'fuj-15', n:'Fujitsu AOU15RLS3H (XLTH 15k)', c:[2.07,3.06,4.59], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null],
     s:'NEEP via Vermont DPS 2017: 47/17 °F rated, 5 °F max capacity.'},
    {id:'arc-35', n:'Arctic HP-035ZA/BE (air-to-water)', c:[2.31,2.74,4.02], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null], s:'ENERGY STAR ETA list; 105 °F water (110 °F at 5 °F).'},
    {id:'arc-50', n:'Arctic HP-050ZA/BE (air-to-water)', c:[2.29,2.74,3.91], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null], s:'ENERGY STAR ETA list; 105 °F water (110 °F at 5 °F).'},
    {id:'arc-60', n:'Arctic HP-060ZA/BE (air-to-water)', c:[2.15,2.70,3.89], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null], s:'ENERGY STAR ETA list; 105 °F water (110 °F at 5 °F).'},
    {id:'chil-34', n:'Chiltrix CX34 (air-to-water)', c:[1.98,2.43,3.48], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null], s:'ENERGY STAR ETA list; 105 °F water (110 °F at 5 °F).'},
    {id:'sp-48', n:'SpacePak LAHP48 (air-to-water)', c:[1.99,2.35,3.18], q:[null,null,null], cmin:[null,null,null], qmin:[null,null,null], s:'ENERGY STAR ETA list; 105 °F water (110 °F at 5 °F).'}
  ],
  // Public defaults. A household profile (JSON) overrides these.
  defaults: {
    zip:'', tman:'', eutil:'ma-es-e', gutil:'nstar', hprate:true, eprice:'', gprice:'',
    model:'fuj-24', c5:'', c17:'', c47:'', q5:'', q17:'', q47:'', cm5:'', cm17:'', cm47:'', qm5:'', qm17:'', qm47:'',
    derate:0, defrost:8, eff:85, dload:'', dtemp:9, tbal:62, tin:68, fitcut:50, tday:'', tnight:'', nfrom:22, nto:6,
    calendar:[], models:[]
  }
};
