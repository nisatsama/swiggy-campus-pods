import { CUISINES, ORDERING_SLOTS } from '../../src/data/seedData';
import type {
  CatalogSource,
  CuisineType,
  MenuItem,
  OrderingSlot,
  Pod,
  Restaurant,
  SmartMatchDishRef,
  SmartMatchItem,
  SmartMatchRequest,
  SmartMatchResponse,
} from '../../src/types';

const VALID_CUISINES = new Set<string>(CUISINES);
const VALID_SLOTS = new Set<string>(ORDERING_SLOTS);

export interface SanitizedMatchRequest {
  query: string;
  budgetPerPerson?: number;
  cuisine?: CuisineType | 'All';
  desiredTime?: OrderingSlot | 'Any';
  groupSize: number;
  pickupLocation?: string;
  currentUserId?: string;
  pods: Pod[];
}

export interface CandidateContext {
  catalogSource: CatalogSource;
  eligibleRestaurants: Restaurant[];
  excludedRestaurantsCount: number;
  eligiblePods: Pod[];
  excludedPodsCount: number;
  allRestaurantsById: Map<string, Restaurant>;
  eligiblePodsById: Map<string, Pod>;
  eligibleRestaurantsById: Map<string, Restaurant>;
  menuItemsByRestAndId: Map<string, Map<string, MenuItem>>;
  futureTimeRequested: boolean;
  vegPreference: boolean;
  queryTokens: string[];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clampInt(raw: unknown, fallback: number, min: number, max: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function sanitizePodForMatch(raw: unknown): Pod | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 100) : '';
  const title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 120) : '';
  const restaurantId = typeof raw.restaurantId === 'string' ? raw.restaurantId.trim().slice(0, 100) : '';
  if (!id || !title || !restaurantId) return null;

  const membersRaw = Array.isArray(raw.members) ? raw.members : [];
  const members = membersRaw
    .map((m) => {
      if (!isRecord(m) || typeof m.id !== 'string' || typeof m.name !== 'string') return null;
      return {
        id: m.id.trim().slice(0, 80),
        name: m.name.trim().slice(0, 80),
        department: typeof m.department === 'string' ? m.department.slice(0, 80) : 'Student',
        year: typeof m.year === 'string' ? m.year.slice(0, 40) : '',
        initials: typeof m.initials === 'string' ? m.initials.slice(0, 4) : 'ST',
        role: m.role === 'host' ? ('host' as const) : ('member' as const),
        joinedAt: typeof m.joinedAt === 'string' ? m.joinedAt.slice(0, 40) : '',
      };
    })
    .filter((m): m is NonNullable<typeof m> => m !== null);

  if (members.length === 0) return null;

  const cartRaw = Array.isArray(raw.cart) ? raw.cart : [];
  const cart = cartRaw
    .map((c) => {
      if (!isRecord(c) || typeof c.id !== 'string' || typeof c.menuItemId !== 'string' || typeof c.name !== 'string') return null;
      const price = typeof c.price === 'number' && Number.isFinite(c.price) && c.price >= 0 ? Math.round(c.price) : 0;
      const quantity = clampInt(c.quantity, 1, 1, 99);
      return {
        id: c.id.slice(0, 100),
        menuItemId: c.menuItemId.slice(0, 80),
        memberId: typeof c.memberId === 'string' ? c.memberId.slice(0, 80) : '',
        name: c.name.slice(0, 120),
        price,
        isVeg: Boolean(c.isVeg),
        quantity,
      };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  const cuisineRaw = typeof raw.cuisine === 'string' ? raw.cuisine.trim() : '';
  const slotRaw = typeof raw.orderingSlot === 'string' ? raw.orderingSlot.trim() : '';

  return {
    id,
    title,
    restaurantId,
    cuisine: VALID_CUISINES.has(cuisineRaw) ? (cuisineRaw as CuisineType) : 'Cafe & Chai',
    budgetPerPerson: clampInt(raw.budgetPerPerson, 180, 50, 5000),
    orderingSlot: VALID_SLOTS.has(slotRaw) ? (slotRaw as OrderingSlot) : 'Dinner',
    cutoffTime: typeof raw.cutoffTime === 'string' ? raw.cutoffTime.trim().slice(0, 60) : '',
    maxMembers: clampInt(raw.maxMembers, 5, 1, 10),
    pickupLocation: typeof raw.pickupLocation === 'string' ? raw.pickupLocation.trim().slice(0, 120) : '',
    note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 300) : '',
    status: raw.status === 'closed' ? 'closed' : 'open',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt.slice(0, 60) : '',
    hostId: typeof raw.hostId === 'string' ? raw.hostId.slice(0, 80) : members[0].id,
    splitMode: raw.splitMode === 'proportional' ? 'proportional' : 'equal',
    isLocked: Boolean(raw.isLocked || raw.demoOrderSimulatedAt),
    members,
    cart,
  };
}

export function sanitizeMatchRequest(body: unknown): { ok: true; data: SanitizedMatchRequest } | { ok: false; error: string } {
  if (!isRecord(body)) {
    return { ok: false, error: 'Request body must be a JSON object.' };
  }

  const rawReq = body as Partial<SmartMatchRequest>;
  const query = typeof rawReq.query === 'string' ? rawReq.query.trim().slice(0, 400) : '';
  if (query.length < 3) {
    return { ok: false, error: 'Please describe what you want to eat (at least 3 characters).' };
  }

  let budgetPerPerson: number | undefined;
  if (rawReq.budgetPerPerson !== undefined && rawReq.budgetPerPerson !== null && String(rawReq.budgetPerPerson).trim() !== '') {
    const parsed = Number(rawReq.budgetPerPerson);
    if (!Number.isFinite(parsed) || parsed < 20 || parsed > 5000) {
      return { ok: false, error: 'Budget per person must be between ₹20 and ₹5,000.' };
    }
    budgetPerPerson = Math.round(parsed);
  }

  const cuisineRaw = typeof rawReq.cuisine === 'string' ? rawReq.cuisine.trim() : '';
  const cuisine: CuisineType | 'All' | undefined =
    cuisineRaw === 'All'
      ? 'All'
      : VALID_CUISINES.has(cuisineRaw)
      ? (cuisineRaw as CuisineType)
      : undefined;

  const timeRaw = typeof rawReq.desiredTime === 'string' ? rawReq.desiredTime.trim() : '';
  const desiredTime: OrderingSlot | 'Any' | undefined =
    timeRaw === 'Any'
      ? 'Any'
      : VALID_SLOTS.has(timeRaw)
      ? (timeRaw as OrderingSlot)
      : undefined;

  const groupSize = rawReq.groupSize !== undefined ? clampInt(rawReq.groupSize, 1, 1, 10) : 1;

  const pickupRaw = typeof rawReq.pickupLocation === 'string' ? rawReq.pickupLocation.trim().slice(0, 120) : '';
  const pickupLocation =
    pickupRaw && pickupRaw !== 'Any'
      ? pickupRaw
      : undefined;

  const currentUserId =
    typeof rawReq.currentUserId === 'string' && rawReq.currentUserId.trim()
      ? rawReq.currentUserId.trim().slice(0, 80)
      : undefined;

  const podsRaw = Array.isArray(rawReq.pods) ? rawReq.pods.slice(0, 50) : [];
  const pods = podsRaw.map(sanitizePodForMatch).filter((p): p is Pod => p !== null);

  return {
    ok: true,
    data: {
      query,
      budgetPerPerson,
      cuisine,
      desiredTime,
      groupSize,
      pickupLocation,
      currentUserId,
      pods,
    },
  };
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'want', 'need', 'looking', 'food', 'order',
  'under', 'below', 'around', 'group', 'students', 'people', 'from', 'some', 'good',
  'best', 'can', 'find', 'something', 'eat', 'share', 'shared', 'pod', 'pods',
]);

function extractTokens(query: string): string[] {
  return Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
    )
  );
}

function detectBudgetFromQuery(query: string): number | undefined {
  const m = query.match(/(?:under|below|max|within|<=?|₹|rs\.?)\s*(\d{2,4})/i);
  if (!m) return undefined;
  const val = Number(m[1]);
  return Number.isFinite(val) && val >= 20 && val <= 5000 ? Math.round(val) : undefined;
}

function detectVegPreference(query: string): boolean {
  const q = query.toLowerCase();
  return /\b(pure\s*veg|vegetarian|veg\s+only|\bveg\b|paneer|dosa|idli)\b/.test(q) &&
    !/\b(non[\s-]?veg|chicken|mutton|egg|fish)\b/.test(q);
}

function detectFutureTimeRequested(query: string, desiredTime?: string): boolean {
  if (/\b(tomorrow|tonight|next\s+week|later|am|pm|midnight|\d{1,2}:\d{2})\b/i.test(query)) {
    return true;
  }
  return Boolean(desiredTime && desiredTime !== 'Any');
}

function detectCuisineFromQuery(query: string): CuisineType | undefined {
  const q = query.toLowerCase();
  if (/\bbiryani|handi|mughlai|chaap\b/.test(q)) return 'Biryani';
  if (/\bmomo|thukpa|dumpling|tibetan\b/.test(q)) return 'Momos';
  if (/\bdosa|idli|vada|sambar|south indian|tiffin\b/.test(q)) return 'South Indian';
  if (/\broll|kathi|wrap|paratha\b/.test(q)) return 'Rolls';
  if (/\bchai|coffee|cafe|fries|sandwich|snack|brownie\b/.test(q)) return 'Cafe & Chai';
  if (/\bbengali|pulao|kosha|luchi|posto|machher|thali|mishti\b/.test(q)) return 'Bengali Bowls';
  return undefined;
}

function detectSlotFromQuery(query: string): OrderingSlot | undefined {
  const q = query.toLowerCase();
  if (/\blunch|afternoon|morning|breakfast\b/.test(q)) return 'Lunch';
  if (/\bevening|post[- ]?lab|snack|4\s*pm|5\s*pm|6\s*pm\b/.test(q)) return 'Evening';
  if (/\bdinner|tonight|7\s*pm|8\s*pm|9\s*pm\b/.test(q)) return 'Dinner';
  if (/\blate[- ]?night|midnight|10\s*pm|11\s*pm|exam\b/.test(q)) return 'Late Night';
  return undefined;
}

export function buildCandidateContext(
  req: SanitizedMatchRequest,
  restaurants: Restaurant[],
  catalogSource: CatalogSource
): CandidateContext {
  const allRestaurantsById = new Map<string, Restaurant>();
  const eligibleRestaurantsById = new Map<string, Restaurant>();
  const menuItemsByRestAndId = new Map<string, Map<string, MenuItem>>();
  const eligibleRestaurants: Restaurant[] = [];
  let excludedRestaurantsCount = 0;

  for (const r of restaurants) {
    allRestaurantsById.set(r.id, r);
    const isOpen =
      r.availabilityStatus === 'OPEN' ||
      (r.availabilityStatus === undefined && catalogSource === 'demo_fallback');
    if (!isOpen) {
      excludedRestaurantsCount += 1;
      continue;
    }
    eligibleRestaurants.push(r);
    eligibleRestaurantsById.set(r.id, r);
    const itemMap = new Map<string, MenuItem>();
    for (const item of r.menu) {
      itemMap.set(item.id, item);
    }
    menuItemsByRestAndId.set(r.id, itemMap);
  }

  const eligiblePods: Pod[] = [];
  const eligiblePodsById = new Map<string, Pod>();
  let excludedPodsCount = 0;

  for (const pod of req.pods) {
    const rest = eligibleRestaurantsById.get(pod.restaurantId);
    const spotsLeft = pod.maxMembers - pod.members.length;
    const alreadyJoined = req.currentUserId
      ? pod.members.some((m) => m.id === req.currentUserId)
      : false;
    const isJoinable =
      pod.status === 'open' &&
      !pod.isLocked &&
      spotsLeft > 0 &&
      spotsLeft >= req.groupSize &&
      !alreadyJoined &&
      Boolean(rest);

    if (!isJoinable) {
      excludedPodsCount += 1;
      continue;
    }
    eligiblePods.push(pod);
    eligiblePodsById.set(pod.id, pod);
  }

  return {
    catalogSource,
    eligibleRestaurants,
    excludedRestaurantsCount,
    eligiblePods,
    excludedPodsCount,
    allRestaurantsById,
    eligiblePodsById,
    eligibleRestaurantsById,
    menuItemsByRestAndId,
    futureTimeRequested: detectFutureTimeRequested(req.query, req.desiredTime),
    vegPreference: detectVegPreference(req.query),
    queryTokens: extractTokens(req.query),
  };
}

/**
 * Computes verifiable estimated per-person cost strictly from real catalogue data.
 * Returns null if menu pricing or delivery fee is unavailable.
 */
function computeVerifiedCostEstimate(
  restaurant: Restaurant,
  dishes: MenuItem[],
  groupSize: number
): number | null {
  const pricedDishes = dishes.filter((d) => d.priceKnown !== false && d.price > 0 && d.inStock !== false);
  if (pricedDishes.length === 0) return null;

  const avgDish = pricedDishes.reduce((s, d) => s + d.price, 0) / pricedDishes.length;
  const deliveryShare =
    restaurant.deliveryFeeKnown === false
      ? 0
      : restaurant.deliveryFee / Math.max(1, groupSize);
  const packaging = restaurant.packagingPerMember || 0;
  return Math.round(avgDish + deliveryShare + packaging);
}

function resolveVerifiedDishes(
  restaurant: Restaurant | undefined,
  menuIds: string[] | undefined,
  ctx: CandidateContext,
  budget?: number
): { verifiedIds: string[]; verifiedDishes: SmartMatchDishRef[]; rawItems: MenuItem[] } {
  if (!restaurant) return { verifiedIds: [], verifiedDishes: [], rawItems: [] };
  const itemMap = ctx.menuItemsByRestAndId.get(restaurant.id);
  if (!itemMap) return { verifiedIds: [], verifiedDishes: [], rawItems: [] };

  const rawItems: MenuItem[] = [];
  const seen = new Set<string>();

  if (Array.isArray(menuIds)) {
    for (const id of menuIds) {
      if (typeof id !== 'string' || seen.has(id)) continue;
      const item = itemMap.get(id);
      if (!item || item.inStock === false) continue;
      seen.add(id);
      rawItems.push(item);
    }
  }

  // Filter strictly within budget when estimating dish suggestions
  const filteredByBudget =
    budget !== undefined
      ? rawItems.filter((d) => d.priceKnown !== false && d.price <= budget)
      : rawItems;

  const finalItems = filteredByBudget.length > 0 ? filteredByBudget : rawItems;

  return {
    verifiedIds: finalItems.slice(0, 3).map((d) => d.id),
    verifiedDishes: finalItems.slice(0, 3).map((d) => ({
      id: d.id,
      name: d.name,
      price: d.priceKnown === false ? null : d.price,
    })),
    rawItems: finalItems.slice(0, 3),
  };
}

/**
 * Deterministic rule-based Smart Match fallback.
 * Used strictly when Gemini credentials are unset, API errors occur, or model output fails grounding.
 */
export function runRuleBasedMatch(
  req: SanitizedMatchRequest,
  ctx: CandidateContext,
  notice: string
): SmartMatchResponse {
  const effectiveBudget = req.budgetPerPerson ?? detectBudgetFromQuery(req.query);
  const effectiveCuisine =
    req.cuisine && req.cuisine !== 'All' ? req.cuisine : detectCuisineFromQuery(req.query);
  const effectiveSlot =
    req.desiredTime && req.desiredTime !== 'Any' ? req.desiredTime : detectSlotFromQuery(req.query);

  const candidates: SmartMatchItem[] = [];
  const sourceLimitNote =
    ctx.catalogSource === 'demo_fallback'
      ? 'Demo catalogue — fictional restaurants, not live Swiggy data.'
      : 'Live Swiggy MCP catalogue — shared carts remain local.';

  // Score eligible joinable pods
  for (const pod of ctx.eligiblePods) {
    const rest = ctx.eligibleRestaurantsById.get(pod.restaurantId);
    if (!rest) continue;

    let score = 45;
    const reasons: string[] = [];
    const limitations: string[] = [sourceLimitNote];
    const spotsLeft = pod.maxMembers - pod.members.length;

    if (effectiveCuisine) {
      if (pod.cuisine === effectiveCuisine) {
        score += 24;
        reasons.push(`matches ${effectiveCuisine}`);
      } else {
        score -= 10;
      }
    }

    if (effectiveBudget !== undefined) {
      if (pod.budgetPerPerson <= effectiveBudget) {
        score += 18;
        reasons.push(`within ₹${effectiveBudget}/person target`);
      } else if (pod.budgetPerPerson <= effectiveBudget + 30) {
        score += 4;
        limitations.push(`Pod target budget (₹${pod.budgetPerPerson}) is slightly above ₹${effectiveBudget}.`);
      } else {
        score -= 22;
      }
    }

    if (effectiveSlot) {
      if (pod.orderingSlot === effectiveSlot) {
        score += 12;
        reasons.push(`${pod.orderingSlot} cutoff (${pod.cutoffTime})`);
      } else {
        score -= 5;
      }
    }

    if (req.pickupLocation && pod.pickupLocation.toLowerCase().includes(req.pickupLocation.toLowerCase())) {
      score += 14;
      reasons.push(`pickup at ${pod.pickupLocation}`);
    }

    const hay = `${pod.title} ${pod.cuisine} ${pod.pickupLocation} ${pod.note} ${rest.name} ${rest.menu.map((m) => m.name).join(' ')}`.toLowerCase();
    const matchedTokens = ctx.queryTokens.filter((tok) => hay.includes(tok));
    if (matchedTokens.length > 0) {
      score += Math.min(18, matchedTokens.length * 6);
      reasons.push(`matches "${matchedTokens.slice(0, 2).join(', ')}"`);
    }

    const vegDishes = rest.menu.filter(
      (m) => m.inStock !== false && (!ctx.vegPreference || m.isVeg) && (effectiveBudget === undefined || m.price <= effectiveBudget)
    );
    if (ctx.vegPreference && vegDishes.length === 0) {
      score -= 25;
      limitations.push('No verified vegetarian items within budget.');
    }

    // Strict budget gate for empty-result honesty
    if (effectiveBudget !== undefined && vegDishes.length === 0 && pod.budgetPerPerson > effectiveBudget) {
      continue;
    }

    const relevant = resolveVerifiedDishes(
      rest,
      vegDishes.slice(0, 2).map((d) => d.id),
      ctx,
      effectiveBudget
    );

    const estCost =
      relevant.rawItems.length > 0
        ? computeVerifiedCostEstimate(rest, relevant.rawItems, Math.max(pod.members.length + req.groupSize, 1))
        : null;

    if (estCost === null) {
      limitations.push('Estimated per-person cost unavailable from current menu data.');
    }
    if (ctx.futureTimeRequested) {
      limitations.push('Future availability is not verified by the source catalogue.');
    }
    if (req.groupSize > 1) {
      reasons.push(`${spotsLeft} spots open for your group of ${req.groupSize}`);
    }

    const clamped = Math.min(98, Math.max(0, Math.round(score)));
    if (clamped < 45) continue;

    candidates.push({
      type: 'pod',
      id: pod.id,
      title: pod.title,
      subtitle: `${rest.name} · ${pod.cuisine} · ${pod.orderingSlot}`,
      score: clamped,
      explanation:
        reasons.length > 0
          ? `Joinable pod: ${reasons.join(', ')}.`
          : `Open pod with ${spotsLeft} spots left at ${pod.pickupLocation}.`,
      relevantMenuItemIds: relevant.verifiedIds,
      relevantDishes: relevant.verifiedDishes,
      estimatedCostPerPerson: estCost,
      limitations,
      restaurantId: rest.id,
      catalogSource: ctx.catalogSource,
      availableSpots: spotsLeft,
      cutoffTime: pod.cutoffTime,
      pickupLocation: pod.pickupLocation,
    });
  }

  // Score eligible OPEN restaurants
  for (const rest of ctx.eligibleRestaurants) {
    let score = 42;
    const reasons: string[] = [];
    const limitations: string[] = [sourceLimitNote];

    if (effectiveCuisine) {
      if (rest.cuisine === effectiveCuisine) {
        score += 24;
        reasons.push(`${rest.cuisine} kitchen`);
      } else {
        score -= 10;
      }
    }

    const matchingDishes = rest.menu.filter((item) => {
      if (item.inStock === false) return false;
      if (ctx.vegPreference && !item.isVeg) return false;
      if (effectiveBudget !== undefined && item.priceKnown !== false && item.price > effectiveBudget) {
        return false;
      }
      return true;
    });

    if (effectiveBudget !== undefined) {
      if (rest.menu.length > 0 && matchingDishes.length === 0) {
        // Skip restaurants where zero in-stock dishes fit a strict budget
        continue;
      }
      if (matchingDishes.length > 0) {
        score += 18;
        reasons.push(`${matchingDishes.length} dish${matchingDishes.length === 1 ? '' : 'es'} under ₹${effectiveBudget}`);
      }
    }

    if (ctx.vegPreference) {
      if (rest.isPureVeg) {
        score += 16;
        reasons.push('pure veg kitchen');
      } else if (matchingDishes.length > 0) {
        score += 6;
        reasons.push('veg options available');
      } else {
        continue;
      }
    }

    const hay = `${rest.name} ${rest.cuisine} ${rest.tagline} ${rest.areaLabel} ${rest.menu.map((m) => m.name).join(' ')}`.toLowerCase();
    const matchedTokens = ctx.queryTokens.filter((tok) => hay.includes(tok));
    if (matchedTokens.length > 0) {
      score += Math.min(20, matchedTokens.length * 7);
      reasons.push(`matches "${matchedTokens.slice(0, 2).join(', ')}"`);
    }

    // Prioritize dishes matching query tokens
    const prioritizedDishes = [...matchingDishes].sort((a, b) => {
      const aHit = ctx.queryTokens.some((t) => `${a.name} ${a.description}`.toLowerCase().includes(t)) ? 1 : 0;
      const bHit = ctx.queryTokens.some((t) => `${b.name} ${b.description}`.toLowerCase().includes(t)) ? 1 : 0;
      if (bHit !== aHit) return bHit - aHit;
      return a.price - b.price;
    });

    const relevant = resolveVerifiedDishes(
      rest,
      prioritizedDishes.slice(0, 3).map((d) => d.id),
      ctx,
      effectiveBudget
    );
    const estCost = computeVerifiedCostEstimate(rest, relevant.rawItems, req.groupSize);

    if (estCost === null) {
      limitations.push('Cost per person cannot be calculated without verified menu prices.');
    }
    if (rest.deliveryFeeKnown === false) {
      limitations.push('Delivery fee not returned by live catalogue.');
    }
    if (ctx.futureTimeRequested) {
      limitations.push('Future availability is not verified by the source catalogue.');
    }

    const clamped = Math.min(96, Math.max(0, Math.round(score)));
    if (clamped < 45) continue;

    candidates.push({
      type: 'restaurant',
      id: rest.id,
      title: rest.name,
      subtitle: `${rest.cuisine} · ${rest.areaLabel}`,
      score: clamped,
      explanation:
        reasons.length > 0
          ? `Open restaurant: ${reasons.join(', ')}. Start a pod to share delivery.`
          : `Open ${rest.cuisine} option with menu items matching your request.`,
      relevantMenuItemIds: relevant.verifiedIds,
      relevantDishes: relevant.verifiedDishes,
      estimatedCostPerPerson: estCost,
      limitations,
      restaurantId: rest.id,
      catalogSource: ctx.catalogSource,
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const top = candidates.slice(0, 5);

  return {
    success: true,
    engine: 'rule_based_fallback',
    catalogSource: ctx.catalogSource,
    summary:
      top.length > 0
        ? `Rule-based matcher found ${top.length} grounded option${top.length === 1 ? '' : 's'} using ${ctx.catalogSource === 'mcp' ? 'live Swiggy MCP' : 'demo catalogue'} data.`
        : 'No open restaurants or joinable pods matched all constraints.',
    matches: top,
    notice,
    meta: {
      eligiblePods: ctx.eligiblePods.length,
      eligibleRestaurants: ctx.eligibleRestaurants.length,
      excludedPodsCount: ctx.excludedPodsCount,
      excludedRestaurantsCount: ctx.excludedRestaurantsCount,
      rejectedHallucinations: 0,
    },
  };
}

export const GEMINI_MATCH_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    matches: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: ['pod', 'restaurant'] },
          id: { type: 'string' },
          score: { type: 'integer' },
          explanation: { type: 'string' },
          relevantMenuItemIds: {
            type: 'array',
            items: { type: 'string' },
          },
          limitations: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['type', 'id', 'score', 'explanation', 'relevantMenuItemIds', 'limitations'],
      },
    },
  },
  required: ['summary', 'matches'],
} as const;

interface RawGeminiMatch {
  type?: unknown;
  id?: unknown;
  score?: unknown;
  explanation?: unknown;
  relevantMenuItemIds?: unknown;
  limitations?: unknown;
}

/**
 * Strictly validates Gemini's structured JSON against actual eligible pods, open restaurants,
 * and in-stock menu item IDs. Strips any hallucinated candidates or IDs and recomputes costs server-side.
 */
export function validateAndGroundGeminiOutput(
  rawJsonText: string,
  req: SanitizedMatchRequest,
  ctx: CandidateContext
): {
  ok: true;
  summary: string;
  matches: SmartMatchItem[];
  rejectedHallucinations: number;
  rawCount: number;
} | {
  ok: false;
  error: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJsonText);
  } catch {
    return { ok: false, error: 'Gemini returned invalid JSON.' };
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.matches)) {
    return { ok: false, error: 'Gemini response did not match required matches schema.' };
  }

  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim().slice(0, 260)
      : 'Matched options grounded in current catalogue data.';

  const effectiveBudget = req.budgetPerPerson ?? detectBudgetFromQuery(req.query);
  const sourceLimitNote =
    ctx.catalogSource === 'demo_fallback'
      ? 'Demo catalogue — fictional restaurants, not live Swiggy data.'
      : 'Live Swiggy MCP catalogue — shared carts remain local.';

  let rejectedHallucinations = 0;
  const seenKeys = new Set<string>();
  const grounded: SmartMatchItem[] = [];

  for (const entry of parsed.matches as RawGeminiMatch[]) {
    if (!isRecord(entry)) {
      rejectedHallucinations += 1;
      continue;
    }

    const type = entry.type === 'pod' ? 'pod' : entry.type === 'restaurant' ? 'restaurant' : null;
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!type || !id) {
      rejectedHallucinations += 1;
      continue;
    }

    const dedupKey = `${type}:${id}`;
    if (seenKeys.has(dedupKey)) continue;

    const rawMenuIds = Array.isArray(entry.relevantMenuItemIds)
      ? entry.relevantMenuItemIds.filter((x): x is string => typeof x === 'string')
      : [];
    const modelLimitations = Array.isArray(entry.limitations)
      ? entry.limitations.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim().slice(0, 180))
      : [];
    const explanation =
      typeof entry.explanation === 'string' && entry.explanation.trim()
        ? entry.explanation.trim().slice(0, 260)
        : 'Matched your stated preferences.';
    const score = clampInt(entry.score, 60, 0, 100);

    if (type === 'pod') {
      const pod = ctx.eligiblePodsById.get(id);
      if (!pod) {
        rejectedHallucinations += 1;
        continue;
      }
      const rest = ctx.eligibleRestaurantsById.get(pod.restaurantId);
      if (!rest) {
        rejectedHallucinations += 1;
        continue;
      }

      const relevant = resolveVerifiedDishes(rest, rawMenuIds, ctx, effectiveBudget);
      const estCost = computeVerifiedCostEstimate(
        rest,
        relevant.rawItems,
        Math.max(pod.members.length + req.groupSize, 1)
      );

      const limitations = Array.from(
        new Set([
          ...modelLimitations,
          sourceLimitNote,
          ...(estCost === null ? ['Estimated per-person cost unavailable from current menu data.'] : []),
          ...(ctx.futureTimeRequested ? ['Future availability is not verified by the source catalogue.'] : []),
        ])
      );

      seenKeys.add(dedupKey);
      grounded.push({
        type: 'pod',
        id: pod.id,
        title: pod.title,
        subtitle: `${rest.name} · ${pod.cuisine} · ${pod.orderingSlot}`,
        score,
        explanation,
        relevantMenuItemIds: relevant.verifiedIds,
        relevantDishes: relevant.verifiedDishes,
        estimatedCostPerPerson: estCost,
        limitations,
        restaurantId: rest.id,
        catalogSource: ctx.catalogSource,
        availableSpots: pod.maxMembers - pod.members.length,
        cutoffTime: pod.cutoffTime,
        pickupLocation: pod.pickupLocation,
      });
    } else {
      const rest = ctx.eligibleRestaurantsById.get(id);
      if (!rest) {
        rejectedHallucinations += 1;
        continue;
      }

      const relevant = resolveVerifiedDishes(rest, rawMenuIds, ctx, effectiveBudget);
      const estCost = computeVerifiedCostEstimate(rest, relevant.rawItems, req.groupSize);

      const limitations = Array.from(
        new Set([
          ...modelLimitations,
          sourceLimitNote,
          ...(estCost === null ? ['Cost per person cannot be calculated without verified menu prices.'] : []),
          ...(rest.deliveryFeeKnown === false ? ['Delivery fee not returned by live catalogue.'] : []),
          ...(ctx.futureTimeRequested ? ['Future availability is not verified by the source catalogue.'] : []),
        ])
      );

      seenKeys.add(dedupKey);
      grounded.push({
        type: 'restaurant',
        id: rest.id,
        title: rest.name,
        subtitle: `${rest.cuisine} · ${rest.areaLabel}`,
        score,
        explanation,
        relevantMenuItemIds: relevant.verifiedIds,
        relevantDishes: relevant.verifiedDishes,
        estimatedCostPerPerson: estCost,
        limitations,
        restaurantId: rest.id,
        catalogSource: ctx.catalogSource,
      });
    }
  }

  grounded.sort((a, b) => b.score - a.score);
  return {
    ok: true,
    summary,
    matches: grounded.slice(0, 5),
    rejectedHallucinations,
    rawCount: parsed.matches.length,
  };
}
