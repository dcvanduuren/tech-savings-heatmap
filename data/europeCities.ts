/**
 * ─────────────────────────────────────────────────────────────────────────────
 * kept. — Global 200 Tech Hubs & Underdogs Dataset (2026 Ballpark Range Engine)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * 200 cities · 62 countries · 5 roles × 4 seniority levels.
 *   - 41 re-calibrated European tech hubs
 *   - 159 global tech hubs & high-kept sleeper "underdogs" across North America,
 *     Asia-Pacific, Middle East, Eurasia/Caucasus, Latin America, and Africa.
 *
 * BALLPARK RANGE MODEL
 *   Instead of false-precision single numbers, every city models realistic P25–P75
 *   market bands for Gross Salary, Net Take-Home, 1BR Rent, Living Costs, and
 *   Monthly Kept Savings. All figures are rounded to clean ballpark increments.
 */

import {
    CityData,
    CountryCode,
    EuropeRegion,
    HouseholdStatus,
    LEVELS,
    LevelId,
    LifestyleMode,
    NumRange,
    ROLES,
    RoleId,
    RoleKey,
} from '../types/city';
import { calculateTax, getExpatPerk, COUNTRY_TAX_META } from './taxRules';
import { roundBallpark } from '../utils/formatRange';

// ─── Model parameters ───────────────────────────────────────────────────────

export const ROLE_FACTOR: Record<RoleId, number> = {
    software_engineer: 1.0,
    product_manager: 1.05,
    data_scientist: 1.0,
    devops_engineer: 1.02,
    product_designer: 0.86,
};

export type PayCurve = 'compressed' | 'standard' | 'steep';

export const PAY_CURVES: Record<PayCurve, Record<LevelId, number>> = {
    compressed: { junior: 0.72, mid: 1.0, senior: 1.28, lead: 1.55 },
    standard: { junior: 0.66, mid: 1.0, senior: 1.35, lead: 1.68 },
    steep: { junior: 0.58, mid: 1.0, senior: 1.45, lead: 1.85 },
};

export type CityProfile = {
    id: string;
    name: string;
    countryCode: CountryCode;
    region: EuropeRegion;
    /** Sub-national tax region passed to the engine (US states, CA provinces, CH cantons, ES/IT). */
    taxRegion?: string;
    lat: number;
    lng: number;
    /** Mid-level Software Engineer annual gross midpoint, EUR (triangulated 2025–26 market data). */
    baseSalary: number;
    /** Optional explicit [min, max] annual gross range for mid-level SWE; defaults to ±16% around baseSalary. */
    baseSalaryRange?: NumRange;
    payCurve: PayCurve;
    roleAdjust?: Partial<Record<RoleId, number>>;
    /** Monthly 1BR rent band: outer = modest/inner-suburb, center = prime central. */
    rent: { center: number; outer: number };
    /** Midpoint monthly non-rent living costs for a single person, EUR. */
    living: number;
    /** Optional explicit [min, max] monthly living cost range; defaults to ±14% around living. */
    livingRange?: NumRange;
    sunshine: number;
    /** Highlighted unexpected sleeper hub where net kept purchasing power punches above its weight. */
    isUnderdog?: boolean;
    /** Short reason why this hub is an unexpected winner or notable tech hub. */
    underdogTag?: string;
};

// ─── Raw 200 Global City Profiles ───────────────────────────────────────────

export const CITY_PROFILES: CityProfile[] = [
    // ══════════════════════════════════════════════════════════════════════════
    // 1. EUROPE — 41 Re-Calibrated Tech Hubs (2025/2026 Market Ranges)
    // ══════════════════════════════════════════════════════════════════════════

    // ── Western Europe (17) ──
    { id: 'london', name: 'London', countryCode: 'GB', region: 'western', lat: 51.5074, lng: -0.1278, baseSalary: 92000, baseSalaryRange: [76000, 112000], payCurve: 'steep', roleAdjust: { product_manager: 1.04 }, rent: { center: 2650, outer: 1900 }, living: 1350, sunshine: 1633 },
    { id: 'manchester', name: 'Manchester', countryCode: 'GB', region: 'western', lat: 53.4808, lng: -2.2426, baseSalary: 68000, baseSalaryRange: [56000, 82000], payCurve: 'steep', rent: { center: 1400, outer: 1050 }, living: 1050, sunshine: 1416, isUnderdog: true, underdogTag: 'UK North Tech Hub · 45% Lower Rent than London' },
    { id: 'dublin', name: 'Dublin', countryCode: 'IE', region: 'western', lat: 53.3498, lng: -6.2603, baseSalary: 84000, baseSalaryRange: [70000, 100000], payCurve: 'standard', rent: { center: 2400, outer: 1850 }, living: 1250, sunshine: 1424 },
    { id: 'amsterdam', name: 'Amsterdam', countryCode: 'NL', region: 'western', lat: 52.3676, lng: 4.9041, baseSalary: 82000, baseSalaryRange: [68000, 98000], payCurve: 'standard', rent: { center: 2300, outer: 1700 }, living: 1200, sunshine: 1662 },
    { id: 'rotterdam', name: 'Rotterdam', countryCode: 'NL', region: 'western', lat: 51.9244, lng: 4.4777, baseSalary: 68000, baseSalaryRange: [58000, 80000], payCurve: 'standard', rent: { center: 1650, outer: 1250 }, living: 1100, sunshine: 1600 },
    { id: 'eindhoven', name: 'Eindhoven', countryCode: 'NL', region: 'western', lat: 51.4416, lng: 5.4697, baseSalary: 74000, baseSalaryRange: [64000, 86000], payCurve: 'standard', rent: { center: 1500, outer: 1150 }, living: 1050, sunshine: 1650, isUnderdog: true, underdogTag: 'ASML Brainport Deep-Tech · 30% Ruling + Modest Rent' },
    { id: 'paris', name: 'Paris', countryCode: 'FR', region: 'western', lat: 48.8566, lng: 2.3522, baseSalary: 66000, baseSalaryRange: [55000, 80000], payCurve: 'standard', rent: { center: 1650, outer: 1200 }, living: 1200, sunshine: 1662 },
    { id: 'lyon', name: 'Lyon', countryCode: 'FR', region: 'western', lat: 45.764, lng: 4.8357, baseSalary: 52000, baseSalaryRange: [44000, 62000], payCurve: 'standard', rent: { center: 1000, outer: 750 }, living: 1000, sunshine: 2000 },
    { id: 'brussels', name: 'Brussels', countryCode: 'BE', region: 'western', lat: 50.8503, lng: 4.3517, baseSalary: 64000, baseSalaryRange: [54000, 75000], payCurve: 'compressed', rent: { center: 1250, outer: 950 }, living: 1100, sunshine: 1546 },
    { id: 'luxembourg', name: 'Luxembourg', countryCode: 'LU', region: 'western', lat: 49.6116, lng: 6.1319, baseSalary: 84000, baseSalaryRange: [72000, 98000], payCurve: 'standard', rent: { center: 2000, outer: 1550 }, living: 1250, sunshine: 1630 },
    { id: 'berlin', name: 'Berlin', countryCode: 'DE', region: 'western', lat: 52.52, lng: 13.405, baseSalary: 78000, baseSalaryRange: [65000, 92000], payCurve: 'standard', rent: { center: 1500, outer: 1050 }, living: 1050, sunshine: 1626 },
    { id: 'munich', name: 'Munich', countryCode: 'DE', region: 'western', lat: 48.1351, lng: 11.582, baseSalary: 86000, baseSalaryRange: [74000, 100000], payCurve: 'standard', rent: { center: 1850, outer: 1400 }, living: 1150, sunshine: 1708 },
    { id: 'hamburg', name: 'Hamburg', countryCode: 'DE', region: 'western', lat: 53.5511, lng: 9.9937, baseSalary: 74000, baseSalaryRange: [62000, 86000], payCurve: 'standard', rent: { center: 1350, outer: 1000 }, living: 1100, sunshine: 1582 },
    { id: 'frankfurt', name: 'Frankfurt', countryCode: 'DE', region: 'western', lat: 50.1109, lng: 8.6821, baseSalary: 80000, baseSalaryRange: [68000, 94000], payCurve: 'standard', rent: { center: 1450, outer: 1100 }, living: 1100, sunshine: 1662 },
    { id: 'zurich', name: 'Zurich', countryCode: 'CH', region: 'western', taxRegion: 'ZH', lat: 47.3769, lng: 8.5417, baseSalary: 145000, baseSalaryRange: [125000, 170000], payCurve: 'standard', rent: { center: 2650, outer: 2000 }, living: 1900, sunshine: 1566 },
    { id: 'geneva', name: 'Geneva', countryCode: 'CH', region: 'western', taxRegion: 'GE', lat: 46.2044, lng: 6.1432, baseSalary: 132000, baseSalaryRange: [114000, 154000], payCurve: 'standard', rent: { center: 2550, outer: 1950 }, living: 1850, sunshine: 1900 },
    { id: 'vienna', name: 'Vienna', countryCode: 'AT', region: 'western', lat: 48.2082, lng: 16.3738, baseSalary: 66000, baseSalaryRange: [56000, 78000], payCurve: 'compressed', rent: { center: 1100, outer: 800 }, living: 1050, sunshine: 1930 },

    // ── Northern Europe (4) ──
    { id: 'stockholm', name: 'Stockholm', countryCode: 'SE', region: 'northern', lat: 59.3293, lng: 18.0686, baseSalary: 64000, baseSalaryRange: [54000, 76000], payCurve: 'compressed', rent: { center: 1450, outer: 1050 }, living: 1100, sunshine: 1803 },
    { id: 'copenhagen', name: 'Copenhagen', countryCode: 'DK', region: 'northern', lat: 55.6761, lng: 12.5683, baseSalary: 86000, baseSalaryRange: [74000, 100000], payCurve: 'compressed', rent: { center: 1700, outer: 1300 }, living: 1350, sunshine: 1630 },
    { id: 'oslo', name: 'Oslo', countryCode: 'NO', region: 'northern', lat: 59.9139, lng: 10.7522, baseSalary: 72000, baseSalaryRange: [62000, 84000], payCurve: 'compressed', rent: { center: 1500, outer: 1150 }, living: 1350, sunshine: 1668 },
    { id: 'helsinki', name: 'Helsinki', countryCode: 'FI', region: 'northern', lat: 60.1699, lng: 24.9384, baseSalary: 66000, baseSalaryRange: [56000, 78000], payCurve: 'compressed', rent: { center: 1200, outer: 900 }, living: 1100, sunshine: 1858 },

    // ── Southern Europe (8) ──
    { id: 'madrid', name: 'Madrid', countryCode: 'ES', region: 'southern', taxRegion: 'MD', lat: 40.4168, lng: -3.7038, baseSalary: 54000, baseSalaryRange: [44000, 66000], payCurve: 'steep', rent: { center: 1500, outer: 1100 }, living: 900, sunshine: 2769 },
    { id: 'barcelona', name: 'Barcelona', countryCode: 'ES', region: 'southern', taxRegion: 'CT', lat: 41.3874, lng: 2.1686, baseSalary: 54000, baseSalaryRange: [44000, 66000], payCurve: 'steep', rent: { center: 1500, outer: 1100 }, living: 950, sunshine: 2524 },
    { id: 'valencia', name: 'Valencia', countryCode: 'ES', region: 'southern', taxRegion: 'VC', lat: 39.4699, lng: -0.3763, baseSalary: 44000, baseSalaryRange: [36000, 54000], payCurve: 'steep', rent: { center: 1150, outer: 850 }, living: 800, sunshine: 2696, isUnderdog: true, underdogTag: 'Mediterranean Tech Hub · 35% Lower Rent than Barcelona' },
    { id: 'lisbon', name: 'Lisbon', countryCode: 'PT', region: 'southern', lat: 38.7223, lng: -9.1393, baseSalary: 44000, baseSalaryRange: [35000, 55000], payCurve: 'steep', rent: { center: 1500, outer: 1050 }, living: 850, sunshine: 2799 },
    { id: 'porto', name: 'Porto', countryCode: 'PT', region: 'southern', lat: 41.1579, lng: -8.6291, baseSalary: 39000, baseSalaryRange: [31000, 48000], payCurve: 'steep', rent: { center: 1150, outer: 850 }, living: 780, sunshine: 2468, isUnderdog: true, underdogTag: 'Atlantic Tech Hub · IFICI Tax Incentive & Alternative to Lisbon' },
    { id: 'milan', name: 'Milan', countryCode: 'IT', region: 'southern', taxRegion: 'MI', lat: 45.4642, lng: 9.19, baseSalary: 48000, baseSalaryRange: [40000, 58000], payCurve: 'standard', rent: { center: 1550, outer: 1100 }, living: 1000, sunshine: 1915 },
    { id: 'rome', name: 'Rome', countryCode: 'IT', region: 'southern', taxRegion: 'RM', lat: 41.9028, lng: 12.4964, baseSalary: 43000, baseSalaryRange: [35000, 52000], payCurve: 'standard', rent: { center: 1300, outer: 900 }, living: 950, sunshine: 2473 },
    { id: 'athens', name: 'Athens', countryCode: 'GR', region: 'southern', lat: 37.9838, lng: 23.7275, baseSalary: 36000, baseSalaryRange: [28000, 45000], payCurve: 'steep', rent: { center: 800, outer: 580 }, living: 750, sunshine: 2771, isUnderdog: true, underdogTag: 'Emerging Tech Hub · 50% Tax Relief for 7 Years' },

    // ── Central & Eastern Europe (12) ──
    { id: 'warsaw', name: 'Warsaw', countryCode: 'PL', region: 'central_eastern', lat: 52.2297, lng: 21.0122, baseSalary: 52000, baseSalaryRange: [42000, 64000], payCurve: 'steep', rent: { center: 1100, outer: 800 }, living: 800, sunshine: 1573 },
    { id: 'krakow', name: 'Kraków', countryCode: 'PL', region: 'central_eastern', lat: 50.0647, lng: 19.945, baseSalary: 48000, baseSalaryRange: [39000, 59000], payCurve: 'steep', rent: { center: 950, outer: 700 }, living: 750, sunshine: 1550, isUnderdog: true, underdogTag: 'CEE Tech Engine · Google/Cisco Hub, 12% IP Box & Low Rent' },
    { id: 'wroclaw', name: 'Wrocław', countryCode: 'PL', region: 'central_eastern', lat: 51.1079, lng: 17.0385, baseSalary: 46000, baseSalaryRange: [37000, 56000], payCurve: 'steep', rent: { center: 850, outer: 650 }, living: 720, sunshine: 1680 },
    { id: 'prague', name: 'Prague', countryCode: 'CZ', region: 'central_eastern', lat: 50.0755, lng: 14.4378, baseSalary: 54000, baseSalaryRange: [44000, 65000], payCurve: 'steep', rent: { center: 1150, outer: 850 }, living: 850, sunshine: 1668 },
    { id: 'budapest', name: 'Budapest', countryCode: 'HU', region: 'central_eastern', lat: 47.4979, lng: 19.0402, baseSalary: 40000, baseSalaryRange: [32000, 50000], payCurve: 'steep', rent: { center: 700, outer: 520 }, living: 700, sunshine: 1988, isUnderdog: true, underdogTag: 'Danube Tech Hub · High Developer Density & 3.2× Local Purchasing Power' },
    { id: 'bucharest', name: 'Bucharest', countryCode: 'RO', region: 'central_eastern', lat: 44.4268, lng: 26.1025, baseSalary: 44000, baseSalaryRange: [35000, 54000], payCurve: 'steep', rent: { center: 700, outer: 500 }, living: 680, sunshine: 2115 },
    { id: 'cluj', name: 'Cluj-Napoca', countryCode: 'RO', region: 'central_eastern', lat: 46.7712, lng: 23.6236, baseSalary: 42000, baseSalaryRange: [34000, 51000], payCurve: 'steep', rent: { center: 650, outer: 480 }, living: 650, sunshine: 2000 },
    { id: 'tallinn', name: 'Tallinn', countryCode: 'EE', region: 'central_eastern', lat: 59.437, lng: 24.7536, baseSalary: 54000, baseSalaryRange: [44000, 65000], payCurve: 'steep', rent: { center: 850, outer: 620 }, living: 850, sunshine: 1826, isUnderdog: true, underdogTag: 'Unicorn Capital per Capita (Wise, Bolt) · Flat Tax & Affordable Living' },
    { id: 'riga', name: 'Riga', countryCode: 'LV', region: 'central_eastern', lat: 56.9496, lng: 24.1052, baseSalary: 42000, baseSalaryRange: [34000, 51000], payCurve: 'steep', rent: { center: 650, outer: 460 }, living: 750, sunshine: 1757, isUnderdog: true, underdogTag: 'Baltic Deep-Tech Hub · Accessible European Rent with Strong Tech Salaries' },
    { id: 'vilnius', name: 'Vilnius', countryCode: 'LT', region: 'central_eastern', lat: 54.6872, lng: 25.2797, baseSalary: 48000, baseSalaryRange: [39000, 58000], payCurve: 'steep', rent: { center: 800, outer: 580 }, living: 750, sunshine: 1680, isUnderdog: true, underdogTag: 'Fintech Capital of the Baltics (Revolut EU Base) · Flat Tech Taxes' },
    { id: 'sofia', name: 'Sofia', countryCode: 'BG', region: 'central_eastern', lat: 42.6977, lng: 23.3219, baseSalary: 44000, baseSalaryRange: [35000, 54000], payCurve: 'steep', rent: { center: 680, outer: 500 }, living: 650, sunshine: 2177, isUnderdog: true, underdogTag: '10% Flat Tax + Capped Social Security · High Net Kept' },
    { id: 'belgrade', name: 'Belgrade', countryCode: 'RS', region: 'central_eastern', lat: 44.7866, lng: 20.4489, baseSalary: 40000, baseSalaryRange: [32000, 50000], payCurve: 'steep', rent: { center: 750, outer: 520 }, living: 650, sunshine: 2112 },

    // ══════════════════════════════════════════════════════════════════════════
    // 2. NORTH AMERICA — 50 US & Canadian Tech Hubs
    // ══════════════════════════════════════════════════════════════════════════

    // ── US Major Hubs (14) ──
    { id: 'san-francisco', name: 'San Francisco', countryCode: 'US', region: 'north_america', taxRegion: 'CA', lat: 37.7749, lng: -122.4194, baseSalary: 195000, baseSalaryRange: [162000, 235000], payCurve: 'steep', rent: { center: 3250, outer: 2500 }, living: 1650, sunshine: 3062 },
    { id: 'san-jose', name: 'San Jose', countryCode: 'US', region: 'north_america', taxRegion: 'CA', lat: 37.3382, lng: -121.8863, baseSalary: 200000, baseSalaryRange: [165000, 242000], payCurve: 'steep', rent: { center: 2950, outer: 2350 }, living: 1600, sunshine: 3100 },
    { id: 'seattle', name: 'Seattle', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 47.6062, lng: -122.3321, baseSalary: 185000, baseSalaryRange: [152000, 222000], payCurve: 'steep', rent: { center: 2250, outer: 1750 }, living: 1450, sunshine: 2170 },
    { id: 'bellevue', name: 'Bellevue', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 47.6101, lng: -122.2015, baseSalary: 188000, baseSalaryRange: [155000, 226000], payCurve: 'steep', rent: { center: 2350, outer: 1850 }, living: 1450, sunshine: 2170 },
    { id: 'new-york', name: 'New York City', countryCode: 'US', region: 'north_america', taxRegion: 'NY', lat: 40.7128, lng: -74.006, baseSalary: 175000, baseSalaryRange: [145000, 212000], payCurve: 'steep', rent: { center: 3700, outer: 2650 }, living: 1750, sunshine: 2535 },
    { id: 'austin', name: 'Austin', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 30.2672, lng: -97.7431, baseSalary: 142000, baseSalaryRange: [118000, 170000], payCurve: 'steep', rent: { center: 1750, outer: 1300 }, living: 1250, sunshine: 2650 },
    { id: 'boston', name: 'Boston', countryCode: 'US', region: 'north_america', taxRegion: 'MA', lat: 42.3601, lng: -71.0589, baseSalary: 152000, baseSalaryRange: [126000, 182000], payCurve: 'standard', rent: { center: 2750, outer: 2100 }, living: 1450, sunshine: 2634 },
    { id: 'los-angeles', name: 'Los Angeles', countryCode: 'US', region: 'north_america', taxRegion: 'CA', lat: 34.0522, lng: -118.2437, baseSalary: 155000, baseSalaryRange: [128000, 186000], payCurve: 'steep', rent: { center: 2550, outer: 1950 }, living: 1500, sunshine: 3254 },
    { id: 'san-diego', name: 'San Diego', countryCode: 'US', region: 'north_america', taxRegion: 'CA', lat: 32.7157, lng: -117.1611, baseSalary: 145000, baseSalaryRange: [122000, 172000], payCurve: 'standard', rent: { center: 2450, outer: 1900 }, living: 1400, sunshine: 3055 },
    { id: 'washington-dc', name: 'Washington D.C.', countryCode: 'US', region: 'north_america', taxRegion: 'VA', lat: 38.9072, lng: -77.0369, baseSalary: 146000, baseSalaryRange: [122000, 174000], payCurve: 'standard', rent: { center: 2250, outer: 1750 }, living: 1400, sunshine: 2528 },
    { id: 'chicago', name: 'Chicago', countryCode: 'US', region: 'north_america', taxRegion: 'IL', lat: 41.8781, lng: -87.6298, baseSalary: 138000, baseSalaryRange: [115000, 165000], payCurve: 'standard', rent: { center: 1950, outer: 1450 }, living: 1300, sunshine: 2508 },
    { id: 'denver', name: 'Denver', countryCode: 'US', region: 'north_america', taxRegion: 'CO', lat: 39.7392, lng: -104.9903, baseSalary: 136000, baseSalaryRange: [114000, 162000], payCurve: 'standard', rent: { center: 1800, outer: 1400 }, living: 1300, sunshine: 3106 },
    { id: 'atlanta', name: 'Atlanta', countryCode: 'US', region: 'north_america', taxRegion: 'GA', lat: 33.749, lng: -84.388, baseSalary: 132000, baseSalaryRange: [110000, 158000], payCurve: 'standard', rent: { center: 1700, outer: 1300 }, living: 1250, sunshine: 2738 },
    { id: 'miami', name: 'Miami', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 25.7617, lng: -80.1918, baseSalary: 134000, baseSalaryRange: [110000, 162000], payCurve: 'steep', rent: { center: 2450, outer: 1850 }, living: 1400, sunshine: 3154 },

    // ── US High-Kept Regional Tech Hubs (26) ──
    { id: 'dallas', name: 'Dallas', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 32.7767, lng: -96.797, baseSalary: 134000, baseSalaryRange: [112000, 160000], payCurve: 'standard', rent: { center: 1600, outer: 1250 }, living: 1200, sunshine: 2850 },
    { id: 'houston', name: 'Houston', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 29.7604, lng: -95.3698, baseSalary: 130000, baseSalaryRange: [108000, 155000], payCurve: 'standard', rent: { center: 1450, outer: 1100 }, living: 1150, sunshine: 2578 },
    { id: 'san-antonio', name: 'San Antonio', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 29.4241, lng: -98.4936, baseSalary: 118000, baseSalaryRange: [98000, 142000], payCurve: 'standard', rent: { center: 1250, outer: 950 }, living: 1100, sunshine: 2630 },
    { id: 'raleigh', name: 'Raleigh-Durham', countryCode: 'US', region: 'north_america', taxRegion: 'NC', lat: 35.7796, lng: -78.6382, baseSalary: 135000, baseSalaryRange: [112000, 162000], payCurve: 'standard', rent: { center: 1500, outer: 1150 }, living: 1150, sunshine: 2651, isUnderdog: true, underdogTag: 'Research Triangle Park · Tier-1 Tech Pay with >3× Cost-of-Living Surplus' },
    { id: 'charlotte', name: 'Charlotte', countryCode: 'US', region: 'north_america', taxRegion: 'NC', lat: 35.2271, lng: -80.8431, baseSalary: 130000, baseSalaryRange: [108000, 155000], payCurve: 'standard', rent: { center: 1550, outer: 1200 }, living: 1150, sunshine: 2680 },
    { id: 'salt-lake-city', name: 'Salt Lake City', countryCode: 'US', region: 'north_america', taxRegion: 'UT', lat: 40.7608, lng: -111.891, baseSalary: 130000, baseSalaryRange: [108000, 156000], payCurve: 'standard', rent: { center: 1500, outer: 1150 }, living: 1150, sunshine: 3029, isUnderdog: true, underdogTag: '"Silicon Slopes" · High US Disposable Income without Coastal Rent' },
    { id: 'phoenix', name: 'Phoenix', countryCode: 'US', region: 'north_america', taxRegion: 'AZ', lat: 33.4484, lng: -112.074, baseSalary: 128000, baseSalaryRange: [106000, 154000], payCurve: 'standard', rent: { center: 1500, outer: 1150 }, living: 1200, sunshine: 3872 },
    { id: 'pittsburgh', name: 'Pittsburgh', countryCode: 'US', region: 'north_america', taxRegion: 'PA', lat: 40.4406, lng: -79.9959, baseSalary: 132000, baseSalaryRange: [110000, 160000], payCurve: 'steep', rent: { center: 1350, outer: 1000 }, living: 1100, sunshine: 2021, isUnderdog: true, underdogTag: 'CMU AI & Robotics Corridor · Kept Covers ~4× Local Living Costs' },
    { id: 'columbus', name: 'Columbus', countryCode: 'US', region: 'north_america', taxRegion: 'OH', lat: 39.9612, lng: -82.9988, baseSalary: 124000, baseSalaryRange: [104000, 148000], payCurve: 'standard', rent: { center: 1300, outer: 980 }, living: 1100, sunshine: 2182 },
    { id: 'huntsville', name: 'Huntsville', countryCode: 'US', region: 'north_america', taxRegion: 'AL', lat: 34.7304, lng: -86.5861, baseSalary: 122000, baseSalaryRange: [102000, 146000], payCurve: 'standard', rent: { center: 1100, outer: 850 }, living: 1050, sunshine: 2430, isUnderdog: true, underdogTag: 'Aerospace & Defense Engineering Capital · Ultra-Low €975 Rent' },
    { id: 'bentonville', name: 'Bentonville', countryCode: 'US', region: 'north_america', taxRegion: 'AR', lat: 36.3729, lng: -94.2088, baseSalary: 132000, baseSalaryRange: [110000, 160000], payCurve: 'steep', rent: { center: 1200, outer: 920 }, living: 1050, sunshine: 2560, isUnderdog: true, underdogTag: 'Walmart Global Tech HQ · Highest US Purchasing Power Multiple (>4× COL)' },
    { id: 'nashville', name: 'Nashville', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 36.1627, lng: -86.7816, baseSalary: 126000, baseSalaryRange: [105000, 150000], payCurve: 'standard', rent: { center: 1650, outer: 1250 }, living: 1200, sunshine: 2510 },
    { id: 'chattanooga', name: 'Chattanooga', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 35.0456, lng: -85.3097, baseSalary: 112000, baseSalaryRange: [94000, 134000], payCurve: 'standard', rent: { center: 1200, outer: 900 }, living: 1050, sunshine: 2450 },
    { id: 'tampa', name: 'Tampa', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 27.9506, lng: -82.4572, baseSalary: 122000, baseSalaryRange: [102000, 146000], payCurve: 'standard', rent: { center: 1650, outer: 1300 }, living: 1200, sunshine: 2927 },
    { id: 'orlando', name: 'Orlando', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 28.5383, lng: -81.3792, baseSalary: 118000, baseSalaryRange: [98000, 142000], payCurve: 'standard', rent: { center: 1600, outer: 1250 }, living: 1180, sunshine: 2930 },
    { id: 'las-vegas', name: 'Las Vegas', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 36.1699, lng: -115.1398, baseSalary: 120000, baseSalaryRange: [100000, 144000], payCurve: 'standard', rent: { center: 1450, outer: 1150 }, living: 1180, sunshine: 3825 },
    { id: 'reno', name: 'Reno', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 39.5296, lng: -119.8138, baseSalary: 124000, baseSalaryRange: [104000, 148000], payCurve: 'standard', rent: { center: 1450, outer: 1150 }, living: 1200, sunshine: 3646 },
    { id: 'boise', name: 'Boise', countryCode: 'US', region: 'north_america', taxRegion: 'ID', lat: 43.615, lng: -116.2023, baseSalary: 115000, baseSalaryRange: [96000, 138000], payCurve: 'standard', rent: { center: 1350, outer: 1050 }, living: 1120, sunshine: 2993 },
    { id: 'portland', name: 'Portland', countryCode: 'US', region: 'north_america', taxRegion: 'OR', lat: 45.5152, lng: -122.6784, baseSalary: 138000, baseSalaryRange: [116000, 164000], payCurve: 'standard', rent: { center: 1650, outer: 1300 }, living: 1300, sunshine: 2341 },
    { id: 'minneapolis', name: 'Minneapolis', countryCode: 'US', region: 'north_america', taxRegion: 'MN', lat: 44.9778, lng: -93.265, baseSalary: 130000, baseSalaryRange: [110000, 154000], payCurve: 'standard', rent: { center: 1450, outer: 1150 }, living: 1200, sunshine: 2711 },
    { id: 'ann-arbor', name: 'Ann Arbor', countryCode: 'US', region: 'north_america', taxRegion: 'MI', lat: 42.2808, lng: -83.743, baseSalary: 124000, baseSalaryRange: [104000, 148000], payCurve: 'standard', rent: { center: 1450, outer: 1100 }, living: 1150, sunshine: 2392 },
    { id: 'madison', name: 'Madison', countryCode: 'US', region: 'north_america', taxRegion: 'WI', lat: 43.0731, lng: -89.4012, baseSalary: 126000, baseSalaryRange: [106000, 150000], payCurve: 'standard', rent: { center: 1400, outer: 1080 }, living: 1150, sunshine: 2438 },
    { id: 'kansas-city', name: 'Kansas City', countryCode: 'US', region: 'north_america', taxRegion: 'MO', lat: 39.0997, lng: -94.5786, baseSalary: 116000, baseSalaryRange: [96000, 138000], payCurve: 'standard', rent: { center: 1250, outer: 950 }, living: 1080, sunshine: 2847 },
    { id: 'st-louis', name: 'St. Louis', countryCode: 'US', region: 'north_america', taxRegion: 'MO', lat: 38.627, lng: -90.1994, baseSalary: 116000, baseSalaryRange: [96000, 138000], payCurve: 'standard', rent: { center: 1150, outer: 880 }, living: 1050, sunshine: 2594 },
    { id: 'omaha', name: 'Omaha', countryCode: 'US', region: 'north_america', taxRegion: 'NE', lat: 41.2565, lng: -95.9345, baseSalary: 112000, baseSalaryRange: [94000, 134000], payCurve: 'standard', rent: { center: 1150, outer: 880 }, living: 1050, sunshine: 2727 },
    { id: 'manchester-nh', name: 'Manchester (NH)', countryCode: 'US', region: 'north_america', taxRegion: 'ZERO', lat: 42.9956, lng: -71.4548, baseSalary: 130000, baseSalaryRange: [108000, 155000], payCurve: 'standard', rent: { center: 1650, outer: 1300 }, living: 1200, sunshine: 2550 },

    // ── Canada Tech Hubs (10) ──
    { id: 'toronto', name: 'Toronto', countryCode: 'CA', region: 'north_america', taxRegion: 'ON', lat: 43.6532, lng: -79.3832, baseSalary: 94000, baseSalaryRange: [78000, 114000], payCurve: 'steep', rent: { center: 1750, outer: 1400 }, living: 1150, sunshine: 2066 },
    { id: 'vancouver', name: 'Vancouver', countryCode: 'CA', region: 'north_america', taxRegion: 'BC', lat: 49.2827, lng: -123.1207, baseSalary: 96000, baseSalaryRange: [80000, 118000], payCurve: 'steep', rent: { center: 1900, outer: 1500 }, living: 1180, sunshine: 1938 },
    { id: 'montreal', name: 'Montreal', countryCode: 'CA', region: 'north_america', taxRegion: 'QC', lat: 45.5017, lng: -73.5673, baseSalary: 82000, baseSalaryRange: [68000, 98000], payCurve: 'standard', rent: { center: 1250, outer: 950 }, living: 1050, sunshine: 2051 },
    { id: 'waterloo', name: 'Waterloo', countryCode: 'CA', region: 'north_america', taxRegion: 'ON', lat: 43.4643, lng: -80.5204, baseSalary: 92000, baseSalaryRange: [76000, 112000], payCurve: 'steep', rent: { center: 1350, outer: 1050 }, living: 1050, sunshine: 2020 },
    { id: 'ottawa', name: 'Ottawa', countryCode: 'CA', region: 'north_america', taxRegion: 'ON', lat: 45.4215, lng: -75.6972, baseSalary: 88000, baseSalaryRange: [74000, 105000], payCurve: 'standard', rent: { center: 1350, outer: 1050 }, living: 1080, sunshine: 2084 },
    { id: 'calgary', name: 'Calgary', countryCode: 'CA', region: 'north_america', taxRegion: 'AB', lat: 51.0447, lng: -114.0719, baseSalary: 84000, baseSalaryRange: [70000, 100000], payCurve: 'standard', rent: { center: 1250, outer: 980 }, living: 1050, sunshine: 2396 },
    { id: 'edmonton', name: 'Edmonton', countryCode: 'CA', region: 'north_america', taxRegion: 'AB', lat: 53.5461, lng: -113.4938, baseSalary: 80000, baseSalaryRange: [66000, 95000], payCurve: 'standard', rent: { center: 1000, outer: 780 }, living: 1000, sunshine: 2345 },
    { id: 'quebec-city', name: 'Quebec City', countryCode: 'CA', region: 'north_america', taxRegion: 'QC', lat: 46.8139, lng: -71.208, baseSalary: 74000, baseSalaryRange: [62000, 88000], payCurve: 'compressed', rent: { center: 920, outer: 720 }, living: 950, sunshine: 1910 },
    { id: 'halifax', name: 'Halifax', countryCode: 'CA', region: 'north_america', taxRegion: 'NS', lat: 44.6488, lng: -63.5752, baseSalary: 72000, baseSalaryRange: [60000, 86000], payCurve: 'standard', rent: { center: 1300, outer: 1000 }, living: 1020, sunshine: 1962 },
    { id: 'winnipeg', name: 'Winnipeg', countryCode: 'CA', region: 'north_america', taxRegion: 'MB', lat: 49.8951, lng: -97.1384, baseSalary: 72000, baseSalaryRange: [60000, 86000], payCurve: 'standard', rent: { center: 950, outer: 750 }, living: 950, sunshine: 2353 },

    // ══════════════════════════════════════════════════════════════════════════
    // 3. LATIN AMERICA & CARIBBEAN — 25 Nearshore Hubs & Tax-Incentive Underdogs
    // ══════════════════════════════════════════════════════════════════════════

    { id: 'sao-paulo', name: 'São Paulo', countryCode: 'BR', region: 'latin_america', lat: -23.5505, lng: -46.6333, baseSalary: 38000, baseSalaryRange: [30000, 48000], payCurve: 'steep', rent: { center: 750, outer: 520 }, living: 650, sunshine: 1893 },
    { id: 'florianopolis', name: 'Florianópolis', countryCode: 'BR', region: 'latin_america', lat: -27.5954, lng: -48.548, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 650, outer: 480 }, living: 600, sunshine: 2025, isUnderdog: true, underdogTag: '"Silicon Island" of Brazil · Highest Startup Density' },
    { id: 'campinas', name: 'Campinas', countryCode: 'BR', region: 'latin_america', lat: -22.9099, lng: -47.0626, baseSalary: 35000, baseSalaryRange: [28000, 44000], payCurve: 'steep', rent: { center: 520, outer: 380 }, living: 580, sunshine: 2150, isUnderdog: true, underdogTag: 'UNICAMP R&D Capital · São Paulo Pay with 35% Lower Rent' },
    { id: 'curitiba', name: 'Curitiba', countryCode: 'BR', region: 'latin_america', lat: -25.4284, lng: -49.2733, baseSalary: 33000, baseSalaryRange: [26000, 42000], payCurve: 'steep', rent: { center: 500, outer: 360 }, living: 560, sunshine: 1795 },
    { id: 'belo-horizonte', name: 'Belo Horizonte', countryCode: 'BR', region: 'latin_america', lat: -19.9167, lng: -43.9345, baseSalary: 33000, baseSalaryRange: [26000, 42000], payCurve: 'steep', rent: { center: 520, outer: 370 }, living: 550, sunshine: 2400 },
    { id: 'recife', name: 'Recife', countryCode: 'BR', region: 'latin_america', lat: -8.0476, lng: -34.877, baseSalary: 30000, baseSalaryRange: [24000, 38000], payCurve: 'steep', rent: { center: 480, outer: 340 }, living: 520, sunshine: 2550 },
    { id: 'mexico-city', name: 'Mexico City', countryCode: 'MX', region: 'latin_america', lat: 19.4326, lng: -99.1332, baseSalary: 46000, baseSalaryRange: [36000, 58000], payCurve: 'steep', rent: { center: 1100, outer: 750 }, living: 750, sunshine: 2555 },
    { id: 'guadalajara', name: 'Guadalajara', countryCode: 'MX', region: 'latin_america', lat: 20.6597, lng: -103.3496, baseSalary: 44000, baseSalaryRange: [35000, 55000], payCurve: 'steep', rent: { center: 780, outer: 550 }, living: 680, sunshine: 2620, isUnderdog: true, underdogTag: 'Mexico Silicon Valley (Oracle/Intel) · Strong US Nearshore Pay' },
    { id: 'monterrey', name: 'Monterrey', countryCode: 'MX', region: 'latin_america', lat: 25.6866, lng: -100.3161, baseSalary: 46000, baseSalaryRange: [37000, 58000], payCurve: 'steep', rent: { center: 900, outer: 650 }, living: 720, sunshine: 2450 },
    { id: 'queretaro', name: 'Querétaro', countryCode: 'MX', region: 'latin_america', lat: 20.5888, lng: -100.3899, baseSalary: 41000, baseSalaryRange: [33000, 51000], payCurve: 'steep', rent: { center: 650, outer: 480 }, living: 620, sunshine: 2700, isUnderdog: true, underdogTag: 'LatAm Cloud Data Center Capital · Safe & Low Cost' },
    { id: 'merida', name: 'Mérida', countryCode: 'MX', region: 'latin_america', lat: 20.9674, lng: -89.5926, baseSalary: 36000, baseSalaryRange: [28000, 45000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 580, sunshine: 2680 },
    { id: 'buenos-aires', name: 'Buenos Aires', countryCode: 'AR', region: 'latin_america', lat: -34.6037, lng: -58.3816, baseSalary: 38000, baseSalaryRange: [30000, 48000], payCurve: 'steep', rent: { center: 650, outer: 480 }, living: 650, sunshine: 2525 },
    { id: 'cordoba', name: 'Córdoba', countryCode: 'AR', region: 'latin_america', lat: -31.4201, lng: -64.1888, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 500, outer: 360 }, living: 560, sunshine: 2580, isUnderdog: true, underdogTag: 'Argentina University & Software Capital · 3.6× Local Purchasing Power' },
    { id: 'mendoza', name: 'Mendoza', countryCode: 'AR', region: 'latin_america', lat: -32.8895, lng: -68.8458, baseSalary: 33000, baseSalaryRange: [26000, 42000], payCurve: 'steep', rent: { center: 500, outer: 360 }, living: 550, sunshine: 2850, isUnderdog: true, underdogTag: 'Andes Wine Country Tech Hub · Mountain Lifestyle with 3.5× Local Purchasing Power' },
    { id: 'bogota', name: 'Bogotá', countryCode: 'CO', region: 'latin_america', lat: 4.711, lng: -74.0721, baseSalary: 35000, baseSalaryRange: [28000, 44000], payCurve: 'steep', rent: { center: 600, outer: 420 }, living: 580, sunshine: 1328 },
    { id: 'medellin', name: 'Medellín', countryCode: 'CO', region: 'latin_america', lat: 6.2442, lng: -75.5812, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 650, outer: 450 }, living: 560, sunshine: 1878 },
    { id: 'santiago', name: 'Santiago', countryCode: 'CL', region: 'latin_america', lat: -33.4489, lng: -70.6693, baseSalary: 40000, baseSalaryRange: [32000, 50000], payCurve: 'steep', rent: { center: 680, outer: 500 }, living: 680, sunshine: 2803 },
    { id: 'vina-del-mar', name: 'Viña del Mar', countryCode: 'CL', region: 'latin_america', lat: -33.0153, lng: -71.55, baseSalary: 36000, baseSalaryRange: [29000, 45000], payCurve: 'steep', rent: { center: 580, outer: 430 }, living: 620, sunshine: 2720 },
    { id: 'montevideo', name: 'Montevideo', countryCode: 'UY', region: 'latin_america', lat: -34.9011, lng: -56.1645, baseSalary: 44000, baseSalaryRange: [35000, 55000], payCurve: 'steep', rent: { center: 780, outer: 580 }, living: 780, sunshine: 2481, isUnderdog: true, underdogTag: 'Zona Franca Software Export Hub · 12% Flat Expat Tax' },
    { id: 'san-jose-cr', name: 'San José (CR)', countryCode: 'CR', region: 'latin_america', lat: 9.9281, lng: -84.0907, baseSalary: 42000, baseSalaryRange: [34000, 52000], payCurve: 'steep', rent: { center: 780, outer: 580 }, living: 750, sunshine: 2150 },
    { id: 'panama-city', name: 'Panama City', countryCode: 'PA', region: 'latin_america', lat: 8.9824, lng: -79.5199, baseSalary: 44000, baseSalaryRange: [35000, 55000], payCurve: 'steep', rent: { center: 950, outer: 700 }, living: 780, sunshine: 2200, isUnderdog: true, underdogTag: 'USD Economy + Territorial Tax System + Low Effective Tax' },
    { id: 'lima', name: 'Lima', countryCode: 'PE', region: 'latin_america', lat: -12.0464, lng: -77.0428, baseSalary: 32000, baseSalaryRange: [25000, 40000], payCurve: 'steep', rent: { center: 580, outer: 420 }, living: 560, sunshine: 1284 },
    { id: 'san-juan', name: 'San Juan', countryCode: 'PR', region: 'latin_america', lat: 18.4655, lng: -66.1057, baseSalary: 74000, baseSalaryRange: [60000, 90000], payCurve: 'steep', rent: { center: 1450, outer: 1050 }, living: 1050, sunshine: 2970, isUnderdog: true, underdogTag: 'US Territory + Act 60 Export Tech Tax Incentive' },
    { id: 'santo-domingo', name: 'Santo Domingo', countryCode: 'DO', region: 'latin_america', lat: 18.4861, lng: -69.9312, baseSalary: 30000, baseSalaryRange: [24000, 38000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 580, sunshine: 2670 },
    { id: 'guatemala-city', name: 'Guatemala City', countryCode: 'GT', region: 'latin_america', lat: 14.6349, lng: -90.5069, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 580, sunshine: 2450, isUnderdog: true, underdogTag: 'Statutory 5–7% Income Tax Ceiling · Nearshore Sleeper' },

    // ══════════════════════════════════════════════════════════════════════════
    // 4. ASIA-PACIFIC — 45 Tech Megacities, Chip Capitals & Underdogs
    // ══════════════════════════════════════════════════════════════════════════

    // ── East Asia (18) ──
    { id: 'tokyo', name: 'Tokyo', countryCode: 'JP', region: 'east_asia', lat: 35.6762, lng: 139.6503, baseSalary: 62000, baseSalaryRange: [50000, 78000], payCurve: 'steep', rent: { center: 1150, outer: 800 }, living: 900, sunshine: 1876 },
    { id: 'osaka', name: 'Osaka', countryCode: 'JP', region: 'east_asia', lat: 34.6937, lng: 135.5023, baseSalary: 54000, baseSalaryRange: [44000, 66000], payCurve: 'standard', rent: { center: 750, outer: 550 }, living: 800, sunshine: 1996, isUnderdog: true, underdogTag: 'Japanese Engineering Pay with €650 1BR Rent' },
    { id: 'fukuoka', name: 'Fukuoka', countryCode: 'JP', region: 'east_asia', lat: 33.5902, lng: 130.4017, baseSalary: 50000, baseSalaryRange: [40000, 62000], payCurve: 'standard', rent: { center: 600, outer: 450 }, living: 750, sunshine: 1889, isUnderdog: true, underdogTag: 'Japan Startup Special Zone · Ultra-Low €525 Avg Rent' },
    { id: 'seoul', name: 'Seoul', countryCode: 'KR', region: 'east_asia', lat: 37.5665, lng: 126.978, baseSalary: 66000, baseSalaryRange: [54000, 82000], payCurve: 'steep', rent: { center: 1050, outer: 750 }, living: 950, sunshine: 2066 },
    { id: 'daejeon', name: 'Daejeon', countryCode: 'KR', region: 'east_asia', lat: 36.3504, lng: 127.3845, baseSalary: 60000, baseSalaryRange: [50000, 72000], payCurve: 'standard', rent: { center: 550, outer: 400 }, living: 780, sunshine: 2150, isUnderdog: true, underdogTag: '"Korea Silicon Valley" (KAIST/Daedeok) · Half Seoul Rent' },
    { id: 'busan', name: 'Busan', countryCode: 'KR', region: 'east_asia', lat: 35.1796, lng: 129.0756, baseSalary: 54000, baseSalaryRange: [44000, 66000], payCurve: 'standard', rent: { center: 600, outer: 450 }, living: 800, sunshine: 2327 },
    { id: 'taipei', name: 'Taipei', countryCode: 'TW', region: 'east_asia', lat: 25.033, lng: 121.5654, baseSalary: 58000, baseSalaryRange: [46000, 72000], payCurve: 'steep', rent: { center: 900, outer: 650 }, living: 780, sunshine: 1405, isUnderdog: true, underdogTag: 'Google Hardware HQ + Low Taiwan Taxes + Gold Card Perk' },
    { id: 'hsinchu', name: 'Hsinchu', countryCode: 'TW', region: 'east_asia', lat: 24.8138, lng: 120.9675, baseSalary: 68000, baseSalaryRange: [54000, 86000], payCurve: 'steep', rent: { center: 650, outer: 480 }, living: 720, sunshine: 1750, isUnderdog: true, underdogTag: 'TSMC / MediaTek Chip Capital · Huge Bonuses + €550 Rent' },
    { id: 'kaohsiung', name: 'Kaohsiung', countryCode: 'TW', region: 'east_asia', lat: 22.6273, lng: 120.3014, baseSalary: 50000, baseSalaryRange: [40000, 62000], payCurve: 'steep', rent: { center: 500, outer: 360 }, living: 650, sunshine: 2212, isUnderdog: true, underdogTag: 'TSMC 2nm & Nvidia AI Expansion · €430 Rent + Low Tax' },
    { id: 'singapore', name: 'Singapore', countryCode: 'SG', region: 'east_asia', lat: 1.3521, lng: 103.8198, baseSalary: 94000, baseSalaryRange: [76000, 118000], payCurve: 'steep', rent: { center: 2650, outer: 1950 }, living: 1250, sunshine: 2022 },
    { id: 'hong-kong', name: 'Hong Kong', countryCode: 'HK', region: 'east_asia', lat: 22.3193, lng: 114.1694, baseSalary: 88000, baseSalaryRange: [72000, 108000], payCurve: 'steep', rent: { center: 2500, outer: 1800 }, living: 1200, sunshine: 1836 },
    { id: 'shenzhen', name: 'Shenzhen', countryCode: 'CN', region: 'east_asia', lat: 22.5431, lng: 114.0579, baseSalary: 64000, baseSalaryRange: [50000, 82000], payCurve: 'steep', rent: { center: 950, outer: 650 }, living: 720, sunshine: 1853, isUnderdog: true, underdogTag: 'Tencent/DJI/BYD HQ · 15% GBA Talent Tax Cap + Low COL' },
    { id: 'beijing', name: 'Beijing', countryCode: 'CN', region: 'east_asia', lat: 39.9042, lng: 116.4074, baseSalary: 68000, baseSalaryRange: [54000, 86000], payCurve: 'steep', rent: { center: 1100, outer: 750 }, living: 750, sunshine: 2671 },
    { id: 'shanghai', name: 'Shanghai', countryCode: 'CN', region: 'east_asia', lat: 31.2304, lng: 121.4737, baseSalary: 66000, baseSalaryRange: [52000, 84000], payCurve: 'steep', rent: { center: 1150, outer: 780 }, living: 780, sunshine: 1895 },
    { id: 'hangzhou', name: 'Hangzhou', countryCode: 'CN', region: 'east_asia', lat: 30.2741, lng: 120.1551, baseSalary: 62000, baseSalaryRange: [48000, 78000], payCurve: 'steep', rent: { center: 700, outer: 480 }, living: 650, sunshine: 1765, isUnderdog: true, underdogTag: 'Alibaba & DeepSeek AI HQ · Tier-1 Pay with €600 Rent' },
    { id: 'chengdu', name: 'Chengdu', countryCode: 'CN', region: 'east_asia', lat: 30.5728, lng: 104.0668, baseSalary: 48000, baseSalaryRange: [38000, 60000], payCurve: 'steep', rent: { center: 480, outer: 340 }, living: 550, sunshine: 1073, isUnderdog: true, underdogTag: 'China Gaming & Software Hub · €400 Rent + High Savings Rate' },
    { id: 'suzhou', name: 'Suzhou', countryCode: 'CN', region: 'east_asia', lat: 31.2989, lng: 120.5853, baseSalary: 54000, baseSalaryRange: [43000, 68000], payCurve: 'steep', rent: { center: 580, outer: 420 }, living: 600, sunshine: 1880 },
    { id: 'hefei', name: 'Hefei', countryCode: 'CN', region: 'east_asia', lat: 31.8206, lng: 117.2272, baseSalary: 46000, baseSalaryRange: [36000, 58000], payCurve: 'steep', rent: { center: 440, outer: 320 }, living: 520, sunshine: 1920 },

    // ── Southeast Asia (11) ──
    { id: 'kuala-lumpur', name: 'Kuala Lumpur', countryCode: 'MY', region: 'southeast_asia', lat: 3.139, lng: 101.6869, baseSalary: 36000, baseSalaryRange: [28000, 46000], payCurve: 'steep', rent: { center: 580, outer: 400 }, living: 550, sunshine: 2228, isUnderdog: true, underdogTag: 'High Local Purchasing Power · Modern Luxury Condo €500/mo' },
    { id: 'penang', name: 'George Town (Penang)', countryCode: 'MY', region: 'southeast_asia', lat: 5.4141, lng: 100.3288, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 460, outer: 330 }, living: 500, sunshine: 2480, isUnderdog: true, underdogTag: '"Silicon Island of the East" (Intel/AMD/Broadcom) · Keeps >60% Net' },
    { id: 'johor-bahru', name: 'Johor Bahru', countryCode: 'MY', region: 'southeast_asia', lat: 1.4927, lng: 103.7414, baseSalary: 33000, baseSalaryRange: [26000, 42000], payCurve: 'steep', rent: { center: 480, outer: 350 }, living: 500, sunshine: 2150 },
    { id: 'bangkok', name: 'Bangkok', countryCode: 'TH', region: 'southeast_asia', lat: 13.7563, lng: 100.5018, baseSalary: 42000, baseSalaryRange: [32000, 54000], payCurve: 'steep', rent: { center: 680, outer: 450 }, living: 600, sunshine: 2624, isUnderdog: true, underdogTag: 'Agoda/Regional Tech Hub + LTR 17% Flat Tax + Low COL' },
    { id: 'chiang-mai', name: 'Chiang Mai', countryCode: 'TH', region: 'southeast_asia', lat: 18.7883, lng: 98.9853, baseSalary: 32000, baseSalaryRange: [25000, 40000], payCurve: 'steep', rent: { center: 420, outer: 300 }, living: 480, sunshine: 2512, isUnderdog: true, underdogTag: 'Global Remote Tech & Nomad Capital · 4.0× Local Purchasing Power' },
    { id: 'ho-chi-minh-city', name: 'Ho Chi Minh City', countryCode: 'VN', region: 'southeast_asia', lat: 10.8231, lng: 106.6297, baseSalary: 32000, baseSalaryRange: [25000, 40000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 500, sunshine: 2489 },
    { id: 'hanoi', name: 'Hanoi', countryCode: 'VN', region: 'southeast_asia', lat: 21.0285, lng: 105.8542, baseSalary: 30000, baseSalaryRange: [24000, 38000], payCurve: 'steep', rent: { center: 480, outer: 340 }, living: 480, sunshine: 1585 },
    { id: 'da-nang', name: 'Da Nang', countryCode: 'VN', region: 'southeast_asia', lat: 16.0544, lng: 108.2022, baseSalary: 28000, baseSalaryRange: [22000, 35000], payCurve: 'steep', rent: { center: 420, outer: 300 }, living: 450, sunshine: 2182 },
    { id: 'jakarta', name: 'Jakarta', countryCode: 'ID', region: 'southeast_asia', lat: -6.2088, lng: 106.8456, baseSalary: 32000, baseSalaryRange: [25000, 42000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 520, sunshine: 2983 },
    { id: 'bali', name: 'Bali (Canggu)', countryCode: 'ID', region: 'southeast_asia', lat: -8.6478, lng: 115.1385, baseSalary: 34000, baseSalaryRange: [26000, 44000], payCurve: 'steep', rent: { center: 850, outer: 550 }, living: 600, sunshine: 2850 },
    { id: 'manila', name: 'Manila', countryCode: 'PH', region: 'southeast_asia', lat: 14.5995, lng: 120.9842, baseSalary: 28000, baseSalaryRange: [22000, 36000], payCurve: 'steep', rent: { center: 580, outer: 400 }, living: 520, sunshine: 2103 },

    // ── South Asia (9) ──
    { id: 'bengaluru', name: 'Bengaluru', countryCode: 'IN', region: 'south_asia', lat: 12.9716, lng: 77.5946, baseSalary: 44000, baseSalaryRange: [32000, 58000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 480, sunshine: 2365, isUnderdog: true, underdogTag: 'Global GCC Mega-Hub · Senior Product Engineers Keep >60%' },
    { id: 'hyderabad', name: 'Hyderabad', countryCode: 'IN', region: 'south_asia', lat: 17.385, lng: 78.4867, baseSalary: 42000, baseSalaryRange: [31000, 55000], payCurve: 'steep', rent: { center: 460, outer: 320 }, living: 450, sunshine: 2731, isUnderdog: true, underdogTag: 'Microsoft/Apple/Amazon Campuses · Lower Rent than Bengaluru' },
    { id: 'pune', name: 'Pune', countryCode: 'IN', region: 'south_asia', lat: 18.5204, lng: 73.8567, baseSalary: 38000, baseSalaryRange: [28000, 50000], payCurve: 'steep', rent: { center: 440, outer: 310 }, living: 440, sunshine: 2890 },
    { id: 'gurugram', name: 'Gurugram (NCR)', countryCode: 'IN', region: 'south_asia', lat: 28.4595, lng: 77.0266, baseSalary: 42000, baseSalaryRange: [31000, 55000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 480, sunshine: 2685 },
    { id: 'chennai', name: 'Chennai', countryCode: 'IN', region: 'south_asia', lat: 13.0827, lng: 80.2707, baseSalary: 36000, baseSalaryRange: [27000, 47000], payCurve: 'steep', rent: { center: 420, outer: 290 }, living: 430, sunshine: 2762 },
    { id: 'kochi', name: 'Kochi', countryCode: 'IN', region: 'south_asia', lat: 9.9312, lng: 76.2673, baseSalary: 30000, baseSalaryRange: [23000, 39000], payCurve: 'steep', rent: { center: 320, outer: 220 }, living: 390, sunshine: 2450 },
    { id: 'gift-city', name: 'GIFT City (Ahmedabad)', countryCode: 'IN', region: 'south_asia', lat: 23.1645, lng: 72.6838, baseSalary: 36000, baseSalaryRange: [28000, 46000], payCurve: 'steep', rent: { center: 360, outer: 250 }, living: 400, sunshine: 3010, isUnderdog: true, underdogTag: 'India FinTech Special Zone · €300 Rent with Product Pay' },
    { id: 'colombo', name: 'Colombo', countryCode: 'LK', region: 'south_asia', lat: 6.9271, lng: 79.8612, baseSalary: 26000, baseSalaryRange: [20000, 34000], payCurve: 'steep', rent: { center: 420, outer: 290 }, living: 420, sunshine: 2620 },
    { id: 'lahore', name: 'Lahore', countryCode: 'PK', region: 'south_asia', lat: 31.5204, lng: 74.3587, baseSalary: 24000, baseSalaryRange: [18000, 32000], payCurve: 'steep', rent: { center: 340, outer: 230 }, living: 380, sunshine: 3034 },

    // ── Oceania (7) ──
    { id: 'sydney', name: 'Sydney', countryCode: 'AU', region: 'oceania', lat: -33.8688, lng: 151.2093, baseSalary: 94000, baseSalaryRange: [78000, 114000], payCurve: 'standard', rent: { center: 2150, outer: 1650 }, living: 1250, sunshine: 2636 },
    { id: 'melbourne', name: 'Melbourne', countryCode: 'AU', region: 'oceania', lat: -37.8136, lng: 144.9631, baseSalary: 88000, baseSalaryRange: [74000, 106000], payCurve: 'standard', rent: { center: 1650, outer: 1280 }, living: 1180, sunshine: 2362 },
    { id: 'brisbane', name: 'Brisbane', countryCode: 'AU', region: 'oceania', lat: -27.4705, lng: 153.026, baseSalary: 84000, baseSalaryRange: [70000, 100000], payCurve: 'standard', rent: { center: 1550, outer: 1200 }, living: 1120, sunshine: 2800 },
    { id: 'perth', name: 'Perth', countryCode: 'AU', region: 'oceania', lat: -31.9505, lng: 115.8605, baseSalary: 88000, baseSalaryRange: [74000, 106000], payCurve: 'standard', rent: { center: 1550, outer: 1200 }, living: 1150, sunshine: 3212, isUnderdog: true, underdogTag: 'Mining Robotics & Autonomous Tech · High Australian Wages' },
    { id: 'adelaide', name: 'Adelaide', countryCode: 'AU', region: 'oceania', lat: -34.9285, lng: 138.6007, baseSalary: 80000, baseSalaryRange: [66000, 96000], payCurve: 'standard', rent: { center: 1300, outer: 1000 }, living: 1050, sunshine: 2765, isUnderdog: true, underdogTag: 'Lot Fourteen AI & Space Precinct · Lowest Australian Capital Rent' },
    { id: 'auckland', name: 'Auckland', countryCode: 'NZ', region: 'oceania', lat: -36.8485, lng: 174.7633, baseSalary: 74000, baseSalaryRange: [62000, 88000], payCurve: 'standard', rent: { center: 1400, outer: 1100 }, living: 1100, sunshine: 2060 },
    { id: 'wellington', name: 'Wellington', countryCode: 'NZ', region: 'oceania', lat: -41.2865, lng: 174.7762, baseSalary: 74000, baseSalaryRange: [62000, 88000], payCurve: 'standard', rent: { center: 1350, outer: 1050 }, living: 1080, sunshine: 2058 },

    // ══════════════════════════════════════════════════════════════════════════
    // 5. MIDDLE EAST, CAUCASUS, CENTRAL ASIA & MEDITERRANEAN — 27 Hubs
    // ══════════════════════════════════════════════════════════════════════════

    { id: 'dubai', name: 'Dubai', countryCode: 'AE', region: 'middle_east', lat: 25.2048, lng: 55.2708, baseSalary: 76000, baseSalaryRange: [60000, 96000], payCurve: 'steep', rent: { center: 2150, outer: 1500 }, living: 1200, sunshine: 3509, isUnderdog: true, underdogTag: '0% Personal Income Tax · 100% Gross = Net Take-Home' },
    { id: 'abu-dhabi', name: 'Abu Dhabi', countryCode: 'AE', region: 'middle_east', lat: 24.4539, lng: 54.3773, baseSalary: 80000, baseSalaryRange: [64000, 100000], payCurve: 'steep', rent: { center: 1850, outer: 1350 }, living: 1150, sunshine: 3579, isUnderdog: true, underdogTag: 'G42 Sovereign AI Capital · 0% Income Tax + Lower Rent than Dubai' },
    { id: 'sharjah', name: 'Sharjah', countryCode: 'AE', region: 'middle_east', lat: 25.3463, lng: 55.4209, baseSalary: 64000, baseSalaryRange: [52000, 80000], payCurve: 'steep', rent: { center: 950, outer: 700 }, living: 950, sunshine: 3500, isUnderdog: true, underdogTag: '0% Tax + 20 Mins from Dubai with Less Than Half the Rent' },
    { id: 'riyadh', name: 'Riyadh', countryCode: 'SA', region: 'middle_east', lat: 24.7136, lng: 46.6753, baseSalary: 78000, baseSalaryRange: [62000, 98000], payCurve: 'steep', rent: { center: 1450, outer: 1050 }, living: 1050, sunshine: 3225, isUnderdog: true, underdogTag: '0% Income Tax + Vision 2030 AI/Cloud Salaries' },
    { id: 'jeddah', name: 'Jeddah', countryCode: 'SA', region: 'middle_east', lat: 21.4858, lng: 39.1925, baseSalary: 68000, baseSalaryRange: [54000, 84000], payCurve: 'steep', rent: { center: 1100, outer: 800 }, living: 950, sunshine: 3350, isUnderdog: true, underdogTag: '0% Income Tax + Red Sea Tech Corridor' },
    { id: 'doha', name: 'Doha', countryCode: 'QA', region: 'middle_east', lat: 25.2854, lng: 51.531, baseSalary: 74000, baseSalaryRange: [60000, 92000], payCurve: 'steep', rent: { center: 1550, outer: 1150 }, living: 1100, sunshine: 3422, isUnderdog: true, underdogTag: '0% Personal Income Tax · QSTP Tech Park' },
    { id: 'manama', name: 'Manama', countryCode: 'BH', region: 'middle_east', lat: 26.2285, lng: 50.586, baseSalary: 62000, baseSalaryRange: [50000, 78000], payCurve: 'steep', rent: { center: 950, outer: 700 }, living: 900, sunshine: 3360, isUnderdog: true, underdogTag: 'AWS Middle East Region HQ · 0% Income Tax + €825 Rent' },
    { id: 'muscat', name: 'Muscat', countryCode: 'OM', region: 'middle_east', lat: 23.588, lng: 58.3829, baseSalary: 56000, baseSalaryRange: [45000, 70000], payCurve: 'steep', rent: { center: 780, outer: 550 }, living: 820, sunshine: 3493, isUnderdog: true, underdogTag: 'Oman Tech Corridor · 0% Income Tax & 4.6× Local Purchasing Power' },
    { id: 'tel-aviv', name: 'Tel Aviv', countryCode: 'IL', region: 'middle_east', lat: 32.0853, lng: 34.7818, baseSalary: 108000, baseSalaryRange: [88000, 132000], payCurve: 'steep', rent: { center: 2250, outer: 1700 }, living: 1400, sunshine: 3311 },
    { id: 'haifa', name: 'Haifa', countryCode: 'IL', region: 'middle_east', lat: 32.794, lng: 34.9896, baseSalary: 98000, baseSalaryRange: [80000, 120000], payCurve: 'steep', rent: { center: 1200, outer: 900 }, living: 1150, sunshine: 3250, isUnderdog: true, underdogTag: 'Matam Park (Intel/Apple/Google R&D) · 45% Lower Rent than Tel Aviv' },
    { id: 'amman', name: 'Amman', countryCode: 'JO', region: 'middle_east', lat: 31.9454, lng: 35.9284, baseSalary: 32000, baseSalaryRange: [25000, 40000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 600, sunshine: 3285 },
    { id: 'istanbul', name: 'Istanbul', countryCode: 'TR', region: 'eurasia_caucasus', lat: 41.0082, lng: 28.9784, baseSalary: 38000, baseSalaryRange: [30000, 48000], payCurve: 'steep', rent: { center: 850, outer: 600 }, living: 680, sunshine: 2218 },
    { id: 'ankara', name: 'Ankara', countryCode: 'TR', region: 'eurasia_caucasus', lat: 39.9334, lng: 32.8597, baseSalary: 36000, baseSalaryRange: [28000, 45000], payCurve: 'steep', rent: { center: 580, outer: 420 }, living: 580, sunshine: 2470, isUnderdog: true, underdogTag: 'METU/Bilkent Technopolis · Teknopark 0% Income Tax Incentive' },
    { id: 'izmir', name: 'Izmir', countryCode: 'TR', region: 'eurasia_caucasus', lat: 38.4237, lng: 27.1428, baseSalary: 33000, baseSalaryRange: [26000, 42000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 580, sunshine: 2880 },
    { id: 'limassol', name: 'Limassol', countryCode: 'CY', region: 'southern', lat: 34.7071, lng: 33.0226, baseSalary: 56000, baseSalaryRange: [45000, 68000], payCurve: 'steep', rent: { center: 1550, outer: 1150 }, living: 950, sunshine: 3385, isUnderdog: true, underdogTag: 'Cyprus "Tech Island" · 50% Expat Income Tax Exemption' },
    { id: 'nicosia', name: 'Nicosia', countryCode: 'CY', region: 'southern', lat: 35.1856, lng: 33.3823, baseSalary: 48000, baseSalaryRange: [39000, 58000], payCurve: 'steep', rent: { center: 950, outer: 720 }, living: 850, sunshine: 3314, isUnderdog: true, underdogTag: '50% Cyprus Expat Tax Exemption + 40% Lower Rent than Limassol' },
    { id: 'valletta', name: 'Valletta (Sliema)', countryCode: 'MT', region: 'southern', lat: 35.8989, lng: 14.5146, baseSalary: 52000, baseSalaryRange: [42000, 64000], payCurve: 'steep', rent: { center: 1200, outer: 900 }, living: 900, sunshine: 3054, isUnderdog: true, underdogTag: 'Fintech & iGaming Hub · 15% Highly Qualified Persons Regime' },
    { id: 'tbilisi', name: 'Tbilisi', countryCode: 'GE', region: 'eurasia_caucasus', lat: 41.7151, lng: 44.8271, baseSalary: 38000, baseSalaryRange: [30000, 48000], payCurve: 'steep', rent: { center: 700, outer: 500 }, living: 620, sunshine: 2158, isUnderdog: true, underdogTag: '5% International IT Company / 1% IE Tax · Caucasus Hub' },
    { id: 'batumi', name: 'Batumi', countryCode: 'GE', region: 'eurasia_caucasus', lat: 41.6168, lng: 41.6367, baseSalary: 34000, baseSalaryRange: [27000, 43000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 560, sunshine: 1958 },
    { id: 'yerevan', name: 'Yerevan', countryCode: 'AM', region: 'eurasia_caucasus', lat: 40.1792, lng: 44.4991, baseSalary: 42000, baseSalaryRange: [33000, 52000], payCurve: 'steep', rent: { center: 800, outer: 580 }, living: 650, sunshine: 2474, isUnderdog: true, underdogTag: 'Nvidia/Synopsys/Picsart R&D Hub · 10% Certified IT Tax' },
    { id: 'almaty', name: 'Almaty', countryCode: 'KZ', region: 'eurasia_caucasus', lat: 43.222, lng: 76.8512, baseSalary: 38000, baseSalaryRange: [30000, 48000], payCurve: 'steep', rent: { center: 750, outer: 520 }, living: 620, sunshine: 2392, isUnderdog: true, underdogTag: 'Kaspi Fintech Super-App Capital · 0% Astana Hub Tax Option' },
    { id: 'astana', name: 'Astana', countryCode: 'KZ', region: 'eurasia_caucasus', lat: 51.1694, lng: 71.4491, baseSalary: 36000, baseSalaryRange: [28000, 45000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 580, sunshine: 2450, isUnderdog: true, underdogTag: 'Astana Hub Technopark · 0% Personal Income Tax Zone' },
    { id: 'tashkent', name: 'Tashkent', countryCode: 'UZ', region: 'eurasia_caucasus', lat: 41.2995, lng: 69.2401, baseSalary: 32000, baseSalaryRange: [25000, 40000], payCurve: 'steep', rent: { center: 580, outer: 400 }, living: 520, sunshine: 2888, isUnderdog: true, underdogTag: 'IT Park Uzbekistan · 7.5% Flat Income Tax & Fast Growth' },
    { id: 'reykjavik', name: 'Reykjavik', countryCode: 'IS', region: 'northern', lat: 64.1466, lng: -21.9426, baseSalary: 82000, baseSalaryRange: [70000, 96000], payCurve: 'compressed', rent: { center: 1850, outer: 1450 }, living: 1400, sunshine: 1326 },
    { id: 'zagreb', name: 'Zagreb', countryCode: 'HR', region: 'central_eastern', lat: 45.815, lng: 15.9819, baseSalary: 42000, baseSalaryRange: [34000, 52000], payCurve: 'steep', rent: { center: 780, outer: 580 }, living: 750, sunshine: 1913, isUnderdog: true, underdogTag: 'Adriatic Tech Scene (Rimac) · Safe, High Quality of Life with 2.8× Local Leverage' },
    { id: 'george-town-ky', name: 'George Town (Cayman)', countryCode: 'KY', region: 'latin_america', lat: 19.2866, lng: -81.3744, baseSalary: 112000, baseSalaryRange: [92000, 136000], payCurve: 'steep', rent: { center: 2650, outer: 2000 }, living: 1650, sunshine: 3010 },

    // ══════════════════════════════════════════════════════════════════════════
    // 6. AFRICA — 13 Continental Fintech, AI & Nearshore Hubs
    // ══════════════════════════════════════════════════════════════════════════

    { id: 'cape-town', name: 'Cape Town', countryCode: 'ZA', region: 'africa', lat: -33.9249, lng: 18.4241, baseSalary: 42000, baseSalaryRange: [33000, 54000], payCurve: 'steep', rent: { center: 850, outer: 600 }, living: 650, sunshine: 3094, isUnderdog: true, underdogTag: '"Silicon Cape" (AWS EC2 Birthplace) · World-Class Lifestyle' },
    { id: 'johannesburg', name: 'Johannesburg', countryCode: 'ZA', region: 'africa', lat: -26.2041, lng: 28.0473, baseSalary: 44000, baseSalaryRange: [35000, 56000], payCurve: 'steep', rent: { center: 620, outer: 450 }, living: 620, sunshine: 3124, isUnderdog: true, underdogTag: 'African Fintech Capital · Higher Senior Pay + 30% Lower Rent than Cape Town' },
    { id: 'stellenbosch', name: 'Stellenbosch', countryCode: 'ZA', region: 'africa', lat: -33.9321, lng: 18.8602, baseSalary: 40000, baseSalaryRange: [32000, 50000], payCurve: 'steep', rent: { center: 720, outer: 520 }, living: 620, sunshine: 3080 },
    { id: 'nairobi', name: 'Nairobi', countryCode: 'KE', region: 'africa', lat: -1.2921, lng: 36.8219, baseSalary: 30000, baseSalaryRange: [23000, 40000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 500, sunshine: 2492, isUnderdog: true, underdogTag: '"Silicon Savannah" · East African Tech Capital & 3.2× Local Purchasing Power' },
    { id: 'lagos', name: 'Lagos', countryCode: 'NG', region: 'africa', lat: 6.5244, lng: 3.3792, baseSalary: 28000, baseSalaryRange: [20000, 38000], payCurve: 'steep', rent: { center: 580, outer: 380 }, living: 500, sunshine: 1885 },
    { id: 'cairo', name: 'Cairo', countryCode: 'EG', region: 'africa', lat: 30.0444, lng: 31.2357, baseSalary: 25000, baseSalaryRange: [19000, 33000], payCurve: 'steep', rent: { center: 380, outer: 260 }, living: 420, sunshine: 3451 },
    { id: 'alexandria', name: 'Alexandria', countryCode: 'EG', region: 'africa', lat: 31.2001, lng: 29.9187, baseSalary: 22000, baseSalaryRange: [17000, 29000], payCurve: 'steep', rent: { center: 300, outer: 200 }, living: 380, sunshine: 3320 },
    { id: 'casablanca', name: 'Casablanca', countryCode: 'MA', region: 'africa', lat: 33.5731, lng: -7.5898, baseSalary: 28000, baseSalaryRange: [22000, 36000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 500, sunshine: 2925 },
    { id: 'rabat', name: 'Rabat', countryCode: 'MA', region: 'africa', lat: 34.0209, lng: -6.8416, baseSalary: 27000, baseSalaryRange: [21000, 35000], payCurve: 'steep', rent: { center: 500, outer: 350 }, living: 480, sunshine: 2918 },
    { id: 'tunis', name: 'Tunis', countryCode: 'TN', region: 'africa', lat: 36.8065, lng: 10.1815, baseSalary: 25000, baseSalaryRange: [19000, 32000], payCurve: 'steep', rent: { center: 360, outer: 250 }, living: 420, sunshine: 2908, isUnderdog: true, underdogTag: 'InstaDeep AI Birthplace · Strong STEM Talent & Ultra-Low Rent' },
    { id: 'kigali', name: 'Kigali', countryCode: 'RW', region: 'africa', lat: -1.9403, lng: 29.8739, baseSalary: 24000, baseSalaryRange: [18000, 31000], payCurve: 'steep', rent: { center: 460, outer: 320 }, living: 450, sunshine: 2210 },
    { id: 'accra', name: 'Accra', countryCode: 'GH', region: 'africa', lat: 5.6037, lng: -0.187, baseSalary: 24000, baseSalaryRange: [18000, 31000], payCurve: 'steep', rent: { center: 520, outer: 360 }, living: 480, sunshine: 2550 },
    { id: 'ebene-cybercity', name: 'Ebene Cybercity', countryCode: 'MU', region: 'africa', lat: -20.2444, lng: 57.4896, baseSalary: 32000, baseSalaryRange: [25000, 42000], payCurve: 'steep', rent: { center: 550, outer: 380 }, living: 540, sunshine: 2740, isUnderdog: true, underdogTag: 'Mauritius Island Fintech Hub · Low 10–15% Effective Tax' },
];

// ─── Derivation ─────────────────────────────────────────────────────────────

const round500 = (n: number) => Math.round(n / 500) * 500;

/** Annual gross EUR midpoint for a role/level in a city. */
export function getGrossAnnual(profile: CityProfile, role: RoleId, level: LevelId): number {
    const roleFactor = ROLE_FACTOR[role] * (profile.roleAdjust?.[role] ?? 1);
    return round500(profile.baseSalary * roleFactor * PAY_CURVES[profile.payCurve][level]);
}

/** Annual gross EUR [min, max] ballpark range for a role/level in a city. */
export function getGrossAnnualRange(profile: CityProfile, role: RoleId, level: LevelId): NumRange {
    const roleFactor = ROLE_FACTOR[role] * (profile.roleAdjust?.[role] ?? 1);
    const mult = roleFactor * PAY_CURVES[profile.payCurve][level];
    const baseMin = profile.baseSalaryRange ? profile.baseSalaryRange[0] : profile.baseSalary * 0.84;
    const baseMax = profile.baseSalaryRange ? profile.baseSalaryRange[1] : profile.baseSalary * 1.18;
    return [round500(baseMin * mult), round500(baseMax * mult)];
}

/** Full annual gross matrix including `average` aggregates on both axes. */
export function getGrossMatrix(profile: CityProfile): Record<RoleKey, number> {
    const m = {} as Record<RoleKey, number>;
    const mean = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

    for (const role of ROLES) for (const level of LEVELS) m[`${role}_${level}`] = getGrossAnnual(profile, role, level);
    for (const role of ROLES) m[`${role}_average`] = mean(LEVELS.map((l) => m[`${role}_${l}`]));
    for (const level of LEVELS) m[`average_${level}`] = mean(ROLES.map((r) => m[`${r}_${level}`]));
    m.average_average = mean(ROLES.flatMap((r) => LEVELS.map((l) => m[`${r}_${l}`])));
    return m;
}

/** Full annual gross [min, max] range matrix including `average` aggregates. */
export function getGrossRangeMatrix(profile: CityProfile): Record<RoleKey, NumRange> {
    const m = {} as Record<RoleKey, NumRange>;
    const meanRange = (rs: NumRange[]): NumRange => [
        round500(rs.reduce((a, b) => a + b[0], 0) / rs.length),
        round500(rs.reduce((a, b) => a + b[1], 0) / rs.length),
    ];

    for (const role of ROLES) {
        for (const level of LEVELS) {
            m[`${role}_${level}`] = getGrossAnnualRange(profile, role, level);
        }
    }
    for (const role of ROLES) m[`${role}_average`] = meanRange(LEVELS.map((l) => m[`${role}_${l}`]));
    for (const level of LEVELS) m[`average_${level}`] = meanRange(ROLES.map((r) => m[`${r}_${level}`]));
    m.average_average = meanRange(ROLES.flatMap((r) => LEVELS.map((l) => m[`${r}_${l}`])));
    return m;
}

export type CityBuildOptions = {
    applyExpatPerk?: boolean;
    householdStatus?: HouseholdStatus;
    lifestyle?: LifestyleMode;
    rentZone?: 'center' | 'outer';
};

/**
 * Compute a realistic monthly kept [min, max] range given monthly net [min, max],
 * rent [min, max], and living [min, max].
 * Rather than pairing P25 salary with P75 luxury rent, lower-band earners pair with
 * modest-to-mid expenses and upper-band earners pair with mid-to-upper expenses.
 */
export function computeKeptRange(
    netRange: NumRange,
    rentRange: NumRange,
    livingRange: NumRange
): NumRange {
    const lowCost = rentRange[0] * 0.65 + rentRange[1] * 0.35 + (livingRange[0] * 0.65 + livingRange[1] * 0.35);
    const highCost = rentRange[0] * 0.35 + rentRange[1] * 0.65 + (livingRange[0] * 0.35 + livingRange[1] * 0.65);

    const k1 = roundBallpark(netRange[0] - lowCost);
    const k2 = roundBallpark(netRange[1] - highCost);
    return [Math.min(k1, k2), Math.max(k1, k2)];
}

/** Turn a raw profile into the `CityData` shape the map consumes (ballpark monthly EUR values & ranges). */
export function buildCityData(profile: CityProfile, opts: CityBuildOptions = {}): CityData {
    const { applyExpatPerk = false, householdStatus = 'single', lifestyle = 'citizen' } = opts;

    // ── Lifestyle Profile Adjustments ──
    // Monk: Frugal living (-25% non-rent COL), outer modest accommodation
    // Citizen: Standard balanced urban benchmark (1.0x COL, outer/center midpoint)
    // Baller: Premium lifestyle (+40% non-rent COL: dining, nightlife, taxis), prime central flat
    const livingMult = lifestyle === 'monk' ? 0.75 : lifestyle === 'baller' ? 1.40 : 1.0;

    const baseLivingRange: NumRange = profile.livingRange ?? [
        roundBallpark(profile.living * 0.86),
        roundBallpark(profile.living * 1.16),
    ];
    const livingRange: NumRange = [
        roundBallpark(baseLivingRange[0] * livingMult),
        roundBallpark(baseLivingRange[1] * livingMult),
    ];
    const livingMid = roundBallpark((livingRange[0] + livingRange[1]) / 2);

    const baseOuterRent = Math.min(profile.rent.outer, profile.rent.center);
    const baseCenterRent = Math.max(profile.rent.outer, profile.rent.center);

    let rentMid: number;
    let rentRange: NumRange;
    if (lifestyle === 'monk') {
        rentMid = roundBallpark(baseOuterRent * 0.85 + baseCenterRent * 0.15);
        rentRange = [roundBallpark(baseOuterRent * 0.85), roundBallpark(baseOuterRent * 1.15)];
    } else if (lifestyle === 'baller') {
        rentMid = roundBallpark(baseOuterRent * 0.15 + baseCenterRent * 0.85);
        rentRange = [roundBallpark(baseCenterRent * 0.90), roundBallpark(baseCenterRent * 1.25)];
    } else {
        rentMid = roundBallpark((baseOuterRent + baseCenterRent) / 2);
        rentRange = [roundBallpark(baseOuterRent), roundBallpark(baseCenterRent)];
    }

    const grossAnnualRange = getGrossRangeMatrix(profile);

    const salaryGross: Record<string, number> = {};
    const salaryGrossRange: Record<string, NumRange> = {};
    const salaryNet: Record<string, number> = {};
    const salaryNetRange: Record<string, NumRange> = {};
    const effectiveTaxRate: Record<string, number> = {};
    const effectiveTaxRateRange: Record<string, NumRange> = {};
    const savings: Record<string, number> = {};
    const savingsRange: Record<string, NumRange> = {};
    const purchasingPower: Record<string, number> = {};
    const purchasingPowerRange: Record<string, NumRange> = {};

    const totalColMid = Math.max(1, rentMid + livingMid);
    const totalColLow = Math.max(1, rentRange[0] + livingRange[0]);
    const totalColHigh = Math.max(1, rentRange[1] + livingRange[1]);

    for (const [key, [grossMin, grossMax]] of Object.entries(grossAnnualRange)) {
        const taxMin = calculateTax(grossMin, profile.countryCode, applyExpatPerk, householdStatus, { region: profile.taxRegion });
        const taxMax = calculateTax(grossMax, profile.countryCode, applyExpatPerk, householdStatus, { region: profile.taxRegion });

        const mGrossMin = roundBallpark(grossMin / 12);
        const mGrossMax = roundBallpark(grossMax / 12);
        salaryGrossRange[key] = [mGrossMin, mGrossMax];
        salaryGross[key] = roundBallpark((mGrossMin + mGrossMax) / 2);

        const mNetMin = roundBallpark(taxMin.netMonthly);
        const mNetMax = roundBallpark(taxMax.netMonthly);
        salaryNetRange[key] = [mNetMin, mNetMax];
        salaryNet[key] = roundBallpark((mNetMin + mNetMax) / 2);

        effectiveTaxRateRange[key] = [
            Math.min(taxMin.effectiveTaxRate, taxMax.effectiveTaxRate),
            Math.max(taxMin.effectiveTaxRate, taxMax.effectiveTaxRate),
        ];
        effectiveTaxRate[key] = (taxMin.effectiveTaxRate + taxMax.effectiveTaxRate) / 2;

        const keptBand = computeKeptRange([mNetMin, mNetMax], rentRange, livingRange);
        savingsRange[key] = keptBand;
        savings[key] = roundBallpark((keptBand[0] + keptBand[1]) / 2);

        // Precalculated Purchasing Power Equation: Monthly Net Pay / Total Local Living Costs
        const ppMid = Number((salaryNet[key] / totalColMid).toFixed(2));
        const ppLo = Number((mNetMin / totalColHigh).toFixed(2));
        const ppHi = Number((mNetMax / totalColLow).toFixed(2));
        purchasingPower[key] = ppMid;
        purchasingPowerRange[key] = [ppLo, ppHi];
    }

    // Sleeper status (`isUnderdog`) is computed dynamically in `useMapScale` as the top ~13%
    // (10–15%) of the current selection of hubs ranked purely by local purchasing power.
    return {
        id: profile.id,
        name: profile.name,
        country: COUNTRY_TAX_META[profile.countryCode].name,
        countryCode: profile.countryCode,
        region: profile.region,
        lat: profile.lat,
        lng: profile.lng,
        salaryGross,
        salaryGrossRange,
        salaryNet,
        salaryNetRange,
        effectiveTaxRate,
        effectiveTaxRateRange,
        rent: rentMid,
        rentRange,
        rentCenter: rentRange[1],
        rentOuter: rentRange[0],
        living: livingMid,
        livingRange,
        savings,
        savingsRange,
        purchasingPower,
        purchasingPowerRange,
        sunshine: profile.sunshine,
        expatPerk: getExpatPerk(profile.countryCode),
        isUnderdog: false,
        underdogTag: profile.underdogTag,
    };
}

export function buildEuropeCities(opts: CityBuildOptions = {}): CityData[] {
    return CITY_PROFILES.map((p) => buildCityData(p, opts));
}

export function getCityProfile(nameOrId: string): CityProfile | undefined {
    const q = nameOrId.toLowerCase().trim();
    return CITY_PROFILES.find((p) => p.id === q || p.name.toLowerCase() === q);
}

/** Default 200-city global dataset: single, no expat perk, ballpark ranges. */
export const EUROPE_CITIES: CityData[] = buildEuropeCities();
