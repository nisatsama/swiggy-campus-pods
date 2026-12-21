export type CuisineType =
  | 'Biryani'
  | 'Momos'
  | 'South Indian'
  | 'Rolls'
  | 'Cafe & Chai'
  | 'Bengali Bowls';

export type OrderingSlot = 'Lunch' | 'Evening' | 'Dinner' | 'Late Night';

export type PodStatus = 'open' | 'closed';

export type SplitMode = 'equal' | 'proportional';

export type AppView =
  | 'discover'
  | 'create'
  | 'pod-detail'
  | 'restaurants'
  | 'menu'
  | 'split'
  | 'my-pods'
  | 'insights';

export interface StudentProfile {
  id: string;
  name: string;
  department: string;
  year: string;
  initials: string;
  hostelOrBlock: string;
}

export interface PodMember {
  id: string;
  name: string;
  department: string;
  year: string;
  initials: string;
  role: 'host' | 'member';
  joinedAt: string;
}

export type CatalogSource = 'mcp' | 'demo_fallback';

export interface CatalogPagination {
  page?: number;
  hasMore?: boolean;
  nextOffset?: string;
  total?: number;
  filteredClosedCount?: number;
}

export interface CatalogStatusInfo {
  source: CatalogSource;
  providerName: string;
  configured: boolean;
  connected: boolean;
  endpoint: string;
  transport: 'streamable-http-jsonrpc';
  authMethod: 'oauth2.1-pkce-bearer';
  locationConfigured: boolean;
  allowedTools: readonly ['search_restaurants', 'get_restaurant_menu', 'search_menu'];
  message: string;
  lastCheckedAt: string;
}

export interface CatalogResponse<T> {
  success: boolean;
  source: CatalogSource;
  data: T;
  error?: string;
  meta?: CatalogPagination;
}

export interface MenuItem {
  id: string;
  externalId?: string;
  name: string;
  category: string;
  price: number;
  priceKnown?: boolean;
  description: string;
  isVeg: boolean;
  vegKnown?: boolean;
  isBestseller?: boolean;
  serves?: string;
  inStock?: boolean;
  hasAddons?: boolean;
  hasVariants?: boolean;
}

export interface Restaurant {
  id: string;
  externalId?: string;
  source?: CatalogSource;
  availabilityStatus?: 'OPEN' | 'CLOSED' | 'UNKNOWN';
  name: string;
  cuisine: CuisineType;
  tagline: string;
  rating: number;
  ratingKnown?: boolean;
  reviewCount: number;
  etaMinutes: string;
  distanceKm: number;
  minOrder: number;
  deliveryFee: number;
  deliveryFeeKnown?: boolean;
  freeDeliveryThreshold: number;
  discountThreshold: number;
  discountAmount: number;
  packagingPerMember: number;
  image?: string;
  accentTone?: string;
  isPureVeg: boolean;
  areaLabel: string;
  menu: MenuItem[];
}

export interface CartItem {
  id: string;
  menuItemId: string;
  memberId: string;
  name: string;
  price: number;
  isVeg: boolean;
  quantity: number;
}

export interface Pod {
  id: string;
  title: string;
  restaurantId: string;
  cuisine: CuisineType;
  budgetPerPerson: number;
  orderingSlot: OrderingSlot;
  cutoffTime: string;
  maxMembers: number;
  pickupLocation: string;
  note: string;
  status: PodStatus;
  createdAt: string;
  hostId: string;
  members: PodMember[];
  cart: CartItem[];
  splitMode: SplitMode;
  demoOrderSimulatedAt?: string;
  isLocked?: boolean;
  lockedById?: string;
  latestReceiptId?: string;
}

export type SimulatedOrderStage = 'confirmed' | 'preparing' | 'ready' | 'completed';

export interface SimulatedOrderParticipant {
  memberId: string;
  name: string;
  role: 'host' | 'member';
  itemCount: number;
  itemSubtotal: number;
  deliveryShare: number;
  packagingShare: number;
  discountShare: number;
  gstShare: number;
  roundingAdjustment: number;
  totalPayable: number;
  savingsVsSolo: number;
}

export interface SimulatedOrderTotals {
  groupSubtotal: number;
  totalItems: number;
  deliveryFee: number;
  packagingFee: number;
  discountApplied: number;
  gstAmount: number;
  grandTotal: number;
  soloTotalIfIndividual: number;
  totalGroupSavings: number;
}

export interface SimulatedOrderReceipt {
  referenceId: string;
  podId: string;
  podTitle: string;
  confirmedAtIso: string;
  confirmedAtLabel: string;
  confirmedByMemberId: string;
  confirmedByName: string;
  restaurantId: string;
  restaurantName: string;
  cuisine: CuisineType;
  pickupLocation: string;
  orderingSlot: OrderingSlot;
  cutoffTime: string;
  splitMode: SplitMode;
  cartSnapshot: CartItem[];
  participants: SimulatedOrderParticipant[];
  totals: SimulatedOrderTotals;
  stage: SimulatedOrderStage;
  stageUpdatedAt: string;
  isSimulated: true;
}

export interface MemberBreakdown {
  member: PodMember;
  items: CartItem[];
  itemCount: number;
  itemSubtotal: number;
  packagingShare: number;
  discountShare: number;
  deliveryShare: number;
  gstShare: number;
  roundingAdjustment: number;
  totalPayable: number;
  soloEquivalent: number;
  savingsVsSolo: number;
}

export interface PodBillBreakdown {
  groupSubtotal: number;
  totalItems: number;
  orderingMembersCount: number;
  packagingFee: number;
  discountApplied: number;
  discountUnlocked: boolean;
  amountToDiscount: number;
  deliveryFee: number;
  freeDeliveryUnlocked: boolean;
  amountToFreeDelivery: number;
  gstAmount: number;
  grandTotal: number;
  soloTotalIfIndividual: number;
  totalGroupSavings: number;
  deliveryPerPerson: number;
  members: MemberBreakdown[];
}

export interface DemoState {
  schemaVersion?: number;
  pods: Pod[];
  activeUserId: string;
  profiles: StudentProfile[];
  receipts?: SimulatedOrderReceipt[];
}

export type SmartMatchEngine = 'gemini' | 'rule_based_fallback';

export type SmartMatchType = 'pod' | 'restaurant';

export interface SmartMatchRequest {
  query: string;
  budgetPerPerson?: number;
  cuisine?: CuisineType | 'All';
  desiredTime?: OrderingSlot | 'Any';
  groupSize?: number;
  pickupLocation?: string;
  currentUserId?: string;
  pods?: Pod[];
}

export interface SmartMatchDishRef {
  id: string;
  name: string;
  price: number | null;
}

export interface SmartMatchItem {
  type: SmartMatchType;
  id: string;
  title: string;
  subtitle: string;
  score: number;
  explanation: string;
  relevantMenuItemIds: string[];
  relevantDishes: SmartMatchDishRef[];
  estimatedCostPerPerson: number | null;
  limitations: string[];
  restaurantId: string;
  catalogSource: CatalogSource;
  availableSpots?: number;
  cutoffTime?: string;
  pickupLocation?: string;
}

export interface SmartMatchResponse {
  success: boolean;
  engine: SmartMatchEngine;
  model?: string;
  catalogSource: CatalogSource;
  summary: string;
  matches: SmartMatchItem[];
  notice?: string;
  error?: string;
  meta: {
    eligiblePods: number;
    eligibleRestaurants: number;
    excludedPodsCount: number;
    excludedRestaurantsCount: number;
    rejectedHallucinations: number;
  };
}
