// ─────────────────────────────────────────────────────────────────────────────
// Core domain types for kept. (Global Tech Compensation, Taxes & Net Kept)
// ─────────────────────────────────────────────────────────────────────────────

/** A [min, max] ballpark range (e.g. P25–P75 market band), rounded to clean increments. */
export type NumRange = [number, number];

/** The 5 core tech roles modelled across every city. */
export const ROLES = [
    'software_engineer',
    'product_manager',
    'data_scientist',
    'devops_engineer',
    'product_designer',
] as const;
export type RoleId = (typeof ROLES)[number];

/** The 4 seniority levels modelled across every role. */
export const LEVELS = ['junior', 'mid', 'senior', 'lead'] as const;
export type LevelId = (typeof LEVELS)[number];

export const ROLE_LABELS: Record<RoleId, string> = {
    software_engineer: 'Software Engineer',
    product_manager: 'Product Manager',
    data_scientist: 'Data Scientist',
    devops_engineer: 'DevOps / Platform Engineer',
    product_designer: 'Product Designer',
};

export const LEVEL_LABELS: Record<LevelId, string> = {
    junior: 'Junior (0–2y)',
    mid: 'Mid-Level (3–5y)',
    senior: 'Senior (6–8y)',
    lead: 'Lead / Staff (8+y)',
};

/**
 * Key into the salary/savings matrices: `${role}_${level}`.
 * `average` is allowed on either side (e.g. `average_senior`, `software_engineer_average`,
 * `average_average`) and is pre-computed for every city.
 */
export type RoleKey = `${RoleId | 'average'}_${LevelId | 'average'}`;

export type HouseholdStatus = 'single' | 'married' | 'married_kids';

export type LifestyleMode = 'monk' | 'citizen' | 'baller';

export const LIFESTYLE_LABELS: Record<LifestyleMode, { title: string; subtitle: string; icon: string }> = {
    monk: {
        title: 'Monk',
        subtitle: 'Frugal outer rent, meal prepping, minimal spending (~25% lower expenses)',
        icon: '🧘',
    },
    citizen: {
        title: 'Citizen',
        subtitle: 'Standard balanced urban rent and normal lifestyle benchmark',
        icon: '☕',
    },
    baller: {
        title: 'Baller',
        subtitle: 'Prime central flat, dining out, nightlife (~40% higher living)',
        icon: '🍾',
    },
};

export const USER_PROFILE_STORAGE_KEY = 'kept_user_profile_v1';
export const MAP_SESSION_STORAGE_KEY = 'kept_map_session_v1';

/**
 * Anonymous, locally-persisted user profile configured during onboarding or in the control bar.
 */
export type UserProfile = {
    role: RoleId;
    level: LevelId;
    /** City name (e.g. 'Amsterdam') or '' for 'Exploring / No Baseline'. */
    baselineCity: string;
    household: HouseholdStatus;
    lifestyle?: LifestyleMode;
    applyExpatPerk: boolean;
    /** Optional custom gross annual salary in EUR; overrides baselineCity's modelled salary when set. */
    customGrossAnnual?: number | null;
};

/**
 * Safely validates and migrates a raw user profile object (e.g. from localStorage),
 * ensuring unknown or legacy keys never crash the UI.
 */
export function sanitizeUserProfile(raw: unknown): UserProfile | null {
    if (!raw || typeof raw !== 'object') return null;
    const obj = raw as Record<string, unknown>;

    const role: RoleId = ROLES.includes(obj.role as RoleId)
        ? (obj.role as RoleId)
        : 'software_engineer';
    const level: LevelId = LEVELS.includes(obj.level as LevelId)
        ? (obj.level as LevelId)
        : 'senior';
    const household: HouseholdStatus =
        obj.household === 'married' || obj.household === 'married_kids'
            ? obj.household
            : 'single';

    let lifestyle: LifestyleMode = 'citizen';
    if (obj.lifestyle === 'monk' || obj.lifestyle === 'citizen' || obj.lifestyle === 'baller') {
        lifestyle = obj.lifestyle;
    } else if (obj.lifestyle === 'lavish') {
        lifestyle = 'baller';
    } else if (obj.lifestyle === 'civilian') {
        lifestyle = 'citizen';
    }

    const baselineCity = typeof obj.baselineCity === 'string' ? obj.baselineCity : 'Amsterdam';
    const applyExpatPerk = Boolean(obj.applyExpatPerk);
    const customGrossAnnual =
        typeof obj.customGrossAnnual === 'number' &&
        Number.isFinite(obj.customGrossAnnual) &&
        obj.customGrossAnnual > 0
            ? obj.customGrossAnnual
            : null;

    return {
        role,
        level,
        baselineCity,
        household,
        lifestyle,
        applyExpatPerk,
        customGrossAnnual,
    };
}

export type EuropeRegion =
    | 'western'
    | 'northern'
    | 'southern'
    | 'central_eastern'
    | 'north_america'
    | 'latin_america'
    | 'east_asia'
    | 'southeast_asia'
    | 'south_asia'
    | 'oceania'
    | 'middle_east'
    | 'eurasia_caucasus'
    | 'africa';

export type MacroRegion =
    | 'all'
    | 'europe'
    | 'north_america'
    | 'latin_america'
    | 'asia_pacific'
    | 'middle_east_eurasia'
    | 'africa';

export const MACRO_REGION_LABELS: Record<MacroRegion, string> = {
    all: 'All World (200 Hubs)',
    europe: 'Europe',
    north_america: 'North America',
    asia_pacific: 'Asia-Pacific',
    middle_east_eurasia: 'Middle East & Eurasia',
    latin_america: 'Latin America & Caribbean',
    africa: 'Africa',
};

export function getMacroRegion(region: EuropeRegion): Exclude<MacroRegion, 'all'> {
    switch (region) {
        case 'western':
        case 'northern':
        case 'southern':
        case 'central_eastern':
            return 'europe';
        case 'north_america':
            return 'north_america';
        case 'latin_america':
            return 'latin_america';
        case 'east_asia':
        case 'southeast_asia':
        case 'south_asia':
        case 'oceania':
            return 'asia_pacific';
        case 'middle_east':
        case 'eurasia_caucasus':
            return 'middle_east_eurasia';
        case 'africa':
            return 'africa';
    }
}

export type CountryCode =
    // Original 26 European jurisdictions
    | 'NL' | 'GB' | 'IE' | 'FR' | 'BE' | 'LU' | 'DE' | 'CH' | 'AT'
    | 'SE' | 'DK' | 'NO' | 'FI'
    | 'ES' | 'PT' | 'IT' | 'GR'
    | 'PL' | 'CZ' | 'HU' | 'RO' | 'EE' | 'LV' | 'LT' | 'BG' | 'RS'
    // Additional European / Mediterranean jurisdictions
    | 'IS' | 'HR' | 'CY' | 'MT'
    // North America
    | 'US' | 'CA'
    // Latin America & Caribbean
    | 'BR' | 'MX' | 'AR' | 'CO' | 'CL' | 'UY' | 'CR' | 'PA' | 'PE' | 'PR' | 'DO' | 'GT' | 'KY'
    // Asia-Pacific
    | 'JP' | 'KR' | 'TW' | 'SG' | 'HK' | 'CN'
    | 'MY' | 'TH' | 'VN' | 'ID' | 'PH'
    | 'IN' | 'LK' | 'PK'
    | 'AU' | 'NZ'
    // Middle East, Caucasus & Central Asia
    | 'AE' | 'SA' | 'QA' | 'BH' | 'OM' | 'IL' | 'JO' | 'TR'
    | 'GE' | 'AM' | 'KZ' | 'UZ'
    // Africa
    | 'ZA' | 'KE' | 'NG' | 'EG' | 'MA' | 'TN' | 'RW' | 'GH' | 'MU';

export type CurrencyCode =
    | 'EUR' | 'GBP' | 'CHF' | 'SEK' | 'DKK' | 'NOK' | 'PLN' | 'CZK' | 'HUF' | 'RON' | 'RSD'
    | 'USD' | 'CAD' | 'AUD' | 'NZD' | 'SGD' | 'HKD' | 'JPY' | 'KRW' | 'TWD' | 'CNY'
    | 'INR' | 'AED' | 'SAR' | 'ILS' | 'BRL' | 'MXN' | 'ZAR';

export type ExpatPerkId =
    | 'nl_30_ruling'
    | 'es_beckham_law'
    | 'it_impatriati'
    | 'pt_ifici'
    | 'fr_impatries'
    | 'be_impatriate'
    | 'lu_inpatriate'
    | 'ie_sarp'
    | 'dk_researcher_scheme'
    | 'se_expert_tax'
    | 'fi_key_employee'
    | 'gr_art_5c'
    | 'cy_50_exemption'
    | 'mt_hqp'
    | 'tw_gold_card'
    | 'kr_flat_19'
    | 'cn_gba_15'
    | 'th_ltr_visa'
    | 'tr_teknopark'
    | 'ge_it_status'
    | 'kz_astana_hub'
    | 'uz_it_park'
    | 'uy_zona_franca'
    | 'pr_act_60';

/** Metadata for a country's inbound-worker or tech-zone tax incentive (users can toggle it on/off). */
export type ExpatPerk = {
    id: ExpatPerkId;
    countryCode: CountryCode;
    name: string;
    /** One-line, user-facing description of the mechanic. */
    summary: string;
    /** Minimum gross annual salary in EUR to qualify (engine enforces this). */
    minGrossAnnualEur?: number;
    durationYears: number;
    /** Eligibility caveats the engine cannot verify (prior residency, qualifications…). */
    caveats: string[];
    sourceUrl: string;
};

/**
 * Fully computed city record consumed by the map/UI.
 * Monetary values in the matrices are MONTHLY EUR (annual / 12), rounded to clean ballpark increments.
 * Range fields (`*Range`) store [low, high] ballpark bands (P25–P75) so the UI displays realistic
 * ranges rather than false-precision single numbers.
 */
export type CityData = {
    id: string;
    name: string;
    country: string;
    countryCode: CountryCode;
    region: EuropeRegion;
    lat: number;
    lng: number;
    /** Midpoint monthly gross EUR (used for sorting/filtering). */
    salaryGross: Record<string, number>;
    /** Ballpark [min, max] monthly gross EUR. */
    salaryGrossRange: Record<string, NumRange>;
    /** Midpoint monthly net EUR. */
    salaryNet: Record<string, number>;
    /** Ballpark [min, max] monthly net EUR. */
    salaryNetRange: Record<string, NumRange>;
    /** Effective total deduction rate (tax + employee social security), 0–1. */
    effectiveTaxRate: Record<string, number>;
    /** Ballpark [min, max] effective deduction rate, 0–1. */
    effectiveTaxRateRange: Record<string, NumRange>;
    /** Midpoint monthly 1BR rent in EUR. */
    rent: number;
    /** Ballpark [min, max] monthly 1BR rent in EUR (outer/modest to prime central). */
    rentRange: NumRange;
    rentCenter: number;
    rentOuter: number;
    /** Midpoint monthly non-rent cost of living for a single person in EUR. */
    living: number;
    /** Ballpark [min, max] monthly non-rent cost of living in EUR. */
    livingRange: NumRange;
    /** Midpoint monthly kept savings in EUR (drives heatmap rank & color scale). */
    savings: Record<string, number>;
    /** Ballpark [min, max] monthly kept savings in EUR (displayed across the UI). */
    savingsRange: Record<string, NumRange>;
    /** Precomputed local purchasing power multiple (Net Monthly / [Rent + Living]). */
    purchasingPower: Record<string, number>;
    /** Ballpark [min, max] local purchasing power multiple band. */
    purchasingPowerRange: Record<string, NumRange>;
    sunshine: number; // annual sunshine hours
    expatPerk: ExpatPerk | null;
    /** Highlighted sleeper/underdog hub with unexpectedly strong net kept purchasing power. */
    isUnderdog?: boolean;
    /** Short context badge explaining why this hub is notable or an underdog. */
    underdogTag?: string;
    isArbitrageBase?: boolean;
    communityCounts?: Record<string, number>;
};
