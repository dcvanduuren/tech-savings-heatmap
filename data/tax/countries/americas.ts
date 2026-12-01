import type { CountryCode } from '@/types/city';
import type { Bracket, CountryRule, RuleLine } from '@/data/tax/types';
import { progressive, interpolate, pos, married, withKids } from '@/data/tax/helpers';

// US State Effective Income Tax Curves (at $80k / $140k / $250k USD)
const US_STATE_RATES: Record<string, readonly (readonly [number, number])[]> = {
  ZERO: [
    [50000, 0],
    [500000, 0],
  ], // WA, TX, FL, TN, NV, NH
  AZ: [
    [50000, 0.022],
    [150000, 0.024],
    [300000, 0.025],
  ],
  PA: [
    [50000, 0.031],
    [150000, 0.031],
    [300000, 0.031],
  ],
  OH: [
    [50000, 0.024],
    [150000, 0.031],
    [300000, 0.034],
  ],
  AR: [
    [50000, 0.032],
    [150000, 0.037],
    [300000, 0.039],
  ],
  NC: [
    [50000, 0.038],
    [150000, 0.041],
    [300000, 0.0425],
  ],
  MI: [
    [50000, 0.039],
    [150000, 0.041],
    [300000, 0.0425],
  ],
  CO: [
    [50000, 0.04],
    [150000, 0.0425],
    [300000, 0.044],
  ],
  UT: [
    [50000, 0.043],
    [150000, 0.045],
    [300000, 0.0455],
  ],
  AL: [
    [50000, 0.042],
    [150000, 0.046],
    [300000, 0.048],
  ],
  MO: [
    [50000, 0.039],
    [150000, 0.045],
    [300000, 0.047],
  ],
  IL: [
    [50000, 0.0475],
    [150000, 0.049],
    [300000, 0.0495],
  ],
  NE: [
    [50000, 0.041],
    [150000, 0.05],
    [300000, 0.054],
  ],
  GA: [
    [50000, 0.045],
    [150000, 0.051],
    [300000, 0.0539],
  ],
  VA: [
    [50000, 0.046],
    [150000, 0.053],
    [300000, 0.055],
  ],
  WI: [
    [50000, 0.044],
    [150000, 0.052],
    [300000, 0.058],
  ],
  ID: [
    [50000, 0.048],
    [150000, 0.054],
    [300000, 0.056],
  ],
  MA: [
    [50000, 0.048],
    [150000, 0.05],
    [300000, 0.05],
    [1200000, 0.065],
  ],
  MN: [
    [50000, 0.052],
    [150000, 0.065],
    [300000, 0.075],
  ],
  OR: [
    [50000, 0.072],
    [150000, 0.084],
    [300000, 0.09],
  ],
  CA: [
    [50000, 0.035],
    [100000, 0.062],
    [160000, 0.078],
    [250000, 0.091],
    [400000, 0.103],
  ],
  NY: [
    [50000, 0.068],
    [100000, 0.082],
    [160000, 0.092],
    [250000, 0.098],
    [400000, 0.105],
  ], // includes NYC local tax
};

// Canadian Provincial Effective Income Tax Curves (in CAD)
const CA_PROV_RATES: Record<string, readonly (readonly [number, number])[]> = {
  AB: [
    [60000, 0.065],
    [120000, 0.082],
    [200000, 0.095],
    [350000, 0.112],
  ],
  BC: [
    [60000, 0.048],
    [120000, 0.072],
    [200000, 0.105],
    [350000, 0.142],
  ],
  ON: [
    [60000, 0.052],
    [120000, 0.084],
    [200000, 0.115],
    [350000, 0.145],
  ],
  MB: [
    [60000, 0.082],
    [120000, 0.112],
    [200000, 0.135],
    [350000, 0.152],
  ],
  NS: [
    [60000, 0.095],
    [120000, 0.128],
    [200000, 0.152],
    [350000, 0.172],
  ],
  QC: [
    [60000, 0.105],
    [120000, 0.152],
    [200000, 0.188],
    [350000, 0.215],
  ],
};

export const AMERICAS_RULES = {
  // ── UNITED STATES ───────────────────────────────────────────────────────
  US: {
    meta: {
      code: 'US',
      name: 'United States',
      currency: 'USD',
      notes: [
        '2026 Federal brackets (10–37%) + FICA (Social Security capped + Medicare) + State tax by region.',
      ],
    },
    compute: (g, ctx) => {
      const stdDed = married(ctx.household) ? 30000 : 15000;
      const fedTaxable = pos(g - stdDed);
      const FED: Bracket[] = married(ctx.household)
        ? [
            [23850, 0.1],
            [96950, 0.12],
            [206700, 0.22],
            [394600, 0.24],
            [501050, 0.32],
            [751600, 0.35],
            [Infinity, 0.37],
          ]
        : [
            [11925, 0.1],
            [48475, 0.12],
            [103350, 0.22],
            [197300, 0.24],
            [250525, 0.32],
            [626350, 0.35],
            [Infinity, 0.37],
          ];
      let fed = progressive(fedTaxable, FED);
      if (withKids(ctx.household) && g < 400000) fed = pos(fed - 4000);
      const oasdi = Math.min(g, 176100) * 0.062;
      const medicare = g * 0.0145 + pos(g - (married(ctx.household) ? 250000 : 200000)) * 0.009;
      const stateCurve = US_STATE_RATES[ctx.region ?? 'ZERO'] ?? US_STATE_RATES.ZERO;
      const stateRate = interpolate(g, stateCurve);
      const stateTax = g * stateRate;
      const lines: RuleLine[] = [
        { label: 'Federal income tax (IRS)', amount: fed, kind: 'income_tax' },
        {
          label: 'FICA (Social Security & Medicare)',
          amount: oasdi + medicare,
          kind: 'social_security',
        },
      ];
      if (stateTax > 0) {
        lines.splice(1, 0, {
          label: `State & local income tax (${ctx.region})`,
          amount: stateTax,
          kind: 'income_tax',
        });
      }
      return { lines };
    },
  },

  // ── CANADA ──────────────────────────────────────────────────────────────
  CA: {
    meta: {
      code: 'CA',
      name: 'Canada',
      currency: 'CAD',
      notes: ['Federal 14.5–33% + Provincial tax (ON/BC/AB/QC/NS/MB) + CPP/EI capped.'],
    },
    compute: (g, ctx) => {
      const cppEi = Math.min(g, 81200) * 0.068;
      const bpa = 16129 * (married(ctx.household) ? 1.6 : 1);
      const fed = pos(
        progressive(g, [
          [57375, 0.145],
          [114750, 0.205],
          [177882, 0.26],
          [253414, 0.29],
          [Infinity, 0.33],
        ]) -
          bpa * 0.145
      );
      const provCurve = CA_PROV_RATES[ctx.region ?? 'ON'] ?? CA_PROV_RATES.ON;
      const provRate = interpolate(g, provCurve) * (married(ctx.household) ? 0.9 : 1);
      const prov = g * provRate;
      const fedAfterAbatement = ctx.region === 'QC' ? fed * 0.835 : fed;
      return {
        lines: [
          { label: 'Federal income tax', amount: fedAfterAbatement, kind: 'income_tax' },
          {
            label: `Provincial income tax (${ctx.region ?? 'ON'})`,
            amount: prov,
            kind: 'income_tax',
          },
          { label: 'CPP & EI contributions (capped)', amount: cppEi, kind: 'social_security' },
        ],
      };
    },
  },

  // ── BRAZIL ──────────────────────────────────────────────────────────────
  BR: {
    meta: {
      code: 'BR',
      name: 'Brazil',
      currency: 'BRL',
      notes: ['IRPF 0–27.5% + INSS capped at R$ 11,000/yr.'],
    },
    compute: (g, ctx) => {
      const inss = Math.min(g * 0.11, 11500);
      const ded = (married(ctx.household) ? 2275 : 0) + (withKids(ctx.household) ? 4550 : 0);
      const taxable = pos(g - inss - ded);
      const irpf = progressive(taxable, [
        [27100, 0],
        [33900, 0.075],
        [45000, 0.15],
        [55976, 0.225],
        [Infinity, 0.275],
      ]);
      return {
        lines: [
          { label: 'IRPF Federal Income Tax', amount: irpf, kind: 'income_tax' },
          { label: 'INSS social security (capped)', amount: inss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── MEXICO ──────────────────────────────────────────────────────────────
  MX: {
    meta: {
      code: 'MX',
      name: 'Mexico',
      currency: 'MXN',
      notes: ['ISR progressive 1.92–35% + ~2.8% employee IMSS social security.'],
    },
    compute: (g) => {
      const imss = Math.min(g, 1100000) * 0.028;
      const isr = progressive(pos(g - imss), [
        [8952, 0.0192],
        [75984, 0.064],
        [133536, 0.1088],
        [155229, 0.16],
        [185852, 0.1792],
        [374837, 0.2136],
        [590796, 0.2352],
        [1127926, 0.3],
        [1503902, 0.32],
        [4511707, 0.34],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'ISR Income Tax', amount: isr, kind: 'income_tax' },
          { label: 'IMSS employee contribution', amount: imss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── ARGENTINA ───────────────────────────────────────────────────────────
  AR: {
    meta: {
      code: 'AR',
      name: 'Argentina',
      currency: 'EUR',
      notes: ['Tech export contractor / local salary blended effective deduction (~14–22%).'],
    },
    compute: (g) => {
      const social = Math.min(g, 36000) * 0.11;
      const it = progressive(pos(g - social - 14000), [
        [12000, 0.09],
        [28000, 0.15],
        [55000, 0.23],
        [Infinity, 0.29],
      ]);
      return {
        lines: [
          { label: 'Impuesto a las Ganancias / Export regime', amount: it, kind: 'income_tax' },
          { label: 'Social security & health (capped)', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── COLOMBIA ────────────────────────────────────────────────────────────
  CO: {
    meta: {
      code: 'CO',
      name: 'Colombia',
      currency: 'EUR',
      notes: [
        '8% health/pension + progressive UVT income tax after 25% exempt labor income deduction.',
      ],
    },
    compute: (g) => {
      const social = g * 0.09;
      const taxable = pos((g - social) * 0.75);
      const it = progressive(taxable, [
        [12000, 0],
        [19000, 0.19],
        [45000, 0.28],
        [Infinity, 0.33],
      ]);
      return {
        lines: [
          { label: 'DIAN Income Tax (after 25% labor exemption)', amount: it, kind: 'income_tax' },
          {
            label: 'Health, pension & solidarity fund (9%)',
            amount: social,
            kind: 'social_security',
          },
        ],
      };
    },
  },

  // ── CHILE ───────────────────────────────────────────────────────────────
  CL: {
    meta: {
      code: 'CL',
      name: 'Chile',
      currency: 'EUR',
      notes: [
        '~19% AFP pension, Fonasa/Isapre health & unemployment (capped at 84.3 UF) + progressive Impuesto Único.',
      ],
    },
    compute: (g) => {
      const social = Math.min(g, 42000) * 0.19;
      const taxable = pos(g - social);
      const it = progressive(taxable, [
        [10500, 0],
        [23000, 0.04],
        [39000, 0.08],
        [55000, 0.135],
        [71000, 0.23],
        [95000, 0.304],
        [Infinity, 0.35],
      ]);
      return {
        lines: [
          { label: 'Impuesto Único de Segunda Categoría', amount: it, kind: 'income_tax' },
          { label: 'AFP Pension, Health & AFC (capped)', amount: social, kind: 'social_security' },
        ],
      };
    },
  },

  // ── URUGUAY ─────────────────────────────────────────────────────────────
  UY: {
    meta: {
      code: 'UY',
      name: 'Uruguay',
      currency: 'EUR',
      notes: ['IRPF 0–36% + BPS/FONASA social security (or Zona Franca flat 12% IRNR with perk).'],
    },
    compute: (g, ctx) => {
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            { label: 'Zona Franca flat tax (12% IRNR)', amount: g * 0.12, kind: 'income_tax' },
          ],
        };
      }
      const bps = Math.min(g, 72000) * 0.15 + g * 0.045;
      const it = progressive(g, [
        [12000, 0],
        [17000, 0.1],
        [26000, 0.15],
        [52000, 0.24],
        [85000, 0.27],
        [130000, 0.31],
        [Infinity, 0.36],
      ]);
      return {
        lines: [
          { label: 'IRPF Income Tax', amount: it, kind: 'income_tax' },
          { label: 'BPS & FONASA social security', amount: bps, kind: 'social_security' },
        ],
      };
    },
  },

  // ── COSTA RICA ──────────────────────────────────────────────────────────
  CR: {
    meta: {
      code: 'CR',
      name: 'Costa Rica',
      currency: 'EUR',
      notes: ['Progressive 0–25% salary tax + 10.67% CCSS social security.'],
    },
    compute: (g) => {
      const ccss = g * 0.1067;
      const it = progressive(g, [
        [19000, 0],
        [28000, 0.1],
        [49000, 0.15],
        [98000, 0.2],
        [Infinity, 0.25],
      ]);
      return {
        lines: [
          { label: 'Salary income tax', amount: it, kind: 'income_tax' },
          { label: 'CCSS social security (10.67%)', amount: ccss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PANAMA ──────────────────────────────────────────────────────────────
  PA: {
    meta: {
      code: 'PA',
      name: 'Panama',
      currency: 'EUR',
      notes: [
        'Territorial tax system; local salary taxed at 0% / 15% / 25% + 11% CSS & educational insurance.',
      ],
    },
    compute: (g) => {
      const css = g * 0.11;
      const it = progressive(g, [
        [10200, 0],
        [46300, 0.15],
        [Infinity, 0.25],
      ]);
      return {
        lines: [
          { label: 'Income tax (0% / 15% / 25%)', amount: it, kind: 'income_tax' },
          { label: 'CSS & Educational Insurance (11%)', amount: css, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PERU ────────────────────────────────────────────────────────────────
  PE: {
    meta: {
      code: 'PE',
      name: 'Peru',
      currency: 'EUR',
      notes: ['Quinta Categoría 8–30% after 7 UIT deduction + ~12% AFP pension.'],
    },
    compute: (g) => {
      const afp = g * 0.12;
      const it = progressive(pos(g - 9000), [
        [6500, 0.08],
        [26000, 0.14],
        [45000, 0.17],
        [58000, 0.2],
        [Infinity, 0.3],
      ]);
      return {
        lines: [
          { label: 'Quinta Categoría Income Tax', amount: it, kind: 'income_tax' },
          { label: 'AFP private pension (~12%)', amount: afp, kind: 'social_security' },
        ],
      };
    },
  },

  // ── PUERTO RICO ─────────────────────────────────────────────────────────
  PR: {
    meta: {
      code: 'PR',
      name: 'Puerto Rico',
      currency: 'USD',
      notes: [
        'US Territory: FICA applies; local PR tax 0–33% (or Act 60 Export Tech incentive with perk).',
      ],
    },
    compute: (g, ctx) => {
      const fica = Math.min(g, 176100) * 0.062 + g * 0.0145;
      if (ctx.perk) {
        return {
          perkApplied: true,
          lines: [
            {
              label: 'Act 60 Export Tech concessional tax (~8% blended)',
              amount: g * 0.08,
              kind: 'income_tax',
            },
            {
              label: 'US FICA (Social Security & Medicare)',
              amount: fica,
              kind: 'social_security',
            },
          ],
        };
      }
      const it =
        progressive(pos(g - 3500), [
          [9000, 0],
          [25000, 0.07],
          [41500, 0.14],
          [61500, 0.25],
          [Infinity, 0.33],
        ]) * 0.92;
      return {
        lines: [
          { label: 'Puerto Rico Hacienda Income Tax', amount: it, kind: 'income_tax' },
          { label: 'US FICA (Social Security & Medicare)', amount: fica, kind: 'social_security' },
        ],
      };
    },
  },

  // ── DOMINICAN REPUBLIC ──────────────────────────────────────────────────
  DO: {
    meta: {
      code: 'DO',
      name: 'Dominican Republic',
      currency: 'EUR',
      notes: ['Progressive 0–25% + 5.91% TSS social security.'],
    },
    compute: (g) => {
      const tss = Math.min(g, 60000) * 0.0591;
      const it = progressive(pos(g - tss), [
        [6500, 0],
        [9800, 0.15],
        [13600, 0.2],
        [Infinity, 0.25],
      ]);
      return {
        lines: [
          { label: 'DGII Income Tax', amount: it, kind: 'income_tax' },
          { label: 'TSS social security (5.91%)', amount: tss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── GUATEMALA ───────────────────────────────────────────────────────────
  GT: {
    meta: {
      code: 'GT',
      name: 'Guatemala',
      currency: 'EUR',
      notes: [
        'Super-low statutory income tax (5% up to Q300k, 7% above) + 4.83% IGSS social security!',
      ],
    },
    compute: (g) => {
      const igss = g * 0.0483;
      const taxable = pos(g - igss - 5800);
      const it = progressive(taxable, [
        [36000, 0.05],
        [Infinity, 0.07],
      ]);
      return {
        lines: [
          { label: 'SAT Income Tax (5% / 7% regime)', amount: it, kind: 'income_tax' },
          { label: 'IGSS social security (4.83%)', amount: igss, kind: 'social_security' },
        ],
      };
    },
  },

  // ── CAYMAN ISLANDS ──────────────────────────────────────────────────────
  KY: {
    meta: {
      code: 'KY',
      name: 'Cayman Islands',
      currency: 'USD',
      notes: [
        '0% personal income tax and 0% payroll tax; mandatory 5% employee pension contribution (capped).',
      ],
    },
    compute: (g) => ({
      lines: [
        {
          label: 'Mandatory private pension (5% capped)',
          amount: Math.min(g, 87000) * 0.05,
          kind: 'social_security',
        },
      ],
    }),
  },
} satisfies Partial<Record<CountryCode, CountryRule>>;
