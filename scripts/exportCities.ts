import fs from 'fs';
import { CITY_PROFILES } from '../data/europeCities';

const output = CITY_PROFILES.map((c) => ({
    id: c.id,
    name: c.name,
    countryCode: c.countryCode,
    region: c.region,
    baseSalaryMidEUR: c.baseSalary,
    baseSalaryRangeEUR: c.baseSalaryRange || [Math.round(c.baseSalary * 0.84), Math.round(c.baseSalary * 1.16)],
    rentCenterEUR: c.rent.center,
    rentOuterEUR: c.rent.outer,
    livingCostEUR: c.living,
    livingCostRangeEUR: c.livingRange || [Math.round(c.living * 0.86), Math.round(c.living * 1.14)],
    sunshineHoursPerYear: c.sunshine,
    isSleeperCity: !!c.isUnderdog,
    sleeperPurchasingPowerTag: c.underdogTag || null,
}));

fs.writeFileSync('public/cities_dataset.json', JSON.stringify(output, null, 2), 'utf-8');
fs.writeFileSync('cities_dataset.json', JSON.stringify(output, null, 2), 'utf-8');

console.log(`Exported ${output.length} cities successfully.`);
