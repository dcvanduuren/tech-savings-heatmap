import fs from 'fs';
import { CITY_PROFILES } from '../data/europeCities';

const headers = [
    'ID',
    'City',
    'Country',
    'Region',
    'BaseSalary_EUR',
    'BaseSalary_Min_EUR',
    'BaseSalary_Max_EUR',
    'Rent_Center_EUR',
    'Rent_Outer_EUR',
    'Living_Cost_EUR',
    'Sunshine_Hours',
    'Is_Sleeper',
    'Sleeper_Perk_Tag'
];

const rows = CITY_PROFILES.map((c) => {
    const minSal = c.baseSalaryRange ? c.baseSalaryRange[0] : Math.round(c.baseSalary * 0.84);
    const maxSal = c.baseSalaryRange ? c.baseSalaryRange[1] : Math.round(c.baseSalary * 1.16);
    const tag = (c.underdogTag || '').replace(/"/g, '""');
    return [
        c.id,
        `"${c.name}"`,
        c.countryCode,
        c.region,
        c.baseSalary,
        minSal,
        maxSal,
        c.rent.center,
        c.rent.outer,
        c.living,
        c.sunshine,
        c.isUnderdog ? 'TRUE' : 'FALSE',
        `"${tag}"`
    ].join(',');
});

const csv = [headers.join(','), ...rows].join('\n');
fs.writeFileSync('public/cities_dataset.csv', csv, 'utf-8');
fs.writeFileSync('cities_dataset.csv', csv, 'utf-8');

console.log('Exported CSV successfully.');
