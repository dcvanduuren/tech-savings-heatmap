import type { CountryCode } from '@/types/city';
import type { CountryRule } from '@/data/tax/types';
import { progressive, pos, married, withKids } from '@/data/tax/helpers';

export const APAC_RULES = {
  // ── JAPAN ───────────────────────────────────────────────────────────────
  JP: {
    meta: {
      code: 'JP',
      name: 'Japan',
      currency: 'JPY',
      notes: [
        'National 5–45% after employment income deduction + 10% inhabitant tax + ~14.5% social insurance capped.',
      ],
    },
    compute: (g, ctx) => {
      const social = Math.min(g, 10000000) * 0.142 + pos(g - 10000000) * 0.03;
      const empDed = Math.min(1950000, g * 0.2 + 440000);
      const basicDed =
        480000 + (married(ctx.household) ? 380000 : 0) + (withKids(ctx.household) ? 380000 : 0);
      const taxable = pos(g - social - empDed - basicDed);
      const nat =
        progressive(taxable, [
          [1950000, 0.05],
          [3300000, 0.1],
          [6950000, 0.2],
          [9000000, 0.23],
          [18000000, 0.33],
          [40000000, 0.4],
          [Infinity, 0.45],
        ]) * 1.021;
      const inhab = taxable * 0.1;
      return {
        lines: [
          { label: 'National income tax', amount: nat, kind: 'income_tax' },
          { label: 'Resident / inhabitant tax (10%)', amount: inhab, kind: 'surcharge' },
          {
            label: 'Social & health insurance (Shakai Hoken)',
            amount: social,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── SOUTH KOREA ─────────────────────────────────────────────────────────
  KR: {
    meta: {
      code: 'KR',
      name: 'South Korea',
      currency: 'KRW',
      notes: [
        'Progressive 6–45% (+10% local income tax) + ~9.4% social insurance. Foreigner 19% flat tax option.',
      ],
    },
    compute: (g, ctx) => {
      const pension = Math.min(g, 74000000) * 0.045;
      const healthEmp = g * 0.049;
      const social = pension + healthEmp;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'Foreign worker flat tax (19% + 1.9% local)',
              amount: g * 0.209,
              kind: 'income_tax',
            },
            {
              label: 'National pension, health & employment',
              amount: social,
              kind: 'social_security',
            },
          ],
        };
      }
      const earnedDed = Math.min(20000000, g * 0.15 + 9000000);
      const persDed =
        1500000 * (ctx.household === 'single' ? 1 : ctx.household === 'married' ? 2 : 4);
      const taxable = pos(g - social - earnedDed - persDed);
      const nat = progressive(taxable, [
        [14000000, 0.06],
        [50000000, 0.15],
        [88000000, 0.24],
        [150000000, 0.35],
        [300000000, 0.38],
        [500000000, 0.4],
        [1000000000, 0.42],
        [Infinity, 0.45],
      ]);
      return {
        lines: [
          { label: 'National & local income tax (+10%)', amount: nat * 1.1, kind: 'income_tax' },
          {
            label: 'National pension, health & employment',
            amount: social,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── TAIWAN ──────────────────────────────────────────────────────────────
  TW: {
    meta: {
      code: 'TW',
      name: 'Taiwan',
      currency: 'TWD',
      notes: [
        '5–40% progressive brackets after salary/standard deductions + ~4.5% Labor & NHI insurance.',
      ],
    },
    compute: (g, ctx) => {
      const social = Math.min(g, 2600000) * 0.045;
      let assessable = g;
      let perkApplied = false;
      if (ctx.perk && g > 3000000) {
        assessable = 3000000 + (g - 3000000) * 0.5;
        perkApplied = true;
      }
      const ded =
        (married(ctx.household) ? 450000 : 328000) +
        218000 +
        (withKids(ctx.household) ? 194000 : 0);
      const taxable = pos(assessable - ded);
      const it = progressive(taxable, [
        [590000, 0.05],
        [1330000, 0.12],
        [2660000, 0.2],
        [4980000, 0.3],
        [Infinity, 0.4],
      ]);
      return {
        perkApplied,
        lines: [
          { label: 'Consolidated income tax', amount: it, kind: 'income_tax' },
          {
            label: 'Labor & National Health Insurance (NHI)',
            amount: social,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── SINGAPORE ───────────────────────────────────────────────────────────
  SG: {
    meta: {
      code: 'SG',
      name: 'Singapore',
      currency: 'SGD',
      notes: [
        'Ultra-low progressive tax (0–24%, effective 4–11% on tech salaries). Expat EP package modelled.',
      ],
    },
    compute: (g, ctx) => {
      const relief =
        3000 + (married(ctx.household) ? 2000 : 0) + (withKids(ctx.household) ? 8000 : 0);
      const taxable = pos(g - relief);
      const it = progressive(taxable, [
        [20000, 0],
        [30000, 0.02],
        [40000, 0.035],
        [80000, 0.07],
        [120000, 0.115],
        [160000, 0.15],
        [200000, 0.18],
        [240000, 0.19],
        [280000, 0.195],
        [320000, 0.2],
        [500000, 0.22],
        [1000000, 0.23],
        [Infinity, 0.24],
      ]);
      return { lines: [{ label: 'IRAS Resident Income Tax', amount: it, kind: 'income_tax' }] };
    },
  },

  // ── HONG KONG ───────────────────────────────────────────────────────────
  HK: {
    meta: {
      code: 'HK',
      name: 'Hong Kong',
      currency: 'HKD',
      notes: ['Salaries tax 2–17% capped at 15%/16% standard rate + MPF capped at HKD 18,000/yr.'],
    },
    compute: (g, ctx) => {
      const mpf = Math.min(g * 0.05, 18000);
      const allowance =
        (married(ctx.household) ? 264000 : 132000) + (withKids(ctx.household) ? 260000 : 0);
      const netChargeable = pos(g - mpf - allowance);
      const prog = progressive(netChargeable, [
        [50000, 0.02],
        [100000, 0.06],
        [150000, 0.1],
        [200000, 0.14],
        [Infinity, 0.17],
      ]);
      const std = pos(g - mpf) * 0.15;
      return {
        lines: [
          {
            label: 'Salaries tax (lower of progressive or 15% std)',
            amount: Math.min(prog, std),
            kind: 'income_tax',
          },
          { label: 'MPF mandatory provident fund (capped)', amount: mpf, kind: 'social_security' },
        ],
      };
    },
  },

  // ── CHINA ───────────────────────────────────────────────────────────────
  CN: {
    meta: {
      code: 'CN',
      name: 'China',
      currency: 'CNY',
      notes: [
        'IIT 3–45% after ¥60,000 basic deduction + social insurance & housing fund (capped at 3× local avg wage).',
      ],
    },
    compute: (g, ctx) => {
      const social = Math.min(g, 450000) * 0.155;
      const specialDed =
        (married(ctx.household) ? 18000 : 12000) + (withKids(ctx.household) ? 48000 : 0);
      const taxable = pos(g - social - 60000 - specialDed);
      let iit = progressive(taxable, [
        [36000, 0.03],
        [144000, 0.1],
        [300000, 0.2],
        [420000, 0.25],
        [660000, 0.3],
        [960000, 0.35],
        [Infinity, 0.45],
      ]);
      let perkApplied = false;
      if (ctx.perk && iit > taxable * 0.15) {
        iit = taxable * 0.15;
        perkApplied = true;
      }
      return {
        perkApplied,
        lines: [
          { label: 'Individual Income Tax (IIT)', amount: iit, kind: 'income_tax' },
          {
            label: 'Social insurance & Housing Fund (capped)',
            amount: social,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── MALAYSIA ────────────────────────────────────────────────────────────
  MY: {
    meta: {
      code: 'MY',
      name: 'Malaysia',
      currency: 'EUR',
      notes: ['Progressive tax 0–30% + employee EPF/SOCSO (~11%).'],
    },
    compute: (g, ctx) => {
      const epf = g * 0.11;
      const taxable = pos(g - Math.min(epf, 1800) - (married(ctx.household) ? 3000 : 2000));
      const it = progressive(taxable, [
        [4500, 0.01],
        [14000, 0.06],
        [22000, 0.11],
        [38000, 0.19],
        [90000, 0.25],
        [180000, 0.26],
        [Infinity, 0.28],
      ]);
      return {
        lines: [
          { label: 'LHDN Income Tax', amount: it, kind: 'income_tax' },
          { label: 'EPF & SOCSO contributions', amount: epf, kind: 'social_security' },
        ],
      };
    },
  },

  // ── THAILAND ────────────────────────────────────────────────────────────
  TH: {
    meta: {
      code: 'TH',
      name: 'Thailand',
      currency: 'EUR',
      notes: [
        'Progressive 0–35% + minimal capped social security (~€260/yr). LTR Visa 17% flat option.',
      ],
    },
    compute: (g, ctx) => {
      const ss = Math.min(g * 0.05, 260);
      if (ctx.perk && g >= 74000) {
        return {
          perkApplied: true,
          lines: [
            { label: 'LTR Visa flat income tax (17%)', amount: g * 0.17, kind: 'income_tax' },
            { label: 'Social security (capped)', amount: ss, kind: 'social_security' },
          ],
        };
      }
      const taxable = pos(
        g - ss - 4500 - (married(ctx.household) ? 1600 : 0) - (withKids(ctx.household) ? 1600 : 0)
      );
      const it = progressive(taxable, [
        [4000, 0],
        [8000, 0.05],
        [13500, 0.1],
        [20000, 0.15],
        [27000, 0.2],
        [54000, 0.25],
        [135000, 0.3],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'Personal income tax', amount: it, kind: 'income_tax' },
          { label: 'Social security (capped)', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── VIETNAM ─────────────────────────────────────────────────────────────
  VN: {
    meta: {
      code: 'VN',
      name: 'Vietnam',
      currency: 'EUR',
      notes: ['Progressive PIT 5–35% + 10.5% social/health/unemployment insurance (capped).'],
    },
    compute: (g, ctx) => {
      const ss = Math.min(g, 18000) * 0.105;
      const ded = 4800 + (married(ctx.household) ? 1900 : 0) + (withKids(ctx.household) ? 3800 : 0);
      const taxable = pos(g - ss - ded);
      const it = progressive(taxable, [
        [2200, 0.05],
        [4400, 0.1],
        [8000, 0.15],
        [14000, 0.2],
        [23000, 0.25],
        [35000, 0.3],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'Personal income tax (PIT)', amount: it, kind: 'income_tax' },
          { label: 'Social, health & unemployment (capped)', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── INDONESIA ───────────────────────────────────────────────────────────
  ID: {
    meta: {
      code: 'ID',
      name: 'Indonesia',
      currency: 'EUR',
      notes: ['PPh 21 progressive 5–35% + 4% employee BPJS health/pension.'],
    },
    compute: (g, ctx) => {
      const bpjs = Math.min(g, 15000) * 0.04;
      const ptkp = 3200 + (married(ctx.household) ? 300 : 0) + (withKids(ctx.household) ? 600 : 0);
      const taxable = pos(g - bpjs - ptkp);
      const it = progressive(taxable, [
        [3500, 0.05],
        [14500, 0.15],
        [29000, 0.25],
        [290000, 0.3],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'Income tax (PPh 21)', amount: it, kind: 'income_tax' },
          { label: 'BPJS health & pension', amount: bpjs, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PHILIPPINES ─────────────────────────────────────────────────────────
  PH: {
    meta: {
      code: 'PH',
      name: 'Philippines',
      currency: 'EUR',
      notes: ['TRAIN Law progressive 0–35% + capped SSS, PhilHealth & Pag-IBIG.'],
    },
    compute: (g) => {
      const ss = Math.min(g, 12000) * 0.065;
      const taxable = pos(g - ss);
      const it = progressive(taxable, [
        [4000, 0],
        [6400, 0.15],
        [12800, 0.2],
        [32000, 0.25],
        [128000, 0.3],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'Income tax (TRAIN Law)', amount: it, kind: 'income_tax' },
          { label: 'SSS, PhilHealth & Pag-IBIG', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── INDIA ───────────────────────────────────────────────────────────────
  IN: {
    meta: {
      code: 'IN',
      name: 'India',
      currency: 'INR',
      notes: [
        'New Tax Regime 2025/26 (0% up to ₹12L with rebate, 5–30% slabs + 4% cess + surcharge above ₹50L) + EPF.',
      ],
    },
    compute: (g) => {
      const epf = Math.min(g * 0.05, 250000);
      const taxable = pos(g - 75000); // ₹75,000 standard deduction
      let it = progressive(taxable, [
        [400000, 0],
        [800000, 0.05],
        [1200000, 0.1],
        [1600000, 0.15],
        [2000000, 0.2],
        [2400000, 0.25],
        [Infinity, 0.3],
      ]);
      if (taxable <= 1200000) it = 0; // Section 87A rebate
      let surcharge = 0;
      if (taxable > 5000000 && taxable <= 10000000) surcharge = it * 0.1;
      else if (taxable > 10000000 && taxable <= 20000000) surcharge = it * 0.15;
      else if (taxable > 20000000) surcharge = it * 0.25;
      const totalIt = (it + surcharge) * 1.04; // 4% health & education cess
      return {
        lines: [
          { label: 'Income tax & cess (New Regime)', amount: totalIt, kind: 'income_tax' },
          { label: 'Employee Provident Fund (EPF)', amount: epf, kind: 'social_security' },
        ],
      };
    },
  },

  // ── SRI LANKA ───────────────────────────────────────────────────────────
  LK: {
    meta: {
      code: 'LK',
      name: 'Sri Lanka',
      currency: 'EUR',
      notes: [
        'Export-oriented tech/service concessional ceiling (15% max) + 8% EPF employee contribution.',
      ],
    },
    compute: (g) => {
      const epf = g * 0.08;
      const it = progressive(pos(g - 3600), [
        [6000, 0.06],
        [12000, 0.12],
        [Infinity, 0.15],
      ]);
      return {
        lines: [
          { label: 'Income tax (IT export rate)', amount: it, kind: 'income_tax' },
          { label: 'Employees Provident Fund (8%)', amount: epf, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PAKISTAN ────────────────────────────────────────────────────────────
  PK: {
    meta: {
      code: 'PK',
      name: 'Pakistan',
      currency: 'EUR',
      notes: ['Salaried progressive slabs / IT export software concession (~5–18% effective).'],
    },
    compute: (g) => {
      const it = progressive(pos(g - 2000), [
        [6000, 0.05],
        [14000, 0.12],
        [28000, 0.18],
        [Infinity, 0.25],
      ]);
      return { lines: [{ label: 'Income tax', amount: it, kind: 'income_tax' }] };
    },
  },

  // ── AUSTRALIA ───────────────────────────────────────────────────────────
  AU: {
    meta: {
      code: 'AU',
      name: 'Australia',
      currency: 'AUD',
      notes: [
        '2025/26 Stage 3 tax brackets (0% / 16% / 30% / 37% / 45%) + 2% Medicare levy. (12% Super is paid on top by employer).',
      ],
    },
    compute: (g) => {
      const it = progressive(g, [
        [18200, 0],
        [45000, 0.16],
        [135000, 0.3],
        [190000, 0.37],
        [Infinity, 0.45],
      ]);
      const medicare = g > 26000 ? g * 0.02 : 0;
      return {
        lines: [
          { label: 'ATO Income Tax (Stage 3 cuts)', amount: it, kind: 'income_tax' },
          { label: 'Medicare levy (2%)', amount: medicare, kind: 'social_security' },
        ],
      };
    },
  },

  // ── NEW ZEALAND ─────────────────────────────────────────────────────────
  NZ: {
    meta: {
      code: 'NZ',
      name: 'New Zealand',
      currency: 'NZD',
      notes: [
        '2025/26 adjusted brackets (10.5% / 17.5% / 30% / 33% / 39%) + 1.6% ACC earner levy.',
      ],
    },
    compute: (g) => {
      const it = progressive(g, [
        [15600, 0.105],
        [53500, 0.175],
        [78100, 0.3],
        [180000, 0.33],
        [Infinity, 0.39],
      ]);
      const acc = Math.min(g, 142283) * 0.016;
      return {
        lines: [
          { label: 'PAYE Income Tax', amount: it, kind: 'income_tax' },
          { label: 'ACC Earner Levy (1.6%)', amount: acc, kind: 'social_security' },
        ],
      };
    },
  },
} satisfies Partial<Record<CountryCode, CountryRule>>;
