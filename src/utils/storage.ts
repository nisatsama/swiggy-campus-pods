import {
  CartItem,
  CuisineType,
  DemoState,
  OrderingSlot,
  Pod,
  PodMember,
  PodStatus,
  SplitMode,
  StudentProfile,
} from '../types';
import {
  CUISINES,
  INITIAL_DEMO_STATE,
  ORDERING_SLOTS,
  PICKUP_LOCATIONS,
  SEED_PROFILES,
  SEED_RESTAURANTS,
} from '../data/seedData';
import { getInitials } from './calculations';

export const STORAGE_KEY = 'swiggy_campus_pods_demo_v1';
export const STORAGE_SCHEMA_VERSION = 2;

const VALID_CUISINES = new Set<string>(CUISINES);
const VALID_SLOTS = new Set<string>(ORDERING_SLOTS);
const VALID_RESTAURANT_IDS = new Set<string>(SEED_RESTAURANTS.map((r) => r.id));

export interface LoadStateResult {
  state: DemoState;
  recovered: boolean;
  migrated: boolean;
  notice?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeString(value: unknown, fallback: string, maxLen = 200): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

function safeOptionalString(value: unknown, maxLen = 400): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function safeInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizeProfile(raw: unknown, idx: number): StudentProfile | null {
  if (!isPlainObject(raw)) return null;
  const id = safeString(raw.id, '', 80);
  const name = safeString(raw.name, '', 80);
  if (!id || !name) return null;

  const fallback = SEED_PROFILES[idx % SEED_PROFILES.length] ?? SEED_PROFILES[0];
  return {
    id,
    name,
    department: safeString(raw.department, fallback.department, 80),
    year: safeString(raw.year, fallback.year, 40),
    initials: getInitials(name),
    hostelOrBlock: safeString(raw.hostelOrBlock, fallback.hostelOrBlock || PICKUP_LOCATIONS[0], 100),
  };
}

function sanitizeMember(raw: unknown): PodMember | null {
  if (!isPlainObject(raw)) return null;
  const id = safeString(raw.id, '', 80);
  const name = safeString(raw.name, '', 80);
  if (!id || !name) return null;

  const role: 'host' | 'member' = raw.role === 'host' ? 'host' : 'member';
  return {
    id,
    name,
    department: safeString(raw.department, 'Student', 80),
    year: safeString(raw.year, '1st Yr', 40),
    initials: getInitials(name),
    role,
    joinedAt: safeString(raw.joinedAt, 'Earlier', 40),
  };
}

function sanitizeCartItem(raw: unknown, validMemberIds: Set<string>): CartItem | null {
  if (!isPlainObject(raw)) return null;
  const id = safeString(raw.id, '', 100);
  const menuItemId = safeString(raw.menuItemId, '', 80);
  const memberId = safeString(raw.memberId, '', 80);
  const name = safeString(raw.name, '', 120);
  if (!id || !menuItemId || !memberId || !name) return null;
  if (!validMemberIds.has(memberId)) return null;

  const priceNum = typeof raw.price === 'number' ? raw.price : Number(raw.price);
  if (!Number.isFinite(priceNum) || priceNum < 0 || priceNum > 10000) return null;

  const quantity = safeInt(raw.quantity, 0, 0, 99);
  if (quantity <= 0) return null;

  return {
    id,
    menuItemId,
    memberId,
    name,
    price: Math.round(priceNum),
    isVeg: Boolean(raw.isVeg),
    quantity,
  };
}

function sanitizePod(raw: unknown): Pod | null {
  if (!isPlainObject(raw)) return null;
  const id = safeString(raw.id, '', 100);
  const title = safeString(raw.title, '', 120);
  const restaurantId = safeString(raw.restaurantId, '', 80);
  if (!id || !title || !restaurantId) return null;

  // Keep references compatible with existing seeded restaurant catalogue
  if (!VALID_RESTAURANT_IDS.has(restaurantId)) return null;

  const restaurant = SEED_RESTAURANTS.find((r) => r.id === restaurantId)!;
  const rawMembers = Array.isArray(raw.members) ? raw.members : [];
  const seenMemberIds = new Set<string>();
  const members: PodMember[] = [];
  for (const m of rawMembers) {
    const clean = sanitizeMember(m);
    if (!clean || seenMemberIds.has(clean.id)) continue;
    seenMemberIds.add(clean.id);
    members.push(clean);
  }
  if (members.length === 0) return null;

  const maxMembers = safeInt(raw.maxMembers, Math.max(2, members.length), 2, 10);
  // Ensure capacity is never lower than already-deduplicated members
  const boundedMembers = members.slice(0, maxMembers);
  const memberIds = new Set(boundedMembers.map((m) => m.id));

  let hostId = safeString(raw.hostId, '', 80);
  if (!memberIds.has(hostId)) {
    const existingHost = boundedMembers.find((m) => m.role === 'host');
    hostId = existingHost ? existingHost.id : boundedMembers[0].id;
  }

  // Normalize host/member role flags consistently
  const normalizedMembers = boundedMembers.map((m) => ({
    ...m,
    role: m.id === hostId ? ('host' as const) : ('member' as const),
  }));

  const rawCart = Array.isArray(raw.cart) ? raw.cart : [];
  const cart: CartItem[] = [];
  const seenCartIds = new Set<string>();
  for (const item of rawCart) {
    const clean = sanitizeCartItem(item, memberIds);
    if (!clean || seenCartIds.has(clean.id)) continue;
    seenCartIds.add(clean.id);
    cart.push(clean);
  }

  const cuisineRaw = safeString(raw.cuisine, restaurant.cuisine, 40);
  const cuisine: CuisineType = VALID_CUISINES.has(cuisineRaw)
    ? (cuisineRaw as CuisineType)
    : restaurant.cuisine;

  const slotRaw = safeString(raw.orderingSlot, 'Dinner', 40);
  const orderingSlot: OrderingSlot = VALID_SLOTS.has(slotRaw)
    ? (slotRaw as OrderingSlot)
    : 'Dinner';

  const status: PodStatus = raw.status === 'closed' ? 'closed' : 'open';
  const splitMode: SplitMode = raw.splitMode === 'proportional' ? 'proportional' : 'equal';
  const demoOrderSimulatedAt = safeOptionalString(raw.demoOrderSimulatedAt, 80);

  // Backward-compatible migration: pods with a simulated order timestamp from v1 are treated as locked
  const isLocked =
    typeof raw.isLocked === 'boolean' ? raw.isLocked : Boolean(demoOrderSimulatedAt);
  const lockedByIdRaw = safeOptionalString(raw.lockedById, 80);
  const lockedById = lockedByIdRaw && memberIds.has(lockedByIdRaw) ? lockedByIdRaw : undefined;

  return {
    id,
    title,
    restaurantId,
    cuisine,
    budgetPerPerson: safeInt(raw.budgetPerPerson, 180, 50, 5000),
    orderingSlot,
    cutoffTime: safeString(raw.cutoffTime, '8:30 PM', 60),
    maxMembers,
    pickupLocation: safeString(raw.pickupLocation, PICKUP_LOCATIONS[0], 120),
    note: typeof raw.note === 'string' ? raw.note.trim().slice(0, 500) : '',
    status,
    createdAt: safeString(raw.createdAt, new Date().toISOString(), 60),
    hostId,
    splitMode,
    members: normalizedMembers,
    cart,
    ...(demoOrderSimulatedAt ? { demoOrderSimulatedAt } : {}),
    isLocked,
    ...(lockedById ? { lockedById } : {}),
  };
}

export function createInitialDemoState(): DemoState {
  return {
    schemaVersion: STORAGE_SCHEMA_VERSION,
    activeUserId: INITIAL_DEMO_STATE.activeUserId,
    profiles: INITIAL_DEMO_STATE.profiles.map((p) => ({ ...p })),
    pods: INITIAL_DEMO_STATE.pods.map((pod) => ({
      ...pod,
      isLocked: Boolean(pod.demoOrderSimulatedAt),
      members: pod.members.map((m) => ({ ...m })),
      cart: pod.cart.map((c) => ({ ...c })),
    })),
  };
}

/**
 * Parses, validates, sanitizes, and migrates a raw JSON string from localStorage.
 * Guarantees a safe DemoState with valid restaurantId references, deduplicated members,
 * and accurate lock flags.
 */
export function parseAndValidateDemoState(rawJson: string | null): LoadStateResult {
  if (!rawJson) {
    return { state: createInitialDemoState(), recovered: false, migrated: false };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      state: createInitialDemoState(),
      recovered: true,
      migrated: false,
      notice: 'Saved demo data was unreadable and has been safely restored.',
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      state: createInitialDemoState(),
      recovered: true,
      migrated: false,
      notice: 'Saved demo data format was invalid and has been safely restored.',
    };
  }

  const rawVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;
  const migrated = rawVersion < STORAGE_SCHEMA_VERSION;

  const rawProfiles = Array.isArray(parsed.profiles) ? parsed.profiles : [];
  const seenProfileIds = new Set<string>();
  const profiles: StudentProfile[] = [];
  rawProfiles.forEach((p, idx) => {
    const clean = sanitizeProfile(p, idx);
    if (!clean || seenProfileIds.has(clean.id)) return;
    seenProfileIds.add(clean.id);
    profiles.push(clean);
  });

  const safeProfiles = profiles.length > 0 ? profiles : createInitialDemoState().profiles;
  const activeUserRaw = safeString(parsed.activeUserId, '', 80);
  const activeUserId = safeProfiles.some((p) => p.id === activeUserRaw)
    ? activeUserRaw
    : safeProfiles[0].id;

  const rawPods = Array.isArray(parsed.pods) ? parsed.pods : [];
  const seenPodIds = new Set<string>();
  const pods: Pod[] = [];
  let droppedInvalidCount = 0;

  for (const p of rawPods) {
    const clean = sanitizePod(p);
    if (!clean || seenPodIds.has(clean.id)) {
      droppedInvalidCount += 1;
      continue;
    }
    seenPodIds.add(clean.id);
    pods.push(clean);
  }

  if (rawPods.length === 0 && !Array.isArray(parsed.pods)) {
    return {
      state: {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        profiles: safeProfiles,
        activeUserId,
        pods: createInitialDemoState().pods,
      },
      recovered: true,
      migrated: true,
      notice: 'Restored default sample pods because saved pod list was missing.',
    };
  }

  // If all stored pods were corrupted/incompatible, fall back cleanly
  if (rawPods.length > 0 && pods.length === 0) {
    return {
      state: {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        profiles: safeProfiles,
        activeUserId,
        pods: createInitialDemoState().pods,
      },
      recovered: true,
      migrated,
      notice: 'Saved pods were incompatible and have been restored to sample data.',
    };
  }

  return {
    state: {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      profiles: safeProfiles,
      activeUserId,
      pods,
    },
    recovered: droppedInvalidCount > 0,
    migrated,
    ...(droppedInvalidCount > 0
      ? { notice: `Skipped ${droppedInvalidCount} invalid saved pod record${droppedInvalidCount === 1 ? '' : 's'}.` }
      : {}),
  };
}

export function loadDemoStateFromStorage(): LoadStateResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return parseAndValidateDemoState(raw);
  } catch {
    return {
      state: createInitialDemoState(),
      recovered: true,
      migrated: false,
      notice: 'Browser storage is unavailable; running with temporary session data.',
    };
  }
}

export function saveDemoStateToStorage(state: DemoState): void {
  try {
    const payload: DemoState = {
      ...state,
      schemaVersion: STORAGE_SCHEMA_VERSION,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function clearDemoStateStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
