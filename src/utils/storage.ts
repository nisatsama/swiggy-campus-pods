import {
  CartItem,
  CuisineType,
  DemoState,
  OrderingSlot,
  Pod,
  PodMember,
  PodStatus,
  SimulatedOrderParticipant,
  SimulatedOrderReceipt,
  SimulatedOrderStage,
  SplitMode,
  StudentProfile,
} from '../types';
import {
  CUISINES,
  INITIAL_DEMO_STATE,
  ORDERING_SLOTS,
  PICKUP_LOCATIONS,
  SEED_PROFILES,
  SEED_RECEIPTS,
  SEED_RESTAURANTS,
} from '../data/seedData';
import { calculatePodBreakdown, getInitials } from './calculations';

export const STORAGE_KEY = 'swiggy_campus_pods_demo_v1';
export const STORAGE_SCHEMA_VERSION = 3;
const VALID_RECEIPT_STAGES = new Set<string>(['confirmed', 'preparing', 'ready', 'completed']);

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
  const latestReceiptId = safeOptionalString(raw.latestReceiptId, 80);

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
    ...(latestReceiptId ? { latestReceiptId } : {}),
  };
}

function safeMoney(value: unknown, fallback = 0): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(num);
}

function sanitizeReceipt(raw: unknown): SimulatedOrderReceipt | null {
  if (!isPlainObject(raw)) return null;
  const referenceId = safeString(raw.referenceId, '', 80);
  const podId = safeString(raw.podId, '', 100);
  const podTitle = safeString(raw.podTitle, '', 120);
  const restaurantId = safeString(raw.restaurantId, '', 80);
  const restaurantName = safeString(raw.restaurantName, '', 120);
  if (!referenceId || !podId || !podTitle || !restaurantId || !restaurantName) return null;

  const rawParticipants = Array.isArray(raw.participants) ? raw.participants : [];
  const participants: SimulatedOrderParticipant[] = rawParticipants
    .map((entry): SimulatedOrderParticipant | null => {
      if (!isPlainObject(entry)) return null;
      const memberId = safeString(entry.memberId, '', 80);
      const name = safeString(entry.name, '', 80);
      if (!memberId || !name) return null;
      return {
        memberId,
        name,
        role: entry.role === 'host' ? 'host' : 'member',
        itemCount: safeInt(entry.itemCount, 0, 0, 99),
        itemSubtotal: Math.max(0, safeMoney(entry.itemSubtotal)),
        deliveryShare: Math.max(0, safeMoney(entry.deliveryShare)),
        packagingShare: Math.max(0, safeMoney(entry.packagingShare)),
        discountShare: Math.max(0, safeMoney(entry.discountShare)),
        gstShare: Math.max(0, safeMoney(entry.gstShare)),
        roundingAdjustment: safeMoney(entry.roundingAdjustment),
        totalPayable: Math.max(0, safeMoney(entry.totalPayable)),
        savingsVsSolo: Math.max(0, safeMoney(entry.savingsVsSolo)),
      };
    })
    .filter((p): p is SimulatedOrderParticipant => p !== null);

  if (participants.length === 0) return null;

  const participantIds = new Set(participants.map((p) => p.memberId));
  const rawCart = Array.isArray(raw.cartSnapshot) ? raw.cartSnapshot : [];
  const cartSnapshot: CartItem[] = [];
  const seenCartIds = new Set<string>();
  for (const item of rawCart) {
    const clean = sanitizeCartItem(item, participantIds);
    if (!clean || seenCartIds.has(clean.id)) continue;
    seenCartIds.add(clean.id);
    cartSnapshot.push(clean);
  }

  const rawTotals = isPlainObject(raw.totals) ? raw.totals : {};
  const stageRaw = safeString(raw.stage, 'confirmed', 20);
  const stage: SimulatedOrderStage = VALID_RECEIPT_STAGES.has(stageRaw)
    ? (stageRaw as SimulatedOrderStage)
    : 'confirmed';
  const cuisineRaw = safeString(raw.cuisine, 'Biryani', 40);
  const slotRaw = safeString(raw.orderingSlot, 'Dinner', 40);

  return {
    referenceId,
    podId,
    podTitle,
    confirmedAtIso: safeString(raw.confirmedAtIso, new Date().toISOString(), 60),
    confirmedAtLabel: safeString(raw.confirmedAtLabel, 'Earlier', 60),
    confirmedByMemberId: safeString(raw.confirmedByMemberId, participants[0].memberId, 80),
    confirmedByName: safeString(raw.confirmedByName, participants[0].name, 80),
    restaurantId,
    restaurantName,
    cuisine: VALID_CUISINES.has(cuisineRaw) ? (cuisineRaw as CuisineType) : 'Biryani',
    pickupLocation: safeString(raw.pickupLocation, PICKUP_LOCATIONS[0], 120),
    orderingSlot: VALID_SLOTS.has(slotRaw) ? (slotRaw as OrderingSlot) : 'Dinner',
    cutoffTime: safeString(raw.cutoffTime, '8:30 PM', 60),
    splitMode: raw.splitMode === 'proportional' ? 'proportional' : 'equal',
    cartSnapshot,
    participants,
    totals: {
      groupSubtotal: Math.max(0, safeMoney(rawTotals.groupSubtotal)),
      totalItems: safeInt(rawTotals.totalItems, cartSnapshot.reduce((s, c) => s + c.quantity, 0), 0, 999),
      deliveryFee: Math.max(0, safeMoney(rawTotals.deliveryFee)),
      packagingFee: Math.max(0, safeMoney(rawTotals.packagingFee)),
      discountApplied: Math.max(0, safeMoney(rawTotals.discountApplied)),
      gstAmount: Math.max(0, safeMoney(rawTotals.gstAmount)),
      grandTotal: Math.max(0, safeMoney(rawTotals.grandTotal)),
      soloTotalIfIndividual: Math.max(0, safeMoney(rawTotals.soloTotalIfIndividual)),
      totalGroupSavings: Math.max(0, safeMoney(rawTotals.totalGroupSavings)),
    },
    stage,
    stageUpdatedAt: safeString(raw.stageUpdatedAt, safeString(raw.confirmedAtLabel, 'Earlier', 60), 60),
    isSimulated: true,
  };
}

function buildMigratedReceiptForPod(pod: Pod): SimulatedOrderReceipt | null {
  if (!pod.demoOrderSimulatedAt || pod.cart.length === 0) return null;
  const restaurant = SEED_RESTAURANTS.find((r) => r.id === pod.restaurantId);
  if (!restaurant) return null;

  const breakdown = calculatePodBreakdown(pod, restaurant);
  const orderingMembers = breakdown.members.filter((m) => m.itemSubtotal > 0);
  if (orderingMembers.length === 0) return null;

  const hostMember = pod.members.find((m) => m.id === pod.hostId) ?? pod.members[0];
  const refSuffix = pod.id.replace(/[^a-z0-9]/gi, '').slice(-6).toUpperCase() || 'LEGACY';

  return {
    referenceId: `DEMO-AU-MIG-${refSuffix}`,
    podId: pod.id,
    podTitle: pod.title,
    confirmedAtIso: pod.createdAt || new Date().toISOString(),
    confirmedAtLabel: pod.demoOrderSimulatedAt,
    confirmedByMemberId: hostMember.id,
    confirmedByName: hostMember.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    cuisine: pod.cuisine,
    pickupLocation: pod.pickupLocation,
    orderingSlot: pod.orderingSlot,
    cutoffTime: pod.cutoffTime,
    splitMode: pod.splitMode,
    cartSnapshot: pod.cart.map((c) => ({ ...c })),
    participants: orderingMembers.map((entry) => ({
      memberId: entry.member.id,
      name: entry.member.name,
      role: entry.member.role,
      itemCount: entry.itemCount,
      itemSubtotal: entry.itemSubtotal,
      deliveryShare: entry.deliveryShare,
      packagingShare: entry.packagingShare,
      discountShare: entry.discountShare,
      gstShare: entry.gstShare,
      roundingAdjustment: entry.roundingAdjustment,
      totalPayable: entry.totalPayable,
      savingsVsSolo: entry.savingsVsSolo,
    })),
    totals: {
      groupSubtotal: breakdown.groupSubtotal,
      totalItems: breakdown.totalItems,
      deliveryFee: breakdown.deliveryFee,
      packagingFee: breakdown.packagingFee,
      discountApplied: breakdown.discountApplied,
      gstAmount: breakdown.gstAmount,
      grandTotal: breakdown.grandTotal,
      soloTotalIfIndividual: breakdown.soloTotalIfIndividual,
      totalGroupSavings: breakdown.totalGroupSavings,
    },
    stage: pod.status === 'closed' ? 'completed' : 'confirmed',
    stageUpdatedAt: pod.demoOrderSimulatedAt,
    isSimulated: true,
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
    receipts: SEED_RECEIPTS.map((r) => ({
      ...r,
      cartSnapshot: r.cartSnapshot.map((c) => ({ ...c })),
      participants: r.participants.map((p) => ({ ...p })),
      totals: { ...r.totals },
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

  // Ensure upgraded v1/v2 states receive new default demo personas (at least 3)
  const safeProfiles = profiles.length > 0 ? profiles : createInitialDemoState().profiles;
  if (migrated) {
    for (const defaultProfile of SEED_PROFILES) {
      if (!seenProfileIds.has(defaultProfile.id)) {
        seenProfileIds.add(defaultProfile.id);
        safeProfiles.push({ ...defaultProfile });
      }
    }
  }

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

  const rawReceipts = Array.isArray(parsed.receipts) ? parsed.receipts : [];
  const seenReceiptIds = new Set<string>();
  const receipts: SimulatedOrderReceipt[] = [];
  for (const r of rawReceipts) {
    const clean = sanitizeReceipt(r);
    if (!clean || seenReceiptIds.has(clean.referenceId)) continue;
    seenReceiptIds.add(clean.referenceId);
    receipts.push(clean);
  }

  const finalPods =
    rawPods.length === 0 && !Array.isArray(parsed.pods)
      ? createInitialDemoState().pods
      : rawPods.length > 0 && pods.length === 0
      ? createInitialDemoState().pods
      : pods;

  // Backward-compatible receipt migration: create a frozen receipt snapshot for pre-locked pods lacking one
  const podIdsWithReceipts = new Set(receipts.map((r) => r.podId));
  const patchedPods = finalPods.map((pod) => {
    if (pod.latestReceiptId && seenReceiptIds.has(pod.latestReceiptId)) {
      return pod;
    }
    if (!pod.isLocked || !pod.demoOrderSimulatedAt) return pod;

    const existingForPod = receipts.find((r) => r.podId === pod.id);
    if (existingForPod) {
      return { ...pod, latestReceiptId: existingForPod.referenceId };
    }
    if (!podIdsWithReceipts.has(pod.id)) {
      const synthesized =
        pod.id === 'pod-bengali-closed'
          ? {
              ...SEED_RECEIPTS[0],
              cartSnapshot: SEED_RECEIPTS[0].cartSnapshot.map((c) => ({ ...c })),
              participants: SEED_RECEIPTS[0].participants.map((p) => ({ ...p })),
              totals: { ...SEED_RECEIPTS[0].totals },
            }
          : buildMigratedReceiptForPod(pod);
      if (synthesized && !seenReceiptIds.has(synthesized.referenceId)) {
        seenReceiptIds.add(synthesized.referenceId);
        podIdsWithReceipts.add(pod.id);
        receipts.push(synthesized);
        return { ...pod, latestReceiptId: synthesized.referenceId };
      }
    }
    return pod;
  });

  if (rawPods.length === 0 && !Array.isArray(parsed.pods)) {
    return {
      state: {
        schemaVersion: STORAGE_SCHEMA_VERSION,
        profiles: safeProfiles,
        activeUserId,
        pods: patchedPods,
        receipts: receipts.length > 0 ? receipts : createInitialDemoState().receipts,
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
        pods: patchedPods,
        receipts: receipts.length > 0 ? receipts : createInitialDemoState().receipts,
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
      pods: patchedPods,
      receipts,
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
