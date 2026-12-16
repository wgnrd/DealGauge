import { describe, expect, it } from 'vitest';
import { mergeListing, parseMileageKm, parsePriceEur, parseYear } from './parse';
import type { Listing } from './types';

describe('parsePriceEur', () => {
  it.each([
    ['€ 15.990', 15990],
    ['15,990 €', 15990],
    ['', null],
    [null, null],
  ])('%s -> %s', (input, expected) => {
    expect(parsePriceEur(input)).toBe(expected);
  });
});

describe('parseYear / parseMileageKm', () => {
  it('reads the year from an EZ date', () => {
    expect(parseYear('EZ 03/2019')).toBe(2019);
  });

  it('reads dotted mileage', () => {
    expect(parseMileageKm('120.000 km')).toBe(120000);
  });
});

describe('mergeListing', () => {
  const base: Listing = {
    id: 'a',
    url: 'https://www.willhaben.at/iad/a',
    title: 'VW Golf',
    price_eur: 15000,
    price_history: [{ price_eur: 15000, captured_at: '2026-01-01T00:00:00.000Z' }],
    brand: 'vw',
    model: 'golf',
    trim: null,
    year: 2019,
    mileage_km: 100000,
    ps: null,
    erstzulassung: null,
    fuel: null,
    drivetrain: null,
    transmission: null,
    captured_at: '2026-01-01T00:00:00.000Z',
    source: 'search',
  };

  it('appends a new price to the history', () => {
    const merged = mergeListing(base, { ...base, price_eur: 14000, captured_at: '2026-02-01T00:00:00.000Z' });
    expect(merged.price_eur).toBe(14000);
    expect(merged.price_history.map((entry) => entry.price_eur)).toEqual([15000, 14000]);
  });

  it('does not append a repeated price', () => {
    const merged = mergeListing(base, { ...base, captured_at: '2026-02-01T00:00:00.000Z' });
    expect(merged.price_history).toHaveLength(1);
  });
});
