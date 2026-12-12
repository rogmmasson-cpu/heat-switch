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
  // House heat-loss estimator. U-values are whole-assembly (framing included), Btu/h·ft²·°F.
  // Era defaults: typical construction of the period in cold climates (ENERGY STAR/DOE typical-home assumptions,
  // utility audit tables by year built). ACH50 (air changes per hour at 50 Pa) follows the LBNL Residential
  // Diagnostics Database finding that older, smaller homes leak more; retrofits cut leakage about 20–30%.
  eras: {
    pre1940: { n: 'Before 1940', wall: 0.25, ceil: 0.08, win: 0.55, ach50: 18 },  // uninsulated plaster walls, some attic insulation, single + storm windows
    '1940':  { n: '1940–1969', wall: 0.16, ceil: 0.07, win: 0.50, ach50: 12 },    // thin or no wall batts, ~R-13 attic, single + storm
    '1970':  { n: '1970–1989', wall: 0.10, ceil: 0.05, win: 0.50, ach50: 9 },     // R-11 walls, R-19 attic, early double-pane
    '1990':  { n: '1990–2011', wall: 0.085, ceil: 0.035, win: 0.40, ach50: 6 },   // R-13 walls, R-30 attic
    '2012':  { n: '2012 or later', wall: 0.06, ceil: 0.026, win: 0.30, ach50: 3 } // IECC 2012+ in MA: R-20 walls, R-49 attic, U-0.30 windows, 3 ACH50 tested
  },
  upgrades: { wall: 0.083, ceil: 0.026, win: 0.30, air: 0.75 },
  // Windows: whole-window U-values (glass + frame), Btu/h·ft²·°F, NFRC basis.
  windows: {
    era:     { n: 'Typical for the era', u: null },
    single:  { n: 'Original single-pane, no storm windows', u: 1.0 },
    storm:   { n: 'Original single-pane with storm windows', u: 0.5 },
    dblal:   { n: 'Older double-pane, aluminum frame', u: 0.65 },
    dbl:     { n: 'Older double-pane, wood or vinyl (clear glass)', u: 0.5 },
    repl:    { n: 'Replacement double-pane low-E (2000s–2010s)', u: 0.3 },
    estar:   { n: 'New ENERGY STAR, northern zone', u: 0.22 },
    triple:  { n: 'New triple-pane', u: 0.17 }
  },
  // Wall assemblies: whole-wall U-values (framing, sheathing, drywall and air films included), Btu/h·ft²·°F.
  walls: {
    era:      { n: 'Typical for the era', u: null },
    open2x4:  { n: '2x4, no insulation (or balloon frame)', u: 0.24 },
    batt2x4:  { n: '2x4 with fiberglass batts (R-11/R-13)', u: 0.095 },
    dense2x4: { n: '2x4 with dense-pack cellulose', u: 0.083 },
    batt2x6:  { n: '2x6 with batts (R-19/R-21)', u: 0.062 },
    foam2x4:  { n: '2x4 batts + 1" exterior foam (R-13 + R-5)', u: 0.059 },
    foam2x6:  { n: '2x6 batts + 1" exterior foam (R-21 + R-5)', u: 0.045 },
    high:     { n: 'Double-stud, SIP or thick exterior foam (R-30+)', u: 0.029 },
    brick:    { n: 'Solid brick or masonry, no insulation', u: 0.35 }
  },
  // Style geometry: stories (footprint = area / s), effective exterior wall height (ft of perimeter), roof/ceiling area per ft² of footprint,
  // perimeter multiplier for extra corners, N factor to convert ACH50 to average natural air changes (taller houses leak more by stack effect).
  styles: {
    ranch:     { n: 'Ranch', s: 1.0, h: 8.5, roof: 1.0, per: 1.0, N: 20 },
    cape:      { n: 'Cape', s: 1.6, h: 11.5, roof: 1.25, per: 1.0, N: 18 },
    colonial:  { n: 'Colonial', s: 2.0, h: 17, roof: 1.0, per: 1.0, N: 17 },
    split:     { n: 'Split-level', s: 1.5, h: 13, roof: 1.05, per: 1.08, N: 18 },
    victorian: { n: 'Victorian / complex', s: 2.2, h: 20, roof: 1.15, per: 1.18, N: 16 }
  },
  foundations: { bsmt: { n: 'Unheated basement', perFt2: 0.05 }, hbsmt: { n: 'Heated basement', perFt: 1.0, vol: 7 }, slab: { n: 'Slab on grade', perFt: 0.6 }, crawl: { n: 'Vented crawlspace', perFt2: 0.12 } },
  // Backup / alternative heat sources. btu = heat content per unit; eff = typical seasonal efficiency; price = MA default.
  // Oil and propane prices: MA DOER weekly dealer survey (Nov 2026). Wood: air-dried mixed hardwood, ~22 MMBtu per full cord.
  fuels: {
    gas:     { n: 'gas boiler', N: 'Gas boiler', s: 'gas', S: 'Gas', unit: 'therm', units: 'therms', btu: 100000, eff: 82, price: null, run: 'Run the gas boiler' },
    oil:     { n: 'oil burner', N: 'Oil burner', s: 'oil', S: 'Oil', unit: 'gallon', units: 'gallons', btu: 138500, eff: 83, price: 5.66, run: 'Run the oil burner' },
    propane: { n: 'propane boiler', N: 'Propane boiler', s: 'propane', S: 'Propane', unit: 'gallon', units: 'gallons', btu: 91500, eff: 85, price: 3.99, run: 'Run the propane boiler' },
    wood:    { n: 'wood stove', N: 'Wood stove', s: 'wood', S: 'Wood', unit: 'cord', units: 'cords', btu: 22000000, eff: 70, price: 375, run: 'Use the wood stove' },
    resist:  { n: 'electric baseboard', N: 'Electric baseboard', s: 'baseboard', S: 'Baseboard', unit: 'kWh', units: 'kWh', btu: 3412, eff: 100, price: null, run: 'Run the baseboard heat' }
  },
  // Body heat (sensible) per person, Btu/h. Awake: Manual J's 230 per person. Asleep: about 70% of that (metabolic rate drops in sleep).
  // Children: 75% of an adult (ASHRAE occupant tables). Schedule: asleep 10 PM–6 AM; weekdays adults who work away are out 8 AM–5 PM,
  // children are at school 8 AM–3 PM; weekends everyone is home 80% of waking hours.
  people: { awake: 230, asleep: 160, child: 0.75, weekendHome: 0.8 },
  // Public defaults. A household profile (JSON) overrides these.
  defaults: {
    zip:'', tman:'', eutil:'ma-es-e', gutil:'nstar', hprate:true, eprice:'', gprice:'',
    model:'fuj-24', c5:'', c17:'', c47:'', q5:'', q17:'', q47:'', cm5:'', cm17:'', cm47:'', qm5:'', qm17:'', qm47:'',
    derate:0, defrost:8, eff:85, dload:'', dtemp:9, tbal:62, tin:68, fitcut:50, tday:'', tnight:'', nfrom:22, nto:6, hstyle:'cape', hsqft:'', hwall:'era', hwint:'era', hera:'1940', hfound:'bsmt', huwall:false, huattic:false, huwin:false, huair:false, hwin:15, hgain:1500, occA:0, occC:0, occW:0, fuel:'gas', fprice:'',
    calendar:[], models:[]
  }
};
