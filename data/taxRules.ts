/**
 * ─────────────────────────────────────────────────────────────────────────────
 * kept. — Global Tax & Social Security Engine (model year 2026)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * Deterministic, pure functions covering 62 countries + sub-national US states,
 * Canadian provinces, Swiss cantons, and Spanish/Italian regions.
 *
 *   calculateTax(grossAnnualEur, countryCode, applyExpatPerk, householdStatus, options?)
 *     → { netAnnual, netMonthly, effectiveTaxRate, taxBreakdown, ... }
 *
 *These are calculator-grade ballpark approximations for global purchasing-power comparison,
 *not personal tax advice.
 */

import type {
  CountryCode,
  CurrencyCode,
  ExpatPerk,
  ExpatPerkId,
  HouseholdStatus,
} from '@/types/city';

// ─── Public types ────────────────────────────────────────────────────────────

export type TaxLineKind = 'income_tax' | 'social_security' | 'surcharge';

export type TaxLine = {
  label: string;
  /** Annual amount in EUR (always ≥ 0, it is a deduction from gross). */
  amount: number;
  kind: TaxLineKind;
};

export type TaxOptions = {
  /** Sub-national tax region (e.g. US state code, CA province, CH canton, ES/IT region). */
  region?: string;
};

export type TaxResult = {
  grossAnnual: number;
  netAnnual: number;
  netMonthly: number;
  /** (gross - net) / gross, 0–1. */
  effectiveTaxRate: number;
  taxBreakdown: TaxLine[];
  perk: ExpatPerk | null;
  /** Salary meets the perk's machine-checkable thresholds. */
  perkEligible: boolean;
  /** The perk was requested AND eligible, and is reflected in the numbers. */
  perkApplied: boolean;
};

export type CountryTaxMeta = {
  code: CountryCode;
  name: string;
  currency: CurrencyCode;
  /** Short notes describing what the model covers. */
  notes: string[];
};

// ─── FX (static 2026 baseline, EUR → local) ──────────────────────────────────

export const FX_EUR_TO_LOCAL: Record<CurrencyCode, number> = {
  EUR: 1,
  GBP: 0.86,
  CHF: 0.93,
  SEK: 11.0,
  DKK: 7.46,
  NOK: 11.7,
  PLN: 4.25,
  CZK: 24.6,
  HUF: 395,
  RON: 5.06,
  RSD: 117.2,
  USD: 1.08,
  CAD: 1.48,
  AUD: 1.65,
  NZD: 1.78,
  SGD: 1.45,
  HKD: 8.42,
  JPY: 162,
  KRW: 1470,
  TWD: 34.5,
  CNY: 7.8,
  INR: 90.5,
  AED: 3.97,
  SAR: 4.05,
  ILS: 3.95,
  BRL: 6.1,
  MXN: 21.5,
  ZAR: 19.6,
};

// ─── Expat / inbound-worker / special tech zone incentives ──────────────────

export const EXPAT_PERKS: Record<ExpatPerkId, ExpatPerk> = {
  nl_30_ruling: {
    id: 'nl_30_ruling',
    countryCode: 'NL',
    name: '30% Ruling',
    summary:
      '30% of salary paid tax-free (capped at the WNT norm of €262k). Drops to 27% from 2027.',
    minGrossAnnualEur: Math.ceil(48013 / 0.7),
    durationYears: 5,
    caveats: [
      'Recruited from abroad (lived >150 km from the Dutch border for 16 of the last 24 months).',
    ],
    sourceUrl: 'https://www.belastingdienst.nl/',
  },
  es_beckham_law: {
    id: 'es_beckham_law',
    countryCode: 'ES',
    name: 'Beckham Law',
    summary:
      'Flat 24% income tax on employment income up to €600k (47% above) instead of progressive IRPF.',
    durationYears: 6,
    caveats: ['Not a Spanish tax resident in the previous 5 years.'],
    sourceUrl: 'https://sede.agenciatributaria.gob.es/',
  },
  it_impatriati: {
    id: 'it_impatriati',
    countryCode: 'IT',
    name: 'Impatriati Regime',
    summary: '50% of employment income exempt from IRPEF (60% with a minor child), up to €600k.',
    durationYears: 5,
    caveats: ['Not an Italian tax resident in the previous 3 years; 4-year stay commitment.'],
    sourceUrl: 'https://www.agenziaentrate.gov.it/',
  },
  pt_ifici: {
    id: 'pt_ifici',
    countryCode: 'PT',
    name: 'IFICI ("NHR 2.0")',
    summary:
      'Flat 20% IRS on qualifying tech/R&D employment income instead of progressive rates up to 48%.',
    durationYears: 10,
    caveats: [
      'Not a Portuguese tax resident in the previous 5 years; qualifying innovation/startup role.',
    ],
    sourceUrl: 'https://info.portaldasfinancas.gov.pt/',
  },
  fr_impatries: {
    id: 'fr_impatries',
    countryCode: 'FR',
    name: 'Impatriés Regime (Art. 155 B)',
    summary: '30% flat "impatriation bonus" exempt from income tax (social charges still apply).',
    durationYears: 8,
    caveats: ['Not a French tax resident in the previous 5 years; recruited from abroad.'],
    sourceUrl: 'https://www.impots.gouv.fr/',
  },
  be_impatriate: {
    id: 'be_impatriate',
    countryCode: 'BE',
    name: 'Inbound Taxpayer Regime',
    summary: '35% of gross pay as a tax-free cost allowance. Min. €70k salary.',
    minGrossAnnualEur: 70000,
    durationYears: 8,
    caveats: ['Lived >150 km from the Belgian border for the previous 5 years.'],
    sourceUrl: 'https://finance.belgium.be/',
  },
  lu_inpatriate: {
    id: 'lu_inpatriate',
    countryCode: 'LU',
    name: 'Inpatriate Regime',
    summary: '50% of gross salary exempt from income tax (capped at €400k). Min. €75k salary.',
    minGrossAnnualEur: 75000,
    durationYears: 8,
    caveats: ['Not resident within 150 km of Luxembourg in the previous 5 years.'],
    sourceUrl: 'https://impotsdirects.public.lu/',
  },
  ie_sarp: {
    id: 'ie_sarp',
    countryCode: 'IE',
    name: 'SARP',
    summary: '30% of income above €100k is exempt from income tax (USC & PRSI still apply).',
    minGrossAnnualEur: 100000,
    durationYears: 5,
    caveats: ['Assigned to Ireland by an existing multinational employer.'],
    sourceUrl: 'https://www.revenue.ie/',
  },
  dk_researcher_scheme: {
    id: 'dk_researcher_scheme',
    countryCode: 'DK',
    name: 'Researcher & Key Employee Scheme',
    summary: 'Flat 27% income tax (+8% AM contribution = 32.84% total). Min. ~DKK 80.5k/month.',
    minGrossAnnualEur: Math.ceil((80500 * 12) / 7.46),
    durationYears: 7,
    caveats: ['Not liable to Danish tax in the previous 10 years.'],
    sourceUrl: 'https://skat.dk/',
  },
  se_expert_tax: {
    id: 'se_expert_tax',
    countryCode: 'SE',
    name: 'Expert Tax (Expertskatt)',
    summary: '25% of salary is tax-exempt for qualifying foreign specialists and high earners.',
    minGrossAnnualEur: Math.ceil((118400 * 12) / 11.0),
    durationYears: 7,
    caveats: ['Not a Swedish resident in the previous 5 years.'],
    sourceUrl: 'https://www.forskarskattenamnden.se/',
  },
  fi_key_employee: {
    id: 'fi_key_employee',
    countryCode: 'FI',
    name: 'Key Employee Source Tax',
    summary: 'Flat 25% source tax instead of progressive state + municipal tax. Min. €5,800/month.',
    minGrossAnnualEur: 5800 * 12,
    durationYears: 7,
    caveats: ['Not a Finnish resident in the previous 5 years.'],
    sourceUrl: 'https://www.vero.fi/',
  },
  gr_art_5c: {
    id: 'gr_art_5c',
    countryCode: 'GR',
    name: 'Article 5C Inbound Incentive',
    summary: '50% of employment income exempt from Greek income tax for 7 years.',
    durationYears: 7,
    caveats: ['Not a Greek tax resident for 5 of the previous 6 years.'],
    sourceUrl: 'https://www.aade.gr/',
  },
  cy_50_exemption: {
    id: 'cy_50_exemption',
    countryCode: 'CY',
    name: 'Cyprus 50% Expat Exemption',
    summary: '50% of gross remuneration exempt from income tax for 17 years (min €55,000/yr).',
    minGrossAnnualEur: 55000,
    durationYears: 17,
    caveats: ['First employment in Cyprus; non-resident for 15 consecutive years prior.'],
    sourceUrl: 'https://www.mof.gov.cy/',
  },
  mt_hqp: {
    id: 'mt_hqp',
    countryCode: 'MT',
    name: 'Highly Qualified Persons (15%)',
    summary: 'Flat 15% income tax rate on qualifying gaming, fintech, and aviation tech roles.',
    minGrossAnnualEur: 95000,
    durationYears: 5,
    caveats: ['Qualifying executive/specialist contract approved by Malta Enterprise / MFSA.'],
    sourceUrl: 'https://cfr.gov.mt/',
  },
  tw_gold_card: {
    id: 'tw_gold_card',
    countryCode: 'TW',
    name: 'Taiwan Employment Gold Card',
    summary:
      '50% of salary portion above NTD 3,000,000 (~€87k) is exempt from income tax for 5 years.',
    minGrossAnnualEur: 87000,
    durationYears: 5,
    caveats: ['First-time Taiwan tax resident holding a Foreign Special Professional Gold Card.'],
    sourceUrl: 'https://goldcard.nat.gov.tw/',
  },
  kr_flat_19: {
    id: 'kr_flat_19',
    countryCode: 'KR',
    name: 'Foreign Worker 19% Flat Tax',
    summary:
      'Foreign nationals in Korea can elect a flat 19% income tax rate (+1.9% local) for 20 years.',
    durationYears: 20,
    caveats: ['Available to foreign nationals working in South Korea during their first 20 years.'],
    sourceUrl: 'https://www.nts.go.kr/',
  },
  cn_gba_15: {
    id: 'cn_gba_15',
    countryCode: 'CN',
    name: 'Greater Bay Area 15% Tax Cap',
    summary:
      'Individual income tax above 15% is subsidized/rebated for overseas high-end tech talent in Shenzhen/GBA.',
    durationYears: 5,
    caveats: ['Applies in Greater Bay Area cities (e.g. Shenzhen) for qualifying overseas talent.'],
    sourceUrl: 'https://www.sz.gov.cn/',
  },
  th_ltr_visa: {
    id: 'th_ltr_visa',
    countryCode: 'TH',
    name: 'Thailand LTR Visa (17% Flat Tax)',
    summary:
      'Flat 17% personal income tax for Highly Skilled Professionals instead of progressive rates up to 35%.',
    minGrossAnnualEur: 74000,
    durationYears: 10,
    caveats: [
      'Requires Thailand Long-Term Resident (LTR) Highly Skilled Professional visa endorsement.',
    ],
    sourceUrl: 'https://ltr.boi.go.th/',
  },
  tr_teknopark: {
    id: 'tr_teknopark',
    countryCode: 'TR',
    name: 'Teknopark R&D Tax Exemption',
    summary:
      'R&D and software engineers working inside Turkish Technology Development Zones receive an income tax exemption.',
    durationYears: 10,
    caveats: [
      'Must be employed on qualifying R&D/software projects within a designated Teknopark.',
    ],
    sourceUrl: 'https://www.sanayi.gov.tr/',
  },
  ge_it_status: {
    id: 'ge_it_status',
    countryCode: 'GE',
    name: 'International IT Company / 1% IE',
    summary:
      '5% salary tax at Georgian International IT Companies (or 1% turnover tax as an Individual Entrepreneur).',
    durationYears: 10,
    caveats: [
      'Requires employment with an International Company status entity or registered Small Business IE.',
    ],
    sourceUrl: 'https://rs.ge/',
  },
  kz_astana_hub: {
    id: 'kz_astana_hub',
    countryCode: 'KZ',
    name: 'Astana Hub 0% PIT Exemption',
    summary:
      '0% personal income tax for employees of registered Astana Hub IT technopark companies.',
    durationYears: 5,
    caveats: ['Employer must be a registered resident of Astana Hub technopark.'],
    sourceUrl: 'https://astanahub.com/',
  },
  uz_it_park: {
    id: 'uz_it_park',
    countryCode: 'UZ',
    name: 'IT Park Uzbekistan (7.5% Tax)',
    summary:
      'Reduced 7.5% flat personal income tax and 0% social tax for IT Park resident companies.',
    durationYears: 5,
    caveats: ['Employer must be a registered resident of IT Park Uzbekistan.'],
    sourceUrl: 'https://it-park.uz/',
  },
  uy_zona_franca: {
    id: 'uy_zona_franca',
    countryCode: 'UY',
    name: 'Zona Franca Flat 12% Regime',
    summary:
      'Foreign nationals working in Uruguayan Free Trade Zones (Zonas Francas) can opt for a flat 12% IRNR tax.',
    durationYears: 10,
    caveats: ['Must work for a Zona Franca entity and opt out of Uruguayan BPS social security.'],
    sourceUrl: 'https://www.gub.uy/direccion-general-impositiva/',
  },
  pr_act_60: {
    id: 'pr_act_60',
    countryCode: 'PR',
    name: 'Puerto Rico Act 60 Export Tech',
    summary:
      '4% fixed tax rate on qualifying export technology/software services distribution & 0% capital gains.',
    durationYears: 15,
    caveats: [
      'Requires bona fide Puerto Rico residency and an approved Act 60 Export Services decree.',
    ],
    sourceUrl: 'https://www.ddec.pr.gov/',
  },
};

const PERK_BY_COUNTRY: Partial<Record<CountryCode, ExpatPerkId>> = {
  NL: 'nl_30_ruling',
  ES: 'es_beckham_law',
  IT: 'it_impatriati',
  PT: 'pt_ifici',
  FR: 'fr_impatries',
  BE: 'be_impatriate',
  LU: 'lu_inpatriate',
  IE: 'ie_sarp',
  DK: 'dk_researcher_scheme',
  SE: 'se_expert_tax',
  FI: 'fi_key_employee',
  GR: 'gr_art_5c',
  CY: 'cy_50_exemption',
  MT: 'mt_hqp',
  TW: 'tw_gold_card',
  KR: 'kr_flat_19',
  CN: 'cn_gba_15',
  TH: 'th_ltr_visa',
  TR: 'tr_teknopark',
  GE: 'ge_it_status',
  KZ: 'kz_astana_hub',
  UZ: 'uz_it_park',
  UY: 'uy_zona_franca',
  PR: 'pr_act_60',
};

export function getExpatPerk(countryCode: CountryCode): ExpatPerk | null {
  const id = PERK_BY_COUNTRY[countryCode];
  return id ? EXPAT_PERKS[id] : null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

type Bracket = readonly [number, number];

function progressive(income: number, brackets: readonly Bracket[]): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

function interpolate(x: number, points: readonly (readonly [number, number])[]): number {
  if (x <= points[0][0]) return points[0][1] * Math.max(0, x / points[0][0]);
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

const pos = (n: number) => Math.max(0, n);

type Ctx = { household: HouseholdStatus; perk: boolean; region?: string };
type RuleLine = { label: string; amount: number; kind: TaxLineKind };
type RuleResult = { lines: RuleLine[]; perkApplied?: boolean };
type CountryRule = { meta: CountryTaxMeta; compute: (grossLocal: number, ctx: Ctx) => RuleResult };

const married = (h: HouseholdStatus) => h !== 'single';
const withKids = (h: HouseholdStatus) => h === 'married_kids';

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

// ─── Country rules ──────────────────────────────────────────────────────────

const RULES: Record<CountryCode, CountryRule> = {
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
};

export const COUNTRY_TAX_META: Record<CountryCode, CountryTaxMeta> = Object.fromEntries(
  Object.entries(RULES).map(([code, rule]) => [code, rule.meta])
) as Record<CountryCode, CountryTaxMeta>;

// ─── Public API ─────────────────────────────────────────────────────────────

export function calculateTax(
  grossAnnual: number,
  countryCode: CountryCode,
  applyExpatPerk = false,
  householdStatus: HouseholdStatus = 'single',
  options: TaxOptions = {}
): TaxResult {
  const rule = RULES[countryCode];
  const perk = getExpatPerk(countryCode);
  const gross = Math.max(0, grossAnnual || 0);

  if (!rule || gross === 0) {
    return {
      grossAnnual: gross,
      netAnnual: gross,
      netMonthly: Math.round(gross / 12),
      effectiveTaxRate: 0,
      taxBreakdown: [],
      perk,
      perkEligible: false,
      perkApplied: false,
    };
  }

  const fx = FX_EUR_TO_LOCAL[rule.meta.currency];
  const ctx: Ctx = {
    household: householdStatus,
    perk: applyExpatPerk && !!perk,
    region: options.region,
  };
  const result = rule.compute(gross * fx, ctx);

  const taxBreakdown: TaxLine[] = result.lines
    .map((l) => ({ ...l, amount: Math.round(Math.max(0, l.amount) / fx) }))
    .filter((l) => l.amount > 0);

  const totalDeductions = Math.min(
    gross,
    taxBreakdown.reduce((sum, l) => sum + l.amount, 0)
  );
  const netAnnual = Math.round(gross - totalDeductions);

  const perkApplied = !!result.perkApplied;
  const perkEligible = perk
    ? perkApplied ||
      (!applyExpatPerk && !!rule.compute(gross * fx, { ...ctx, perk: true }).perkApplied)
    : false;

  return {
    grossAnnual: gross,
    netAnnual,
    netMonthly: Math.round(netAnnual / 12),
    effectiveTaxRate: Math.round((totalDeductions / gross) * 10000) / 10000,
    taxBreakdown,
    perk,
    perkEligible,
    perkApplied,
  };
}
