import type { CuisineType, MenuItem, Restaurant } from '../../src/types';
import { ProviderError } from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asNonEmptyString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return undefined;
}

function inferCuisine(rawCuisines: string[]): CuisineType {
  const joined = rawCuisines.join(' ').toLowerCase();
  if (joined.includes('biryani') || joined.includes('mughlai')) return 'Biryani';
  if (joined.includes('momo') || joined.includes('tibetan') || joined.includes('chinese')) return 'Momos';
  if (joined.includes('south indian') || joined.includes('dosa') || joined.includes('idli')) return 'South Indian';
  if (joined.includes('roll') || joined.includes('wrap') || joined.includes('kathi')) return 'Rolls';
  if (joined.includes('bengali')) return 'Bengali Bowls';
  return 'Cafe & Chai';
}

function parseNumericPrice(raw: unknown): { value: number; known: boolean } {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    // Handle paise if value clearly exceeds typical INR dish pricing
    const normalized = raw >= 5000 && Number.isInteger(raw) ? raw / 100 : raw;
    return { value: Math.round(normalized), known: true };
  }
  if (typeof raw === 'string') {
    const cleaned = raw.replace(/[₹,\s]/g, '');
    const parsed = Number(cleaned);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return { value: Math.round(parsed), known: true };
    }
  }
  return { value: 0, known: false };
}

function parseDistanceKm(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Number(raw.toFixed(1));
  }
  if (typeof raw === 'string') {
    const match = raw.match(/[\d.]+/);
    if (match) {
      const n = Number(match[0]);
      if (Number.isFinite(n) && n >= 0) return Number(n.toFixed(1));
    }
  }
  return 0;
}

function parseEtaMinutes(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (isRecord(raw)) {
    const slaString = asNonEmptyString(raw.slaString);
    if (slaString) return slaString;
    if (typeof raw.deliveryTime === 'number' && Number.isFinite(raw.deliveryTime)) {
      return `${Math.round(raw.deliveryTime)} min`;
    }
  }
  return 'ETA unavailable';
}

function parseAvailability(raw: unknown): 'OPEN' | 'CLOSED' | 'UNKNOWN' {
  const status = asNonEmptyString(raw)?.toUpperCase();
  if (!status) return 'UNKNOWN';
  if (status === 'OPEN') return 'OPEN';
  if (status === 'CLOSED' || status === 'TEMPORARILY_CLOSED' || status === 'UNAVAILABLE') {
    return 'CLOSED';
  }
  return 'UNKNOWN';
}

/**
 * Unwraps MCP JSON-RPC 2.0 tool responses.
 * Supports both structuredContent and JSON-serialized content[].text per MCP spec.
 */
export function parseMcpToolPayload(rpcPayload: unknown): Record<string, unknown> {
  if (!isRecord(rpcPayload)) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP response was not a JSON object.');
  }

  if (isRecord(rpcPayload.error)) {
    const errMsg = asNonEmptyString(rpcPayload.error.message) ?? 'MCP JSON-RPC error returned.';
    const code = rpcPayload.error.code;
    if (code === -32001 || code === 401 || code === 403) {
      throw new ProviderError('AUTH_ERROR', errMsg, 401);
    }
    throw new ProviderError('INVALID_RESPONSE', errMsg, 502);
  }

  const result = rpcPayload.result;
  if (!isRecord(result)) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP response missing result envelope.');
  }

  if (result.isError === true) {
    const errText = extractTextContent(result.content) ?? 'Swiggy MCP tool reported an error.';
    if (/unauthor|auth|token|expired|forbidden/i.test(errText)) {
      throw new ProviderError('AUTH_ERROR', errText, 401);
    }
    throw new ProviderError('INVALID_RESPONSE', errText, 502);
  }

  if (isRecord(result.structuredContent)) {
    // Unwrap nested `data` envelope if present
    if (isRecord(result.structuredContent.data)) {
      return result.structuredContent.data;
    }
    return result.structuredContent;
  }

  const text = extractTextContent(result.content);
  if (!text) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP tool returned empty content.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP tool returned non-JSON content.');
  }

  if (!isRecord(parsed)) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy MCP tool payload must be an object.');
  }

  return isRecord(parsed.data) ? parsed.data : parsed;
}

function extractTextContent(content: unknown): string | undefined {
  if (!Array.isArray(content)) return undefined;
  for (const entry of content) {
    if (isRecord(entry) && entry.type === 'text' && typeof entry.text === 'string') {
      const trimmed = entry.text.trim();
      if (trimmed) return trimmed;
    }
  }
  return undefined;
}

/**
 * Normalizes a Swiggy MCP search_restaurants record into the Campus Pods Restaurant model
 * while preserving the original Swiggy restaurant ID in both `id` and `externalId`.
 */
export function normalizeMcpRestaurant(raw: unknown): Restaurant | null {
  if (!isRecord(raw)) return null;

  const id = asNonEmptyString(raw.id) ?? asNonEmptyString(raw.restaurantId);
  const name = asNonEmptyString(raw.name);
  if (!id || !name) return null;

  const rawCuisines = Array.isArray(raw.cuisines)
    ? raw.cuisines.filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
    : [];

  const ratingNum = typeof raw.rating === 'number' ? raw.rating : Number(raw.rating);
  const ratingKnown = Number.isFinite(ratingNum) && ratingNum > 0 && ratingNum <= 5;

  const deliveryFeeParsed = parseNumericPrice(raw.deliveryFee);
  const availabilityStatus = parseAvailability(raw.availabilityStatus ?? raw.availability);

  return {
    id,
    externalId: id,
    source: 'mcp',
    availabilityStatus,
    name,
    cuisine: inferCuisine(rawCuisines),
    tagline: rawCuisines.length > 0 ? rawCuisines.join(' · ') : 'Live Swiggy listing',
    rating: ratingKnown ? Number(ratingNum.toFixed(1)) : 0,
    ratingKnown,
    reviewCount: typeof raw.reviewCount === 'number' && Number.isFinite(raw.reviewCount) ? Math.max(0, Math.round(raw.reviewCount)) : 0,
    etaMinutes: parseEtaMinutes(raw.sla ?? raw.eta),
    distanceKm: parseDistanceKm(raw.distance ?? (isRecord(raw.sla) ? raw.sla.lastMileTravel : undefined)),
    minOrder: 0,
    deliveryFee: deliveryFeeParsed.value,
    deliveryFeeKnown: deliveryFeeParsed.known,
    freeDeliveryThreshold: 0,
    discountThreshold: 0,
    discountAmount: 0,
    packagingPerMember: 10,
    isPureVeg: Boolean(raw.isVeg || raw.pureVeg),
    areaLabel: asNonEmptyString(raw.areaName ?? raw.locality) ?? 'Swiggy Live Area',
    menu: [],
  };
}

export function normalizeMcpRestaurantsPayload(payload: Record<string, unknown>): {
  openRestaurants: Restaurant[];
  filteredClosedCount: number;
  hasMore: boolean;
  page?: number;
  nextOffset?: string;
} {
  const list = Array.isArray(payload.restaurants)
    ? payload.restaurants
    : Array.isArray(payload.items)
    ? payload.items
    : null;

  if (!list) {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy search_restaurants response missing restaurants array.');
  }

  const normalized = list
    .map((entry) => normalizeMcpRestaurant(entry))
    .filter((r): r is Restaurant => r !== null);

  // Per Swiggy Food MCP docs: only recommend restaurants reported as OPEN
  const openRestaurants = normalized.filter((r) => r.availabilityStatus === 'OPEN');
  const filteredClosedCount = normalized.length - openRestaurants.length;

  return {
    openRestaurants,
    filteredClosedCount,
    hasMore: Boolean(payload.hasMore),
    page: typeof payload.page === 'number' ? payload.page : undefined,
    nextOffset: asNonEmptyString(payload.nextOffset),
  };
}

export function normalizeMcpMenuItem(raw: unknown, fallbackCategory = 'Menu'): MenuItem | null {
  if (!isRecord(raw)) return null;

  const id = asNonEmptyString(raw.id) ?? asNonEmptyString(raw.menu_item_id) ?? asNonEmptyString(raw.itemId);
  const name = asNonEmptyString(raw.name);
  if (!id || !name) return null;

  const priceParsed = parseNumericPrice(raw.finalPrice ?? raw.price ?? raw.defaultPrice);
  const inStock = raw.inStock === false || raw.isAvailable === false ? false : true;

  const vegExplicit =
    typeof raw.isVeg === 'boolean'
      ? raw.isVeg
      : typeof raw.vegClassifier === 'string'
      ? raw.vegClassifier.toUpperCase() === 'VEG'
      : undefined;

  const hasAddons = Boolean(
    raw.hasAddons || (Array.isArray(raw.addons) && raw.addons.length > 0)
  );
  const hasVariants = Boolean(
    (Array.isArray(raw.variations) && raw.variations.length > 0) ||
      (isRecord(raw.variantsV2) && Object.keys(raw.variantsV2).length > 0) ||
      (Array.isArray(raw.variantsV2) && raw.variantsV2.length > 0)
  );

  const description =
    asNonEmptyString(raw.shortDescription) ??
    asNonEmptyString(raw.description) ??
    asNonEmptyString(raw.longDescription) ??
    '';

  return {
    id,
    externalId: id,
    name,
    category: asNonEmptyString(raw.category) ?? fallbackCategory,
    price: priceParsed.value,
    priceKnown: priceParsed.known,
    description,
    isVeg: vegExplicit ?? true,
    vegKnown: vegExplicit !== undefined,
    isBestseller: Boolean(raw.isBestseller),
    inStock,
    hasAddons,
    hasVariants,
  };
}

/**
 * Flattens both flat (`categories[].items`) and nested (`categories[].subcategories[].items`)
 * Swiggy Food MCP menu responses while keeping pagination and stock flags intact.
 */
export function normalizeMcpMenuPayload(payload: Record<string, unknown>): {
  items: MenuItem[];
  hasMore: boolean;
  page?: number;
  nextOffset?: string;
} {
  const rawCategories = payload.categories;
  const collected: MenuItem[] = [];

  if (Array.isArray(rawCategories)) {
    for (const cat of rawCategories) {
      if (!isRecord(cat)) continue;
      const catTitle = asNonEmptyString(cat.title) ?? asNonEmptyString(cat.name) ?? 'Menu';

      if (Array.isArray(cat.items)) {
        for (const rawItem of cat.items) {
          const item = normalizeMcpMenuItem(rawItem, catTitle);
          if (item) collected.push(item);
        }
      }

      if (Array.isArray(cat.subcategories)) {
        for (const sub of cat.subcategories) {
          if (!isRecord(sub)) continue;
          const subTitle = asNonEmptyString(sub.title) ?? asNonEmptyString(sub.name) ?? catTitle;
          if (Array.isArray(sub.items)) {
            for (const rawItem of sub.items) {
              const item = normalizeMcpMenuItem(rawItem, subTitle);
              if (item) collected.push(item);
            }
          }
        }
      }
    }
  } else if (Array.isArray(payload.items)) {
    for (const rawItem of payload.items) {
      const item = normalizeMcpMenuItem(rawItem, 'Search Results');
      if (item) collected.push(item);
    }
  } else {
    throw new ProviderError('INVALID_RESPONSE', 'Swiggy menu response missing categories or items array.');
  }

  return {
    items: collected,
    hasMore: Boolean(payload.hasMore),
    page: typeof payload.page === 'number' ? payload.page : undefined,
    nextOffset: asNonEmptyString(payload.nextOffset),
  };
}
