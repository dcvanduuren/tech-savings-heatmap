import type { CountryCode } from '@/types/city';
import type { CountryRule } from '@/data/tax/types';
import { progressive, pos, married, withKids } from '@/data/tax/helpers';

export const MEA_RULES = {
  // ── UAE ─────────────────────────────────────────────────────────────────
  AE: {
    meta: {
      code: 'AE',
      name: 'United Arab Emirates',
      currency: 'AED',
      notes: ['0% personal income tax and 0% expat social security contributions.'],
    },
    compute: () => ({ lines: [] }),
  },

  // ── SAUDI ARABIA ────────────────────────────────────────────────────────
  SA: {
    meta: {
      code: 'SA',
      name: 'Saudi Arabia',
      currency: 'SAR',
      notes: ['0% personal income tax on employment salaries.'],
    },
    compute: () => ({ lines: [] }),
  },

  // ── QATAR ───────────────────────────────────────────────────────────────
  QA: {
    meta: {
      code: 'QA',
      name: 'Qatar',
      currency: 'EUR',
      notes: ['0% personal income tax on employment salaries.'],
    },
    compute: () => ({ lines: [] }),
  },

  // ── BAHRAIN ─────────────────────────────────────────────────────────────
  BH: {
    meta: {
      code: 'BH',
      name: 'Bahrain',
      currency: 'EUR',
      notes: ['0% personal income tax; 1% expat unemployment insurance contribution.'],
    },
    compute: (g) => ({
      lines: [
        { label: 'SIO unemployment contribution (1%)', amount: g * 0.01, kind: 'social_security' },
      ],
    }),
  },

  // ── OMAN ────────────────────────────────────────────────────────────────
  OM: {
    meta: {
      code: 'OM',
      name: 'Oman',
      currency: 'EUR',
      notes: ['0% personal income tax on tech salaries below high-income threshold.'],
    },
    compute: () => ({ lines: [] }),
  },

  // ── ISRAEL ──────────────────────────────────────────────────────────────
  IL: {
    meta: {
      code: 'IL',
      name: 'Israel',
      currency: 'ILS',
      notes: [
        'Progressive 10–47% less credit points (Nekudot Zikui) + Bituach Leumi & Health insurance.',
      ],
    },
    compute: (g, ctx) => {
      const bl = Math.min(g, 90264) * 0.035 + pos(Math.min(g, 588420) - 90264) * 0.12;
      const points = 2.25 + (withKids(ctx.household) ? 3.0 : 0);
      const credit = points * 2904;
      const it = pos(
        progressive(g, [
          [84120, 0.1],
          [120720, 0.14],
          [193800, 0.2],
          [269280, 0.31],
          [560280, 0.35],
          [721560, 0.47],
          [Infinity, 0.5],
        ]) - credit
      );
      return {
        lines: [
          { label: 'Income tax (Mas Hachnasa)', amount: it, kind: 'income_tax' },
          { label: 'Bituach Leumi & Health tax', amount: bl, kind: 'social_security' },
        ],
      };
    },
  },

  // ── JORDAN ──────────────────────────────────────────────────────────────
  JO: {
    meta: {
      code: 'JO',
      name: 'Jordan',
      currency: 'EUR',
      notes: ['Progressive 5–25% after personal/family exemption + 7.5% social security.'],
    },
    compute: (g, ctx) => {
      const ss = Math.min(g, 48000) * 0.075;
      const exempt = married(ctx.household) ? 23000 : 11500;
      const it = progressive(pos(g - ss - exempt), [
        [6500, 0.05],
        [13000, 0.1],
        [19500, 0.15],
        [26000, 0.2],
        [Infinity, 0.25],
      ]);
      return {
        lines: [
          { label: 'Income tax', amount: it, kind: 'income_tax' },
          { label: 'Social security (7.5%)', amount: ss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── TURKEY ──────────────────────────────────────────────────────────────
  TR: {
    meta: {
      code: 'TR',
      name: 'Turkey',
      currency: 'EUR',
      notes: [
        'Progressive 15–40% + 15% SGK social security (capped). Teknopark R&D exemption available.',
      ],
    },
    compute: (g, ctx) => {
      const sgk = Math.min(g, 54000) * 0.15;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'SGK social security (Teknopark 0% income tax)',
              amount: sgk * 0.5,
              kind: 'social_security',
            },
          ],
        };
      }
      const taxable = pos(g - sgk);
      const it = progressive(taxable, [
        [4000, 0.15],
        [8500, 0.2],
        [30000, 0.27],
        [100000, 0.35],
        [Infinity, 0.4],
      ]);
      return {
        lines: [
          { label: 'Income tax', amount: it, kind: 'income_tax' },
          { label: 'SGK social & unemployment (15%)', amount: sgk, kind: 'social_security' },
        ],
      };
    },
  },

  // ── GEORGIA ─────────────────────────────────────────────────────────────
  GE: {
    meta: {
      code: 'GE',
      name: 'Georgia',
      currency: 'EUR',
      notes: [
        'Flat 20% income tax + 2% pension (or 5% International IT Company / 1% IE with perk).',
      ],
    },
    compute: (g, ctx) => {
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'International IT Company / IE tax (5%)',
              amount: g * 0.05,
              kind: 'income_tax',
            },
          ],
        };
      }
      const pension = g * 0.02;
      return {
        lines: [
          { label: 'Flat income tax (20%)', amount: (g - pension) * 0.2, kind: 'income_tax' },
          { label: 'Funded pension (2%)', amount: pension, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ARMENIA ─────────────────────────────────────────────────────────────
  AM: {
    meta: {
      code: 'AM',
      name: 'Armenia',
      currency: 'EUR',
      notes: ['10% IT sector special income tax (20% general) + 5% capped social payment.'],
    },
    compute: (g) => {
      const social = Math.min(g * 0.05, 2800);
      const it = g * 0.1; // Armenian IT sector certified rate
      return {
        lines: [
          { label: 'IT sector income tax (10%)', amount: it, kind: 'income_tax' },
          { label: 'Social pension payment (capped)', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── KAZAKHSTAN ──────────────────────────────────────────────────────────
  KZ: {
    meta: {
      code: 'KZ',
      name: 'Kazakhstan',
      currency: 'EUR',
      notes: ['10% flat PIT + 10% pension contribution (0% PIT in Astana Hub with perk).'],
    },
    compute: (g, ctx) => {
      const pension = Math.min(g, 75000) * 0.1;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'Pension contribution (Astana Hub 0% PIT)',
              amount: pension,
              kind: 'social_security',
            },
          ],
        };
      }
      return {
        lines: [
          { label: 'Individual income tax (10%)', amount: (g - pension) * 0.1, kind: 'income_tax' },
          { label: 'Mandatory pension & social (10%)', amount: pension, kind: 'social_security' },
        ],
      };
    },
  },

  // ── UZBEKISTAN ──────────────────────────────────────────────────────────
  UZ: {
    meta: {
      code: 'UZ',
      name: 'Uzbekistan',
      currency: 'EUR',
      notes: ['12% flat PIT (or 7.5% flat rate in IT Park Uzbekistan).'],
    },
    compute: (g, ctx) => {
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            { label: 'IT Park Uzbekistan flat tax (7.5%)', amount: g * 0.075, kind: 'income_tax' },
          ],
        };
      }
      return {
        lines: [{ label: 'Flat personal income tax (12%)', amount: g * 0.12, kind: 'income_tax' }],
      };
    },
  },

  // ── SOUTH AFRICA ────────────────────────────────────────────────────────
  ZA: {
    meta: {
      code: 'ZA',
      name: 'South Africa',
      currency: 'ZAR',
      notes: ['SARS progressive 18–45% less primary rebate (R17,235) + 1% UIF capped.'],
    },
    compute: (g) => {
      const uif = Math.min(g, 212544) * 0.01;
      const it = pos(
        progressive(g, [
          [237100, 0.18],
          [370500, 0.26],
          [512800, 0.31],
          [673000, 0.36],
          [857900, 0.39],
          [1817000, 0.41],
          [Infinity, 0.45],
        ]) - 17235
      );
      return {
        lines: [
          { label: 'SARS PAYE Income Tax', amount: it, kind: 'income_tax' },
          { label: 'UIF Unemployment Fund (capped)', amount: uif, kind: 'social_security' },
        ],
      };
    },
  },

  // ── KENYA ───────────────────────────────────────────────────────────────
  KE: {
    meta: {
      code: 'KE',
      name: 'Kenya',
      currency: 'EUR',
      notes: ['PAYE 10–35% + SHIF health (2.75%), Housing Levy (1.5%), and NSSF.'],
    },
    compute: (g) => {
      const levies = g * 0.0425 + Math.min(g * 0.06, 400);
      const it = pos(
        progressive(pos(g - levies), [
          [2200, 0.1],
          [3000, 0.25],
          [45000, 0.3],
          [72000, 0.325],
          [Infinity, 0.35],
        ]) - 220
      );
      return {
        lines: [
          { label: 'KRA PAYE Income Tax', amount: it, kind: 'income_tax' },
          { label: 'NSSF, SHIF & Housing Levy', amount: levies, kind: 'social_security' },
        ],
      };
    },
  },

  // ── NIGERIA ─────────────────────────────────────────────────────────────
  NG: {
    meta: {
      code: 'NG',
      name: 'Nigeria',
      currency: 'EUR',
      notes: ['PAYE 7–24% after 20% Consolidated Relief Allowance (CRA) + 8% pension.'],
    },
    compute: (g) => {
      const pension = g * 0.08;
      const cra = g * 0.2 + 200;
      const taxable = pos(g - pension - cra);
      const it = progressive(taxable, [
        [1500, 0.07],
        [3000, 0.11],
        [6000, 0.15],
        [12000, 0.19],
        [25000, 0.21],
        [Infinity, 0.24],
      ]);
      return {
        lines: [
          { label: 'PAYE Income Tax (after 20% CRA)', amount: it, kind: 'income_tax' },
          { label: 'Contributory Pension (8%)', amount: pension, kind: 'social_security' },
        ],
      };
    },
  },

  // ── EGYPT ───────────────────────────────────────────────────────────────
  EG: {
    meta: {
      code: 'EG',
      name: 'Egypt',
      currency: 'EUR',
      notes: ['Progressive 0–27.5% + 11% social insurance (capped at ~€3,200/yr).'],
    },
    compute: (g) => {
      const si = Math.min(g, 4200) * 0.11;
      const it = progressive(pos(g - si - 1200), [
        [2000, 0.1],
        [3500, 0.15],
        [10000, 0.2],
        [22000, 0.225],
        [Infinity, 0.275],
      ]);
      return {
        lines: [
          { label: 'Salary income tax', amount: it, kind: 'income_tax' },
          { label: 'Social insurance (capped)', amount: si, kind: 'social_security' },
        ],
      };
    },
  },

  // ── MOROCCO ─────────────────────────────────────────────────────────────
  MA: {
    meta: {
      code: 'MA',
      name: 'Morocco',
      currency: 'EUR',
      notes: [
        '2025/26 IR reform (0–37% after 20% professional expense deduction) + 6.74% CNSS/AMO.',
      ],
    },
    compute: (g) => {
      const cnss = Math.min(g, 12000) * 0.0448 + g * 0.0226;
      const profDed = Math.min(g * 0.2, 3500);
      const taxable = pos(g - cnss - profDed);
      const it = progressive(taxable, [
        [4000, 0],
        [6000, 0.1],
        [8000, 0.2],
        [10000, 0.3],
        [18000, 0.34],
        [Infinity, 0.37],
      ]);
      return {
        lines: [
          { label: 'Impôt sur le Revenu (IR)', amount: it, kind: 'income_tax' },
          { label: 'CNSS & AMO health', amount: cnss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── TUNISIA ─────────────────────────────────────────────────────────────
  TN: {
    meta: {
      code: 'TN',
      name: 'Tunisia',
      currency: 'EUR',
      notes: ['IRPP 0–35% after 10% professional deduction + 9.18% CNSS.'],
    },
    compute: (g) => {
      const cnss = g * 0.0918;
      const taxable = pos((g - cnss) * 0.9);
      const it = progressive(taxable, [
        [1600, 0],
        [6500, 0.26],
        [10000, 0.28],
        [16000, 0.32],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'IRPP Income Tax', amount: it, kind: 'income_tax' },
          { label: 'CNSS social security (9.18%)', amount: cnss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── RWANDA ──────────────────────────────────────────────────────────────
  RW: {
    meta: {
      code: 'RW',
      name: 'Rwanda',
      currency: 'EUR',
      notes: ['PAYE 0% / 10% / 20% / 30% + 6% RSSB pension & maternity.'],
    },
    compute: (g) => {
      const rssb = g * 0.06;
      const it = progressive(g, [
        [600, 0],
        [1200, 0.1],
        [2400, 0.2],
        [Infinity, 0.3],
      ]);
      return {
        lines: [
          { label: 'RRA PAYE Income Tax', amount: it, kind: 'income_tax' },
          { label: 'RSSB pension & health (6%)', amount: rssb, kind: 'social_security' },
        ],
      };
    },
  },

  // ── GHANA ───────────────────────────────────────────────────────────────
  GH: {
    meta: {
      code: 'GH',
      name: 'Ghana',
      currency: 'EUR',
      notes: ['GRA progressive 0–30% + 5.5% SSNIT pension contribution.'],
    },
    compute: (g) => {
      const ssnit = g * 0.055;
      const it = progressive(pos(g - ssnit), [
        [1000, 0],
        [2500, 0.1],
        [18000, 0.175],
        [42000, 0.25],
        [Infinity, 0.3],
      ]);
      return {
        lines: [
          { label: 'GRA PAYE Income Tax', amount: it, kind: 'income_tax' },
          { label: 'SSNIT Pension (5.5%)', amount: ssnit, kind: 'social_security' },
        ],
      };
    },
  },

  // ── MAURITIUS ───────────────────────────────────────────────────────────
  MU: {
    meta: {
      code: 'MU',
      name: 'Mauritius',
      currency: 'EUR',
      notes: ['Progressive 0% / 10% / 12.5% / 15%–20% income tax + 3% CSG social contribution.'],
    },
    compute: (g) => {
      const csg = g * 0.03;
      const it = progressive(g, [
        [7800, 0],
        [13600, 0.1],
        [19500, 0.125],
        [60000, 0.15],
        [Infinity, 0.2],
      ]);
      return {
        lines: [
          { label: 'MRA Income Tax (10–20% brackets)', amount: it, kind: 'income_tax' },
          { label: 'CSG & NSF contribution (3%)', amount: csg, kind: 'social_security' },
        ],
      };
    },
  },
} satisfies Partial<Record<CountryCode, CountryRule>>;
