import { classifyFromTitle } from './classify';
import {
  canonicalizeUrl,
  extractTextCandidates,
  nowIso,
  parseMileageKm,
  parsePowerPs,
  parsePriceEur,
  parseYear,
  normalizeText,
} from './parse';
import type { Listing } from './types';

// Reads willhaben.at pages into Listings. Every page-level function takes the Document so it can run against saved HTML.
export function isDetailPage(doc: Document = document): boolean {
  return doc.location.pathname.startsWith('/iad/') && doc.location.pathname.includes('/d/');
}

export function isWillhaben(doc: Document = document): boolean {
  return doc.location.hostname === 'www.willhaben.at';
}

function extractTitleFromDetail(doc: Document): string | null {
  const h1 = doc.querySelector('h1');
  if (h1?.textContent) return h1.textContent.trim();
  const candidates = extractTextCandidates(doc, '[data-testid*="title"], [class*="title"]');
  return candidates[0] ?? null;
}

function extractPriceFromDetail(doc: Document): number | null {
  const priceCandidates = extractTextCandidates(doc, '[data-testid*="price"], [class*="price"]');
  for (const candidate of priceCandidates) {
    const price = parsePriceEur(candidate);
    if (price) return price;
  }
  const bodyText = doc.body?.innerText ?? '';
  return parsePriceEur(bodyText);
}

function findBasisdatenRoot(doc: Document): Element | null {
  const headings = Array.from(doc.querySelectorAll('h2, h3, h4'));
  for (const heading of headings) {
    const text = normalizeText(heading.textContent);
    if (!text || !text.includes('basisdaten')) continue;
    let sibling = heading.nextElementSibling;
    while (sibling) {
      if (sibling.querySelector('[data-testid="attribute-item"]')) return sibling;
      sibling = sibling.nextElementSibling;
    }
    const parent = heading.parentElement;
    if (parent && parent.querySelector('[data-testid="attribute-item"]')) return parent;
  }
  return null;
}

function extractBasisdatenValue(root: ParentNode, label: string): string | null {
  const items = Array.from(root.querySelectorAll('[data-testid="attribute-item"]'));
  for (const item of items) {
    const title = item.querySelector('[data-testid="attribute-title"]')?.textContent ?? '';
    const value = item.querySelector('[data-testid="attribute-value"]')?.textContent ?? '';
    if (!title || !value) continue;
    if (normalizeText(title).includes(label)) return value.trim();
  }
  return null;
}

function extractDetailSpecs(doc: Document): {
  year: number | null;
  mileage_km: number | null;
  ps: number | null;
  erstzulassung: string | null;
  fuel: string | null;
  drivetrain: string | null;
  transmission: string | null;
} {
  const text = doc.body?.innerText ?? '';
  const basisdatenRoot = findBasisdatenRoot(doc);
  const erstzulassung = basisdatenRoot ? extractBasisdatenValue(basisdatenRoot, 'erstzulassung') : null;
  const fuel = basisdatenRoot ? extractBasisdatenValue(basisdatenRoot, 'treibstoff') : null;
  const drivetrain = basisdatenRoot ? extractBasisdatenValue(basisdatenRoot, 'antrieb') : null;
  const transmission = basisdatenRoot ? extractBasisdatenValue(basisdatenRoot, 'getriebeart') : null;
  const yearFromBasis = erstzulassung ? parseYear(erstzulassung) : null;
  return {
    year: yearFromBasis ?? parseYear(text),
    mileage_km: parseMileageKm(text),
    ps: parsePowerPs(text),
    erstzulassung,
    fuel,
    drivetrain,
    transmission,
  };
}

export function buildDetailListing(doc: Document = document): Listing | null {
  if (!isWillhaben(doc) || !isDetailPage(doc)) return null;
  const url = canonicalizeUrl(doc.location.href);
  const capturedAt = nowIso();
  const title = extractTitleFromDetail(doc);
  const price = extractPriceFromDetail(doc);
  const { year, mileage_km, ps, erstzulassung, fuel, drivetrain, transmission } = extractDetailSpecs(doc);
  const classified = classifyFromTitle(title);
  return {
    id: url,
    url,
    title,
    price_eur: price,
    price_history: price !== null ? [{ price_eur: price, captured_at: capturedAt }] : [],
    brand: classified.brand,
    model: classified.model,
    trim: classified.trim,
    year,
    mileage_km,
    ps,
    erstzulassung,
    fuel,
    drivetrain,
    transmission,
    captured_at: capturedAt,
    source: 'detail',
  };
}

function extractCardTitle(card: Element): string | null {
  const titleCandidate =
    (card.querySelector('h2, h3, [data-testid*="title"]') as HTMLElement | null)?.innerText ??
    (card.querySelector('a[href*="/iad/"]') as HTMLElement | null)?.innerText ??
    card.textContent;
  return titleCandidate ? titleCandidate.trim() : null;
}

function extractCardPrice(card: Element): number | null {
  const priceCandidate =
    (card.querySelector('[data-testid*="price"], [class*="price"]') as HTMLElement | null)?.innerText ??
    card.textContent;
  return parsePriceEur(priceCandidate ?? null);
}

function extractCardTeaserAttributes(card: Element): Array<{ value: string; label: string }> {
  const rows = Array.from(card.querySelectorAll('[data-testid^="search-result-entry-teaser-attributes-"]'));
  const attributes: Array<{ value: string; label: string }> = [];
  for (const row of rows) {
    const spans = Array.from(row.querySelectorAll('span')) as HTMLElement[];
    if (spans.length === 0) continue;
    const value = spans[0]?.innerText?.trim() ?? '';
    const label = spans[1]?.innerText?.trim() ?? '';
    if (!value) continue;
    attributes.push({ value, label });
  }
  return attributes;
}

function extractCardAttributeValue(card: Element, labelNeedles: string[]): string | null {
  const attrs = extractCardTeaserAttributes(card);
  const match = attrs.find((attr) => {
    const label = normalizeText(attr.label);
    return labelNeedles.some((needle) => label.includes(needle));
  });
  return match?.value?.trim() ?? null;
}

function extractCardYear(card: Element): number | null {
  const attrs = extractCardTeaserAttributes(card);
  const ezAttr = attrs.find((attr) => {
    const label = normalizeText(attr.label);
    return label.includes('ez') || label.includes('erstzulassung');
  });
  if (ezAttr) {
    const parsed = parseYear(`${ezAttr.value} ${ezAttr.label}`);
    if (parsed !== null) return parsed;
  }

  const text = card.textContent ?? '';
  const match = text.match(/Erstzulassung[^0-9]*(19[8-9]\d|20[0-2]\d|203[0-5])/i);
  if (match) return Number.parseInt(match[1], 10);
  return parseYear(text);
}

function extractCardMileage(card: Element): number | null {
  const attrs = extractCardTeaserAttributes(card);
  const kmAttr = attrs.find((attr) => normalizeText(attr.label).includes('km'));
  if (kmAttr) {
    const parsed = parseMileageKm(`${kmAttr.value} km`);
    if (parsed !== null) return parsed;
  }

  const text = card.textContent ?? '';
  return parseMileageKm(text);
}

function extractCardPs(card: Element): number | null {
  const attrs = extractCardTeaserAttributes(card);
  const psAttr = attrs.find((attr) => normalizeText(attr.label).includes('ps'));
  if (psAttr) {
    const parsed = parsePowerPs(`${psAttr.value} PS`);
    if (parsed !== null) return parsed;
  }

  const text = card.textContent ?? '';
  return parsePowerPs(text);
}

function extractCardFuel(card: Element): string | null {
  return extractCardAttributeValue(card, ['treibstoff', 'kraftstoff']);
}

function extractCardDrivetrain(card: Element): string | null {
  return extractCardAttributeValue(card, ['antrieb']);
}

function extractCardTransmission(card: Element): string | null {
  return extractCardAttributeValue(card, ['getriebe', 'getriebeart']);
}

export type SearchCard = { url: string; anchor: HTMLAnchorElement; card: Element | null };

// One lookup for both capture and badge placement, so they agree on what a card is.
export function findSearchCards(doc: Document = document): SearchCard[] {
  const anchors = Array.from(doc.querySelectorAll('a[href*="/iad/"]')) as HTMLAnchorElement[];
  const byUrl = new Map<string, SearchCard>();
  for (const anchor of anchors) {
    if (!anchor.href?.includes('/iad/')) continue;
    const url = canonicalizeUrl(anchor.href);
    if (byUrl.has(url)) continue;
    byUrl.set(url, { url, anchor, card: anchor.closest('article, li') ?? anchor.closest('div') });
  }
  return [...byUrl.values()];
}

export function extractSearchListings(doc: Document = document): Listing[] {
  if (!isWillhaben(doc)) return [];
  const listings: Listing[] = [];
  for (const { url, anchor, card } of findSearchCards(doc)) {
    const title = card ? extractCardTitle(card) : (anchor.innerText?.trim() ?? null);
    const price = card ? extractCardPrice(card) : parsePriceEur(anchor.innerText ?? null);
    const year = card ? extractCardYear(card) : null;
    const mileage_km = card ? extractCardMileage(card) : null;
    const ps = card ? extractCardPs(card) : null;
    const fuel = card ? extractCardFuel(card) : null;
    const drivetrain = card ? extractCardDrivetrain(card) : null;
    const transmission = card ? extractCardTransmission(card) : null;
    const capturedAt = nowIso();
    const classified = classifyFromTitle(title);
    listings.push({
      id: url,
      url,
      title,
      price_eur: price,
      price_history: price !== null ? [{ price_eur: price, captured_at: capturedAt }] : [],
      brand: classified.brand,
      model: classified.model,
      trim: classified.trim,
      year,
      mileage_km,
      ps,
      erstzulassung: null,
      fuel,
      drivetrain,
      transmission,
      captured_at: capturedAt,
      source: 'search',
    });
  }
  return listings;
}

export function findPriceElement(card: Element): HTMLElement | null {
  const selectors = ['[data-testid*="price"]', '[class*="price"]'];
  for (const selector of selectors) {
    const el = card.querySelector(selector) as HTMLElement | null;
    if (el?.innerText?.includes('€')) return el;
  }
  const candidates = Array.from(card.querySelectorAll('span, div, p')) as HTMLElement[];
  return candidates.find((el) => /€/.test(el.innerText ?? '')) ?? null;
}

export function findDetailPriceElement(doc: Document = document): HTMLElement | null {
  const selectors = ['[data-testid*="price"]', '[class*="price"]'];
  for (const selector of selectors) {
    const el = doc.querySelector(selector) as HTMLElement | null;
    if (el?.innerText?.includes('€')) return el;
  }
  const labelCandidates = Array.from(doc.querySelectorAll('span, div, p')) as HTMLElement[];
  const labelEl = labelCandidates.find((el) => /verkaufspreis/i.test(el.innerText ?? ''));
  if (labelEl) {
    const container = labelEl.closest('section, div, li') ?? labelEl.parentElement;
    if (container) {
      const valueEl = (Array.from(container.querySelectorAll('span, div, p')) as HTMLElement[])
        .reverse()
        .find((el) => /€/.test(el.innerText ?? ''));
      if (valueEl) return valueEl;
    }
  }
  return labelCandidates.find((el) => /€/.test(el.innerText ?? '')) ?? null;
}
