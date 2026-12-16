import { describe, expect, it } from 'vitest';
import { analyzeListing } from './compare';
import type { Listing, ListingsMap } from './types';

function listing(id: string, price: number, overrides: Partial<Listing> = {}): Listing {
  return {
    id,
    url: `https://www.willhaben.at/iad/gebrauchtwagen/d/auto/vw-golf-${id}`,
    title: 'VW Golf',
    price_eur: price,
    price_history: [],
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
    ...overrides,
  };
}

const target = listing('900000001', 15000);

function mapWith(count: number): ListingsMap {
  const map: ListingsMap = { [target.id]: target };
  // Same listing stored under another key with tracking params; must still be treated as the target.
  map.dup = listing('dup', 15000, { url: `${target.url}?utm=x` });
  for (let i = 0; i < count; i += 1) {
    const comp = listing(String(800000000 + i), 20000);
    map[comp.id] = comp;
  }
  return map;
}

describe('analyzeListing', () => {
  it('reports not_enough_data with fewer than 10 comparables', () => {
    const analysis = analyzeListing(target, mapWith(9));
    expect(analysis.comparables_count).toBe(9);
    expect(analysis.not_enough_data).toBe(true);
    expect(analysis.deal_score).toBeNull();
  });

  it('estimates a price and a positive deal score for a cheaper target', () => {
    const analysis = analyzeListing(target, mapWith(10));
    expect(analysis.not_enough_data).toBe(false);
    expect(analysis.expected_price).toBe(20000);
    expect(analysis.deal_score).toBeCloseTo(0.25);
  });

  it('never includes the target in comparables', () => {
    const analysis = analyzeListing(target, mapWith(10));
    for (const comp of analysis.comparables) {
      expect(comp.id).not.toBe(target.id);
      expect(comp.id).not.toBe('dup');
    }
  });
});
