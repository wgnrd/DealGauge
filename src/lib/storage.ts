import type { Listing, ListingsMap } from './types';
import { mergeListing } from './parse';

const KEY = 'listings_v1';

// Writes are load-mutate-save of the whole map; chaining them stops overlapping writes from losing each other's changes.
let queue: Promise<unknown> = Promise.resolve();
function serialize<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

async function writeListings(listings: ListingsMap): Promise<void> {
  await browser.storage.local.set({ [KEY]: listings });
}

export async function loadListings(): Promise<ListingsMap> {
  const result = await browser.storage.local.get(KEY);
  return (result[KEY] as ListingsMap) ?? {};
}

export function saveListings(listings: ListingsMap): Promise<void> {
  return serialize(() => writeListings(listings));
}

export function upsertListings(incoming: Listing[]): Promise<ListingsMap> {
  return serialize(async () => {
    const listings = await loadListings();
    let changed = false;
    for (const item of incoming) {
      const existing = listings[item.id];
      const merged = mergeListing(existing, item);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(merged)) {
        listings[item.id] = merged;
        changed = true;
      }
    }
    if (changed) {
      await writeListings(listings);
    }
    return listings;
  });
}

export async function countListings(): Promise<number> {
  const listings = await loadListings();
  return Object.keys(listings).length;
}

export async function getListing(id: string): Promise<Listing | null> {
  const listings = await loadListings();
  return listings[id] ?? null;
}

export function clearAllListings(): Promise<void> {
  return serialize(() => browser.storage.local.remove(KEY));
}

export function deleteListing(id: string): Promise<boolean> {
  return serialize(async () => {
    const listings = await loadListings();
    if (!listings[id]) return false;
    delete listings[id];
    await writeListings(listings);
    return true;
  });
}

export function pruneListingsOlderThan(days: number): Promise<number> {
  return serialize(async () => {
    if (!Number.isFinite(days) || days <= 0) return 0;
    const listings = await loadListings();
    const threshold = Date.now() - days * 24 * 60 * 60 * 1000;
    let removed = 0;
    for (const [id, listing] of Object.entries(listings)) {
      const captured = Date.parse(listing.captured_at ?? '');
      if (Number.isFinite(captured) && captured < threshold) {
        delete listings[id];
        removed += 1;
      }
    }
    if (removed > 0) {
      await writeListings(listings);
    }
    return removed;
  });
}
