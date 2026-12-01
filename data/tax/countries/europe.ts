import type { CountryCode } from '@/types/city';
import type { Bracket, CountryRule } from '@/data/tax/types';
import { progressive, interpolate, pos, married, withKids } from '@/data/tax/helpers';

export const EUROPE_RULES = {
  // ── NETHERLANDS ─────────────────────────────────────────────────────────
  NL: {
    meta: {
      code: 'NL',
      name: 'Netherlands',
      currency: 'EUR',
      notes: [
        'Box 1 2026: 35.75% / 37.56% / 49.50%.',
        'General tax credit & labour tax credit with phase-outs.',
      ],
    },
    compute: (g, ctx) => {
      let taxable = g;
      let perkApplied = false;
      if (ctx.perk) {
        const exempt = Math.min(g, 262000) * 0.3;
        if (g - exempt >= 48013) {
          taxable = g - exempt;
          perkApplied = true;
        }
      }
      const gross = progressive(taxable, [
        [38883, 0.3575],
        [78426, 0.3756],
        [Infinity, 0.495],
      ]);
      const nationalInsurance = Math.min(taxable, 38883) * 0.2765;
      const ahk = taxable <= 29736 ? 3115 : pos(3115 - 0.06398 * (taxable - 29736));
      const ak =
        taxable <= 45592
          ? Math.min(5685, taxable * 0.1247)
          : pos(5685 - 0.0651 * (taxable - 45592));
      const total = pos(gross - ahk - ak);
      const ni = Math.min(nationalInsurance, total);
      return {
        perkApplied,
        lines: [
          { label: 'Income tax (after credits)', amount: total - ni, kind: 'income_tax' },
          { label: 'National insurance (AOW/Anw/Wlz)', amount: ni, kind: 'social_security' },
        ],
      };
    },
  },

  // ── UNITED KINGDOM ──────────────────────────────────────────────────────
  GB: {
    meta: {
      code: 'GB',
      name: 'United Kingdom',
      currency: 'GBP',
      notes: [
        '2026/27 England rates; personal allowance tapers above £100k.',
        'Class 1 NI: 8% to £50,270, 2% above.',
      ],
    },
    compute: (g) => {
      const pa = g > 100000 ? pos(12570 - (g - 100000) / 2) : 12570;
      const it = progressive(pos(g - pa), [
        [37700, 0.2],
        [125140, 0.4],
        [Infinity, 0.45],
      ]);
      const ni = pos(Math.min(g, 50270) - 12570) * 0.08 + pos(g - 50270) * 0.02;
      return {
        lines: [
          { label: 'Income tax', amount: it, kind: 'income_tax' },
          { label: 'National Insurance', amount: ni, kind: 'social_security' },
        ],
      };
    },
  },

  // ── IRELAND ─────────────────────────────────────────────────────────────
  IE: {
    meta: {
      code: 'IE',
      name: 'Ireland',
      currency: 'EUR',
      notes: ['20% / 40% with €44k band (single) or €53k (married).', 'USC 0.5–8% and PRSI 4.2%.'],
    },
    compute: (g, ctx) => {
      const band = married(ctx.household) ? 53000 : 44000;
      const credits = married(ctx.household) ? 6000 : 4000;
      let exempt = 0;
      let perkApplied = false;
      if (ctx.perk && g >= 100000) {
        exempt = 0.3 * (Math.min(g, 1000000) - 100000);
        perkApplied = true;
      }
      const it = pos(
        progressive(g - exempt, [
          [band, 0.2],
          [Infinity, 0.4],
        ]) - credits
      );
      const usc = progressive(g, [
        [12012, 0.005],
        [28700, 0.02],
        [70044, 0.03],
        [Infinity, 0.08],
      ]);
      return {
        perkApplied,
        lines: [
          { label: 'Income tax (PAYE)', amount: it, kind: 'income_tax' },
          { label: 'Universal Social Charge', amount: usc, kind: 'surcharge' },
          { label: 'PRSI', amount: g * 0.042, kind: 'social_security' },
        ],
      };
    },
  },

  // ── FRANCE ──────────────────────────────────────────────────────────────
  FR: {
    meta: {
      code: 'FR',
      name: 'France',
      currency: 'EUR',
      notes: ['Cadre social charges ≈22% up to 4× PASS.', 'Barème 0–45% with quotient familial.'],
    },
    compute: (g, ctx) => {
      const PASS = 48060;
      const social = 0.22 * Math.min(g, 4 * PASS) + 0.097 * pos(g - 4 * PASS);
      let base = g - social + 0.029 * 0.9825 * g;
      let perkApplied = false;
      if (ctx.perk) {
        base *= 0.7;
        perkApplied = true;
      }
      const taxable = base - Math.min(14426, 0.1 * base);
      const B: Bracket[] = [
        [11600, 0],
        [29579, 0.11],
        [84577, 0.3],
        [181917, 0.41],
        [Infinity, 0.45],
      ];
      const parts = ctx.household === 'single' ? 1 : ctx.household === 'married' ? 2 : 3;
      let ir = progressive(taxable / parts, B) * parts;
      if (withKids(ctx.household)) ir = Math.max(ir, progressive(taxable / 2, B) * 2 - 2 * 1807);
      return {
        perkApplied,
        lines: [
          { label: 'Impôt sur le revenu', amount: ir, kind: 'income_tax' },
          { label: 'Social charges & CSG/CRDS', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── BELGIUM ─────────────────────────────────────────────────────────────
  BE: {
    meta: {
      code: 'BE',
      name: 'Belgium',
      currency: 'EUR',
      notes: ['Federal 25–50%, ~7% municipal surcharge.', 'Employee social security 13.07%.'],
    },
    compute: (g, ctx) => {
      let exempt = 0;
      let perkApplied = false;
      if (ctx.perk && g >= 70000) {
        exempt = 0.35 * g;
        perkApplied = true;
      }
      const ssBase = perkApplied ? g - Math.min(0.3 * g, 90000) : g;
      const ss = 0.1307 * ssBase;
      const taxableGross = g - exempt;
      const net = taxableGross - Math.min(ss, taxableGross);
      const taxable = net - Math.min(0.3 * net, 6070);
      const B: Bracket[] = [
        [16720, 0.25],
        [29510, 0.4],
        [51070, 0.45],
        [Infinity, 0.5],
      ];
      const taxFree = 11180 + (withKids(ctx.household) ? 5150 : 0);
      const taxOn = (inc: number, tf: number) => pos(progressive(inc, B) - progressive(tf, B));
      let fed: number;
      if (married(ctx.household)) {
        const q = Math.min(0.3 * taxable, 13460);
        fed = taxOn(taxable - q, taxFree) + taxOn(q, 11180);
      } else {
        fed = taxOn(taxable, taxFree);
      }
      const specialSS = Math.min(731.28, pos(g - 18592) * 0.011);
      return {
        perkApplied,
        lines: [
          { label: 'Federal income tax', amount: fed, kind: 'income_tax' },
          { label: 'Municipal surcharge (~7%)', amount: fed * 0.07, kind: 'surcharge' },
          { label: 'Social security (RSZ/ONSS)', amount: ss + specialSS, kind: 'social_security' },
        ],
      };
    },
  },

  // ── LUXEMBOURG ──────────────────────────────────────────────────────────
  LU: {
    meta: {
      code: 'LU',
      name: 'Luxembourg',
      currency: 'EUR',
      notes: [
        'Tax class 1 or class 2 (married); 0–42% + 7/9% surcharge.',
        'Social security ~12.45%.',
      ],
    },
    compute: (g, ctx) => {
      const minWage = 2704 * 12;
      const capped = Math.min(g, 5 * minWage);
      const ss = capped * (0.08 + 0.0305) + pos(g - minWage / 4) * 0.014;
      let exempt = 0;
      let perkApplied = false;
      if (ctx.perk && g >= 75000) {
        exempt = 0.5 * Math.min(g, 400000);
        perkApplied = true;
      }
      const taxable = pos(g - exempt - ss - 540 - 480);
      const B: Bracket[] = [
        [13230, 0],
        [15435, 0.08],
        [17640, 0.09],
        [19845, 0.1],
        [22050, 0.11],
        [24255, 0.12],
        [26550, 0.14],
        [28845, 0.16],
        [31140, 0.18],
        [33435, 0.2],
        [35730, 0.22],
        [38025, 0.24],
        [40320, 0.26],
        [42615, 0.28],
        [44910, 0.3],
        [47205, 0.32],
        [49500, 0.34],
        [51795, 0.36],
        [54090, 0.38],
        [117450, 0.39],
        [176160, 0.4],
        [234870, 0.41],
        [Infinity, 0.42],
      ];
      const tax = married(ctx.household)
        ? 2 * progressive(taxable / 2, B)
        : progressive(taxable, B);
      const surchargeThreshold = married(ctx.household) ? 300000 : 150000;
      return {
        perkApplied,
        lines: [
          { label: 'Income tax', amount: tax, kind: 'income_tax' },
          {
            label: 'Employment fund surcharge',
            amount: tax * (taxable > surchargeThreshold ? 0.09 : 0.07),
            kind: 'surcharge',
          },
          { label: 'Social security (CNS/CNAP)', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── GERMANY ─────────────────────────────────────────────────────────────
  DE: {
    meta: {
      code: 'DE',
      name: 'Germany',
      currency: 'EUR',
      notes: [
        '§32a EStG 2026 formula, splitting for married.',
        'Social security with 2026 contribution ceilings.',
      ],
    },
    compute: (g, ctx) => {
      const capRV = 101400,
        capKV = 69750;
      const pension = Math.min(g, capRV) * 0.093;
      const unemployment = Math.min(g, capRV) * 0.013;
      const health = Math.min(g, capKV) * 0.0875;
      const care = Math.min(g, capKV) * (withKids(ctx.household) ? 0.018 : 0.024);
      const zvE = pos(g - 1230 - 36 - pension - health * 0.96 - care);
      const est = (x: number) => {
        x = Math.floor(x);
        if (x <= 12348) return 0;
        if (x <= 17799) {
          const y = (x - 12348) / 10000;
          return (914.51 * y + 1400) * y;
        }
        if (x <= 69878) {
          const z = (x - 17799) / 10000;
          return (173.1 * z + 2397) * z + 1034.87;
        }
        if (x <= 277825) return 0.42 * x - 11135.63;
        return 0.45 * x - 19470.38;
      };
      const tax = married(ctx.household) ? 2 * est(zvE / 2) : est(zvE);
      const soliFree = married(ctx.household) ? 40700 : 20350;
      const soli = tax > soliFree ? Math.min(0.055 * tax, 0.119 * (tax - soliFree)) : 0;
      return {
        lines: [
          { label: 'Einkommensteuer', amount: tax, kind: 'income_tax' },
          { label: 'Solidarity surcharge', amount: soli, kind: 'surcharge' },
          {
            label: 'Pension & unemployment insurance',
            amount: pension + unemployment,
            kind: 'social_security',
          },
          { label: 'Health & care insurance', amount: health + care, kind: 'social_security' },
        ],
      };
    },
  },

  // ── SWITZERLAND ─────────────────────────────────────────────────────────
  CH: {
    meta: {
      code: 'CH',
      name: 'Switzerland',
      currency: 'CHF',
      notes: [
        'Federal + cantonal + communal tax (Zurich / Geneva).',
        'AHV/IV/EO, ALV, BVG (~6% coordinated).',
      ],
    },
    compute: (g, ctx) => {
      const ahv = g * 0.053;
      const alv = Math.min(g, 148200) * 0.011;
      const bvg = pos(Math.min(g, 300000) - 26460) * 0.06;
      const other = Math.min(g, 148200) * 0.017;
      const social = ahv + alv + bvg + other;
      const taxable = pos(g - social - 6000);
      const curve: Record<string, readonly (readonly [number, number])[]> = {
        ZH: [
          [30000, 0.035],
          [50000, 0.065],
          [80000, 0.1],
          [100000, 0.122],
          [150000, 0.165],
          [200000, 0.195],
          [300000, 0.235],
          [500000, 0.275],
          [1000000, 0.31],
        ],
        GE: [
          [30000, 0.04],
          [50000, 0.09],
          [80000, 0.14],
          [100000, 0.165],
          [150000, 0.215],
          [200000, 0.25],
          [300000, 0.29],
          [500000, 0.33],
          [1000000, 0.36],
        ],
      };
      const hhFactor = ctx.household === 'single' ? 1 : ctx.household === 'married' ? 0.78 : 0.66;
      const rate = interpolate(taxable, curve[ctx.region ?? 'ZH'] ?? curve.ZH) * hhFactor;
      return {
        lines: [
          { label: 'Federal, cantonal & communal tax', amount: taxable * rate, kind: 'income_tax' },
          { label: 'AHV/IV/EO & unemployment', amount: ahv + alv, kind: 'social_security' },
          { label: 'Pension fund (BVG) & insurance', amount: bvg + other, kind: 'social_security' },
        ],
      };
    },
  },

  // ── AUSTRIA ─────────────────────────────────────────────────────────────
  AT: {
    meta: {
      code: 'AT',
      name: 'Austria',
      currency: 'EUR',
      notes: ['14 instalments; 13th/14th taxed at 6%.', '2026 tariff 0–55%, SV ~18.1% capped.'],
    },
    compute: (g, ctx) => {
      const regular = (g * 12) / 14;
      const special = (g * 2) / 14;
      const ssReg = Math.min(regular, 6930 * 12) * 0.1812;
      const ssSpec = Math.min(special, 6930 * 2) * 0.1712;
      const B: Bracket[] = [
        [13539, 0],
        [21992, 0.2],
        [36458, 0.3],
        [70365, 0.4],
        [104859, 0.48],
        [1000000, 0.5],
        [Infinity, 0.55],
      ];
      const credits = 487 + (withKids(ctx.household) ? 2 * 2000 + 700 : 0);
      const taxReg = pos(progressive(regular - ssReg - 132, B) - credits);
      const taxSpec = progressive(special - ssSpec, [
        [620, 0],
        [25000, 0.06],
        [50000, 0.27],
        [83333, 0.3575],
        [Infinity, 0.5],
      ]);
      return {
        lines: [
          { label: 'Lohnsteuer (regular)', amount: taxReg, kind: 'income_tax' },
          { label: 'Lohnsteuer (13th/14th salary)', amount: taxSpec, kind: 'income_tax' },
          { label: 'Social insurance', amount: ssReg + ssSpec, kind: 'social_security' },
        ],
      };
    },
  },

  // ── SWEDEN ──────────────────────────────────────────────────────────────
  SE: {
    meta: {
      code: 'SE',
      name: 'Sweden',
      currency: 'SEK',
      notes: [
        'Municipal tax ~30%, 20% state tax above SEK 643,000.',
        'Earned income tax credit (jobbskatteavdrag).',
      ],
    },
    compute: (g, ctx) => {
      let income = g;
      let perkApplied = false;
      if (ctx.perk && g >= 118400 * 12) {
        income = g * 0.75;
        perkApplied = true;
      }
      const ga = Math.max(17400, Math.min(46000, 46000 - 0.1 * (income - 300000)));
      const taxable = pos(income - ga);
      const municipal = taxable * 0.3;
      const state = pos(taxable - 643000) * 0.2;
      const jsa = Math.min(0.09 * income, 48000);
      return {
        perkApplied,
        lines: [
          {
            label: 'Municipal & regional tax (after credit)',
            amount: pos(municipal - jsa) + income * 0.0025,
            kind: 'income_tax',
          },
          { label: 'State income tax', amount: state, kind: 'income_tax' },
        ],
      };
    },
  },

  // ── DENMARK ─────────────────────────────────────────────────────────────
  DK: {
    meta: {
      code: 'DK',
      name: 'Denmark',
      currency: 'DKK',
      notes: ['2026 reform brackets + municipal tax 23.39% + AM-bidrag 8%.'],
    },
    compute: (g, ctx) => {
      const am = g * 0.08;
      if (ctx.perk && g >= 80500 * 12) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'Researcher scheme flat tax (27%)',
              amount: (g - am) * 0.27,
              kind: 'income_tax',
            },
            {
              label: 'AM-bidrag (labour market contribution)',
              amount: am,
              kind: 'social_security',
            },
          ],
        };
      }
      const personal = g - am;
      const pf = 54100 * (married(ctx.household) ? 2 : 1);
      const employmentDeduction = Math.min(0.1275 * g, 63300);
      const municipal = pos(personal - employmentDeduction - pf) * 0.2339;
      const bund = pos(personal - pf) * 0.1201;
      const state =
        pos(personal - 641200) * 0.075 +
        pos(personal - 777900) * 0.075 +
        pos(personal - 2592700) * 0.05;
      return {
        lines: [
          { label: 'Municipal tax (Copenhagen)', amount: municipal, kind: 'income_tax' },
          { label: 'State tax (bund/mellem/top)', amount: bund + state, kind: 'income_tax' },
          { label: 'AM-bidrag (labour market contribution)', amount: am, kind: 'social_security' },
        ],
      };
    },
  },

  // ── NORWAY ──────────────────────────────────────────────────────────────
  NO: {
    meta: {
      code: 'NO',
      name: 'Norway',
      currency: 'NOK',
      notes: ['22% general income tax + bracket tax (trinnskatt) + 7.6% trygdeavgift.'],
    },
    compute: (g) => {
      const general = pos(g - Math.min(0.46 * g, 95700) - 114540) * 0.22;
      const trinn = progressive(g, [
        [226100, 0],
        [318300, 0.017],
        [725050, 0.04],
        [980100, 0.137],
        [1467200, 0.167],
        [Infinity, 0.177],
      ]);
      return {
        lines: [
          { label: 'General income tax (22%)', amount: general, kind: 'income_tax' },
          { label: 'Bracket tax (trinnskatt)', amount: trinn, kind: 'income_tax' },
          {
            label: 'National insurance (trygdeavgift)',
            amount: g * 0.076,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── FINLAND ─────────────────────────────────────────────────────────────
  FI: {
    meta: {
      code: 'FI',
      name: 'Finland',
      currency: 'EUR',
      notes: ['Progressive state tax + Helsinki municipal tax 5.3% + ~9.5% social insurance.'],
    },
    compute: (g, ctx) => {
      const social = g * (0.073 + 0.0089 + 0.0128);
      if (ctx.perk && g >= 5800 * 12) {
        return {
          perkApplied: true,
          lines: [
            { label: 'Key employee source tax (25%)', amount: g * 0.25, kind: 'income_tax' },
            {
              label: 'Pension & unemployment insurance',
              amount: g * (0.073 + 0.0089),
              kind: 'social_security',
            },
          ],
        };
      }
      const taxable = pos(g - social - 750);
      const state = progressive(taxable, [
        [22000, 0.1264],
        [32600, 0.19],
        [54200, 0.3025],
        [90000, 0.3325],
        [150000, 0.4125],
        [Infinity, 0.4425],
      ]);
      const workCredit = pos(2140 - 0.0253 * pos(g - 33000));
      const municipal = taxable * 0.053;
      const yle = Math.min(163, pos(g - 15150) * 0.025);
      return {
        lines: [
          {
            label: 'State income tax (after credit)',
            amount: pos(state - workCredit),
            kind: 'income_tax',
          },
          { label: 'Municipal tax & Yle tax', amount: municipal + yle, kind: 'income_tax' },
          { label: 'Pension, unemployment & health', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── SPAIN ───────────────────────────────────────────────────────────────
  ES: {
    meta: {
      code: 'ES',
      name: 'Spain',
      currency: 'EUR',
      notes: ['IRPF state + regional scale (MD/CT/VC) + 6.5% Seguridad Social capped.'],
    },
    compute: (g, ctx) => {
      const ss = Math.min(g, 61214) * 0.065;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'Beckham Law flat tax (24%)',
              amount: Math.min(g, 600000) * 0.24 + pos(g - 600000) * 0.47,
              kind: 'income_tax',
            },
            { label: 'Seguridad Social', amount: ss, kind: 'social_security' },
          ],
        };
      }
      const STATE: Bracket[] = [
        [12450, 0.095],
        [20200, 0.12],
        [35200, 0.15],
        [60000, 0.185],
        [300000, 0.225],
        [Infinity, 0.245],
      ];
      const REGION: Record<string, Bracket[]> = {
        MD: [
          [13362, 0.085],
          [19005, 0.107],
          [35426, 0.128],
          [57320, 0.174],
          [Infinity, 0.205],
        ],
        CT: [
          [12450, 0.105],
          [17707, 0.12],
          [21000, 0.14],
          [33007, 0.15],
          [53407, 0.188],
          [90000, 0.215],
          [120000, 0.235],
          [175000, 0.245],
          [Infinity, 0.255],
        ],
        VC: [
          [12000, 0.09],
          [22000, 0.12],
          [32000, 0.15],
          [42000, 0.175],
          [52000, 0.2],
          [62000, 0.225],
          [72000, 0.25],
          [100000, 0.265],
          [150000, 0.275],
          [200000, 0.285],
          [Infinity, 0.295],
        ],
      };
      const regional = REGION[ctx.region ?? 'MD'] ?? REGION.MD;
      const base = pos(g - ss - 2000 - (married(ctx.household) ? 3400 : 0));
      const minimum = 5550 + (withKids(ctx.household) ? 2400 + 2700 : 0);
      const stateTax = pos(progressive(base, STATE) - progressive(minimum, STATE));
      const regionTax = pos(progressive(base, regional) - progressive(minimum, regional));
      return {
        lines: [
          { label: 'IRPF (state)', amount: stateTax, kind: 'income_tax' },
          { label: 'IRPF (regional)', amount: regionTax, kind: 'income_tax' },
          { label: 'Seguridad Social', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PORTUGAL ────────────────────────────────────────────────────────────
  PT: {
    meta: {
      code: 'PT',
      name: 'Portugal',
      currency: 'EUR',
      notes: ['2026 IRS 12.5–48% + solidarity surcharge + 11% Segurança Social.'],
    },
    compute: (g, ctx) => {
      const ss = g * 0.11;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            { label: 'IFICI flat IRS (20%)', amount: g * 0.2, kind: 'income_tax' },
            { label: 'Segurança Social', amount: ss, kind: 'social_security' },
          ],
        };
      }
      const taxable = pos(g - Math.max(4600, ss));
      const B: Bracket[] = [
        [8342, 0.125],
        [12587, 0.157],
        [17838, 0.212],
        [23089, 0.241],
        [29397, 0.311],
        [43090, 0.349],
        [46566, 0.431],
        [86634, 0.446],
        [Infinity, 0.48],
      ];
      let irs = married(ctx.household) ? 2 * progressive(taxable / 2, B) : progressive(taxable, B);
      if (withKids(ctx.household)) irs = pos(irs - 1200);
      const solidarity =
        pos(Math.min(taxable, 250000) - 80000) * 0.025 + pos(taxable - 250000) * 0.05;
      return {
        lines: [
          { label: 'IRS', amount: irs, kind: 'income_tax' },
          { label: 'Solidarity surcharge', amount: solidarity, kind: 'surcharge' },
          { label: 'Segurança Social', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ITALY ───────────────────────────────────────────────────────────────
  IT: {
    meta: {
      code: 'IT',
      name: 'Italy',
      currency: 'EUR',
      notes: ['IRPEF 23% / 33% / 43% + regional/municipal surcharges + INPS ~9.19%.'],
    },
    compute: (g, ctx) => {
      const capped = Math.min(g, 122295);
      const inps = capped * 0.0919 + pos(capped - 55448) * 0.01;
      let taxable = g - inps;
      let perkApplied = false;
      if (ctx.perk) {
        const share = withKids(ctx.household) ? 0.4 : 0.5;
        const eligible = Math.min(taxable, 600000);
        taxable = eligible * share + (taxable - eligible);
        perkApplied = true;
      }
      const gross = progressive(taxable, [
        [28000, 0.23],
        [50000, 0.33],
        [Infinity, 0.43],
      ]);
      let detr = 0;
      if (taxable <= 15000) detr = 1955;
      else if (taxable <= 28000) detr = 1910 + (1190 * (28000 - taxable)) / 13000;
      else if (taxable <= 50000)
        detr = (1910 * (50000 - taxable)) / 22000 + (taxable > 25000 && taxable <= 35000 ? 65 : 0);
      if (taxable > 20000 && taxable <= 32000) detr += 1000;
      else if (taxable > 32000 && taxable < 40000) detr += (1000 * (40000 - taxable)) / 8000;
      if (married(ctx.household) && taxable < 80000) detr += 690;
      const irpef = pos(gross - detr);
      const surchargeRate = (ctx.region ?? 'MI') === 'RM' ? 0.036 : 0.023;
      return {
        perkApplied,
        lines: [
          { label: 'IRPEF (national)', amount: irpef, kind: 'income_tax' },
          {
            label: 'Regional & municipal surcharges',
            amount: taxable * surchargeRate,
            kind: 'surcharge',
          },
          { label: 'INPS contributions', amount: inps, kind: 'social_security' },
        ],
      };
    },
  },

  // ── GREECE ──────────────────────────────────────────────────────────────
  GR: {
    meta: {
      code: 'GR',
      name: 'Greece',
      currency: 'EUR',
      notes: ['2026 scale 9–44% + e-EFKA 13.37% capped.'],
    },
    compute: (g, ctx) => {
      const efka = Math.min(g, 7761.94 * 14) * 0.1337;
      let taxable = g - efka;
      let perkApplied = false;
      if (ctx.perk) {
        taxable *= 0.5;
        perkApplied = true;
      }
      const B: Bracket[] = [
        [10000, 0.09],
        [20000, withKids(ctx.household) ? 0.16 : 0.2],
        [30000, 0.26],
        [40000, 0.34],
        [60000, 0.39],
        [Infinity, 0.44],
      ];
      const baseCredit = withKids(ctx.household) ? 1120 : 777;
      const credit = pos(baseCredit - 0.02 * pos(taxable - 12000));
      return {
        perkApplied,
        lines: [
          {
            label: 'Income tax',
            amount: pos(progressive(taxable, B) - credit),
            kind: 'income_tax',
          },
          { label: 'e-EFKA contributions', amount: efka, kind: 'social_security' },
        ],
      };
    },
  },

  // ── POLAND ──────────────────────────────────────────────────────────────
  PL: {
    meta: {
      code: 'PL',
      name: 'Poland',
      currency: 'PLN',
      notes: ['Employment contract: 12% / 32% above PLN 120k + ZUS & NFZ.'],
    },
    compute: (g, ctx) => {
      const zus = Math.min(g, 282600) * 0.1126 + g * 0.0245;
      const health = (g - zus) * 0.09;
      const taxable = pos(g - zus - 3000);
      const B: Bracket[] = [
        [120000, 0.12],
        [Infinity, 0.32],
      ];
      let pit = married(ctx.household)
        ? 2 * pos(progressive(taxable / 2, B) - 3600)
        : pos(progressive(taxable, B) - 3600);
      if (withKids(ctx.household)) pit = pos(pit - 2224);
      return {
        lines: [
          { label: 'PIT', amount: pit, kind: 'income_tax' },
          { label: 'ZUS social insurance', amount: zus, kind: 'social_security' },
          { label: 'Health insurance (NFZ)', amount: health, kind: 'social_security' },
        ],
      };
    },
  },

  // ── CZECHIA ─────────────────────────────────────────────────────────────
  CZ: {
    meta: {
      code: 'CZ',
      name: 'Czechia',
      currency: 'CZK',
      notes: ['15% / 23% above 36× average wage + 7.1% social + 4.5% health.'],
    },
    compute: (g, ctx) => {
      const avg = 48967;
      const social = Math.min(g, 48 * avg) * 0.071;
      const health = g * 0.045;
      let credits = 30840;
      if (married(ctx.household)) credits += 24840;
      if (withKids(ctx.household)) credits += 15204 + 22320;
      const pit = pos(
        progressive(g, [
          [36 * avg, 0.15],
          [Infinity, 0.23],
        ]) - credits
      );
      return {
        lines: [
          { label: 'Income tax', amount: pit, kind: 'income_tax' },
          { label: 'Social insurance', amount: social, kind: 'social_security' },
          { label: 'Health insurance', amount: health, kind: 'social_security' },
        ],
      };
    },
  },

  // ── HUNGARY ─────────────────────────────────────────────────────────────
  HU: {
    meta: {
      code: 'HU',
      name: 'Hungary',
      currency: 'HUF',
      notes: ['Flat 15% PIT + 18.5% social security contribution.'],
    },
    compute: (g, ctx) => {
      const familyAllowance = withKids(ctx.household) ? 2 * 133340 * 12 * 0.15 : 0;
      return {
        lines: [
          {
            label: 'Personal income tax (15%)',
            amount: pos(g * 0.15 - familyAllowance),
            kind: 'income_tax',
          },
          { label: 'Social security (TB 18.5%)', amount: g * 0.185, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ROMANIA ─────────────────────────────────────────────────────────────
  RO: {
    meta: {
      code: 'RO',
      name: 'Romania',
      currency: 'RON',
      notes: ['10% flat income tax after CAS (25%) and CASS (10%).'],
    },
    compute: (g) => {
      const cas = g * 0.25;
      const cass = g * 0.1;
      return {
        lines: [
          { label: 'Income tax (10%)', amount: (g - cas - cass) * 0.1, kind: 'income_tax' },
          { label: 'Pension (CAS 25%)', amount: cas, kind: 'social_security' },
          { label: 'Health (CASS 10%)', amount: cass, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ESTONIA ─────────────────────────────────────────────────────────────
  EE: {
    meta: {
      code: 'EE',
      name: 'Estonia',
      currency: 'EUR',
      notes: ['Flat 22% with €700/month basic exemption + 3.6% unemployment/pension.'],
    },
    compute: (g) => {
      const social = g * (0.016 + 0.02);
      return {
        lines: [
          { label: 'Income tax (22%)', amount: pos(g - social - 8400) * 0.22, kind: 'income_tax' },
          { label: 'Unemployment & pension (II pillar)', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── LATVIA ──────────────────────────────────────────────────────────────
  LV: {
    meta: {
      code: 'LV',
      name: 'Latvia',
      currency: 'EUR',
      notes: ['25.5% / 33% + 10.5% employee social security.'],
    },
    compute: (g, ctx) => {
      const ss = g * 0.105;
      const allowance = 6600 + (withKids(ctx.household) ? 6000 : 0);
      const pit =
        progressive(pos(g - ss - allowance), [
          [105300, 0.255],
          [Infinity, 0.33],
        ]) +
        pos(g - 200000) * 0.03;
      return {
        lines: [
          { label: 'Income tax', amount: pit, kind: 'income_tax' },
          { label: 'Social security', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── LITHUANIA ───────────────────────────────────────────────────────────
  LT: {
    meta: {
      code: 'LT',
      name: 'Lithuania',
      currency: 'EUR',
      notes: ['20% / 25% / 32% GPM + Sodra 19.5% (pension capped).'],
    },
    compute: (g) => {
      const sodra = Math.min(g, 138729) * 0.1952 + pos(g - 138729) * 0.0698;
      const pit = progressive(g, [
        [83237.4, 0.2],
        [138729, 0.25],
        [Infinity, 0.32],
      ]);
      return {
        lines: [
          { label: 'Income tax (GPM)', amount: pit, kind: 'income_tax' },
          { label: 'Sodra social & health', amount: sodra, kind: 'social_security' },
        ],
      };
    },
  },

  // ── BULGARIA ────────────────────────────────────────────────────────────
  BG: {
    meta: {
      code: 'BG',
      name: 'Bulgaria',
      currency: 'EUR',
      notes: ['Flat 10% income tax + 13.78% social security capped at ~€2,112/mo.'],
    },
    compute: (g) => {
      const ss = Math.min(g, 2111.64 * 12) * 0.1378;
      return {
        lines: [
          { label: 'Income tax (10%)', amount: (g - ss) * 0.1, kind: 'income_tax' },
          { label: 'Social security', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── SERBIA ──────────────────────────────────────────────────────────────
  RS: {
    meta: {
      code: 'RS',
      name: 'Serbia',
      currency: 'RSD',
      notes: ['10% salary tax + annual high-earner surtax + 19.9% social security capped.'],
    },
    compute: (g, ctx) => {
      const avgMonthly = 146000;
      const ss = Math.min(g, 5 * avgMonthly * 12) * 0.199;
      const salaryTax = pos(g - 28423 * 12) * 0.1;
      const avgAnnual = avgMonthly * 12;
      const annualBase = pos(
        g -
          ss -
          salaryTax -
          3 * avgAnnual -
          0.4 * avgAnnual -
          (withKids(ctx.household) ? 2 * 0.15 * avgAnnual : 0)
      );
      const annualTax =
        Math.min(annualBase, 3 * avgAnnual) * 0.1 + pos(annualBase - 3 * avgAnnual) * 0.15;
      return {
        lines: [
          { label: 'Salary tax (10%)', amount: salaryTax, kind: 'income_tax' },
          { label: 'Annual income tax (high earners)', amount: annualTax, kind: 'income_tax' },
          { label: 'Social security', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ICELAND ─────────────────────────────────────────────────────────────
  IS: {
    meta: {
      code: 'IS',
      name: 'Iceland',
      currency: 'EUR',
      notes: [
        'Combined national & municipal brackets (31.48% / 37.98% / 46.28%) less personal tax credit + 4% pension.',
      ],
    },
    compute: (g, ctx) => {
      const pension = g * 0.04;
      const taxable = pos(g - pension);
      const credit = 5400 * (married(ctx.household) ? 1.5 : 1);
      const it = pos(
        progressive(taxable, [
          [35000, 0.3148],
          [98000, 0.3798],
          [Infinity, 0.4628],
        ]) - credit
      );
      return {
        lines: [
          { label: 'National & municipal income tax', amount: it, kind: 'income_tax' },
          { label: 'Mandatory pension fund (4%)', amount: pension, kind: 'social_security' },
        ],
      };
    },
  },

  // ── CROATIA ─────────────────────────────────────────────────────────────
  HR: {
    meta: {
      code: 'HR',
      name: 'Croatia',
      currency: 'EUR',
      notes: ['20% pension (Pillar I & II) + Zagreb income tax 23% / 33% above €60k.'],
    },
    compute: (g, ctx) => {
      const pension = g * 0.2;
      const allowance =
        7200 + (married(ctx.household) ? 3000 : 0) + (withKids(ctx.household) ? 5400 : 0);
      const taxable = pos(g - pension - allowance);
      const it = progressive(taxable, [
        [60000, 0.23],
        [Infinity, 0.33],
      ]);
      return {
        lines: [
          { label: 'Income tax (Zagreb rates)', amount: it, kind: 'income_tax' },
          {
            label: 'Pension contributions (Pillar I & II)',
            amount: pension,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── CYPRUS ──────────────────────────────────────────────────────────────
  CY: {
    meta: {
      code: 'CY',
      name: 'Cyprus',
      currency: 'EUR',
      notes: [
        '0% up to €19,500, then 20–35% + 8.8% Social Insurance (capped) + 2.65% GESY health.',
      ],
    },
    compute: (g, ctx) => {
      const si = Math.min(g, 66612) * 0.088;
      const gesy = Math.min(g, 180000) * 0.0265;
      let exempt = 0;
      let perkApplied = false;
      if (ctx.perk && g >= 55000) {
        exempt = g * 0.5;
        perkApplied = true;
      }
      const taxable = pos(g - exempt - si - gesy);
      const it = progressive(taxable, [
        [19500, 0],
        [28000, 0.2],
        [36300, 0.25],
        [60000, 0.3],
        [Infinity, 0.35],
      ]);
      return {
        perkApplied,
        lines: [
          { label: 'Income tax', amount: it, kind: 'income_tax' },
          { label: 'Social insurance & GESY health', amount: si + gesy, kind: 'social_security' },
        ],
      };
    },
  },

  // ── MALTA ───────────────────────────────────────────────────────────────
  MT: {
    meta: {
      code: 'MT',
      name: 'Malta',
      currency: 'EUR',
      notes: [
        '0–35% progressive bands (single vs married computation) + capped 10% National Insurance.',
      ],
    },
    compute: (g, ctx) => {
      const ni = Math.min(g * 0.1, 2900);
      if (ctx.perk && g >= 95000) {
        return {
          perkApplied: true,
          lines: [
            { label: 'HQP flat tax (15%)', amount: g * 0.15, kind: 'income_tax' },
            { label: 'National Insurance (capped)', amount: ni, kind: 'social_security' },
          ],
        };
      }
      const B: Bracket[] = married(ctx.household)
        ? [
            [15000, 0],
            [23000, 0.15],
            [60000, 0.25],
            [Infinity, 0.35],
          ]
        : [
            [12000, 0],
            [16000, 0.15],
            [60000, 0.25],
            [Infinity, 0.35],
          ];
      return {
        lines: [
          { label: 'Income tax', amount: progressive(g, B), kind: 'income_tax' },
          { label: 'National Insurance (capped)', amount: ni, kind: 'social_security' },
        ],
      };
    },
  },
} satisfies Partial<Record<CountryCode, CountryRule>>;
