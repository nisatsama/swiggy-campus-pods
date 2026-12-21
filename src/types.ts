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

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: number;
  description: string;
  isVeg: boolean;
  isBestseller?: boolean;
  serves?: string;
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: CuisineType;
  tagline: string;
  rating: number;
  reviewCount: number;
  etaMinutes: string;
  distanceKm: number;
  minOrder: number;
  deliveryFee: number;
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
}
