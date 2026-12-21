import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppView,
  CatalogPagination,
  CatalogResponse,
  CatalogSource,
  CatalogStatusInfo,
  CuisineType,
  DemoState,
  MenuItem,
  OrderingSlot,
  Pod,
  Restaurant,
  SimulatedOrderReceipt,
  SimulatedOrderStage,
  SplitMode,
  StudentProfile,
} from '../types';
import { SEED_RESTAURANTS } from '../data/seedData';
import { calculatePodBreakdown, formatINR, getInitials } from '../utils/calculations';
import {
  STORAGE_KEY,
  clearDemoStateStorage,
  createInitialDemoState,
  loadDemoStateFromStorage,
  parseAndValidateDemoState,
  saveDemoStateToStorage,
} from '../utils/storage';

interface ToastMessage {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface ActionResult {
  ok: boolean;
  reason?: string;
}

interface CreatePodInput {
  title: string;
  restaurantId: string;
  cuisine: CuisineType;
  budgetPerPerson: number;
  orderingSlot: OrderingSlot;
  cutoffTime: string;
  maxMembers: number;
  pickupLocation: string;
  note: string;
}

interface PodsContextValue {
  pods: Pod[];
  restaurants: Restaurant[];
  catalogRestaurants: Restaurant[];
  catalogSource: CatalogSource;
  catalogStatus: CatalogStatusInfo | null;
  catalogLoading: boolean;
  catalogError: string | null;
  catalogMeta: CatalogPagination | null;
  refreshCatalog: () => Promise<void>;
  loadRestaurantMenu: (
    restaurantId: string
  ) => Promise<CatalogResponse<{ restaurant: Restaurant; items: MenuItem[] }>>;
  profiles: StudentProfile[];
  activeUser: StudentProfile;
  view: AppView;
  selectedPodId: string | null;
  selectedRestaurantId: string;
  activeCartPodId: string | null;
  toasts: ToastMessage[];
  navigate: (view: AppView, opts?: { podId?: string; restaurantId?: string; cartPodId?: string }) => void;
  setActiveUser: (userId: string) => void;
  updateActiveProfile: (updates: Pick<StudentProfile, 'name' | 'department' | 'year' | 'hostelOrBlock'>) => void;
  createPod: (input: CreatePodInput) => Pod;
  joinPod: (podId: string) => ActionResult;
  leavePod: (podId: string) => ActionResult;
  togglePodStatus: (podId: string) => void;
  deletePod: (podId: string) => void;
  addToPodCart: (podId: string, item: MenuItem) => ActionResult;
  decrementPodCartItem: (podId: string, menuItemId: string) => ActionResult;
  removePodCartItem: (podId: string, cartItemId: string) => ActionResult;
  setPodSplitMode: (podId: string, mode: SplitMode) => void;
  simulateOrderLock: (podId: string) => ActionResult;
  confirmSimulatedOrder: (podId: string) => ActionResult & { receipt?: SimulatedOrderReceipt };
  unlockSimulatedOrder: (podId: string) => ActionResult;
  resetPodForFreshOrder: (podId: string) => ActionResult;
  advanceReceiptStage: (referenceId: string) => ActionResult;
  receipts: SimulatedOrderReceipt[];
  getReceiptsForPod: (podId: string) => SimulatedOrderReceipt[];
  setActiveCartPodId: (podId: string | null) => void;
  resetDemo: () => void;
  notify: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  dismissToast: (id: number) => void;
  getRestaurantById: (id: string) => Restaurant | undefined;
  getPodById: (id: string | null) => Pod | undefined;
}

const PodsContext = createContext<PodsContextValue | null>(null);

export function PodsProvider({ children }: { children: React.ReactNode }) {
  const initialLoadRef = useRef<ReturnType<typeof loadDemoStateFromStorage> | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadDemoStateFromStorage();
  }
  const initialState = initialLoadRef.current.state;

  const [state, setState] = useState<DemoState>(initialState);
  const [view, setView] = useState<AppView>('discover');
  const [selectedPodId, setSelectedPodId] = useState<string | null>(initialState.pods[0]?.id ?? null);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(SEED_RESTAURANTS[0].id);
  const [activeCartPodId, setActiveCartPodId] = useState<string | null>(initialState.pods[0]?.id ?? null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Catalog provider state — always initialized with local seed data so existing pods never break
  const [catalogRestaurants, setCatalogRestaurants] = useState<Restaurant[]>(SEED_RESTAURANTS);
  const [catalogSource, setCatalogSource] = useState<CatalogSource>('demo_fallback');
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatusInfo | null>(null);
  const [catalogLoading, setCatalogLoading] = useState<boolean>(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogMeta, setCatalogMeta] = useState<CatalogPagination | null>(null);

  // Prevents redundant write-back when state updates originate from another browser tab
  const skipNextPersistRef = useRef(false);
  const recoveryNoticeShownRef = useRef(false);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'warning' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [statusRes, listRes] = await Promise.all([
        fetch('/api/catalog/status'),
        fetch('/api/catalog/restaurants'),
      ]);

      if (!listRes.ok) {
        throw new Error(`Catalog request failed (HTTP ${listRes.status}).`);
      }

      const listJson = (await listRes.json()) as CatalogResponse<Restaurant[]>;
      if (!listJson.success || !Array.isArray(listJson.data)) {
        throw new Error(listJson.error || 'Invalid catalog response received.');
      }

      setCatalogRestaurants(listJson.data);
      setCatalogSource(listJson.source);
      setCatalogMeta(listJson.meta ?? null);
      if (listJson.error) {
        setCatalogError(listJson.error);
      }

      if (statusRes.ok) {
        const statusJson = (await statusRes.json()) as CatalogResponse<CatalogStatusInfo>;
        if (statusJson.success && statusJson.data) {
          setCatalogStatus(statusJson.data);
        }
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach catalog service.';
      setCatalogError(`${message} Showing local demo catalogue.`);
      setCatalogSource('demo_fallback');
      setCatalogRestaurants((prev) => (prev.length > 0 ? prev : SEED_RESTAURANTS));
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const loadRestaurantMenu = useCallback(
    async (
      restaurantId: string
    ): Promise<CatalogResponse<{ restaurant: Restaurant; items: MenuItem[] }>> => {
      const res = await fetch(`/api/catalog/restaurants/${encodeURIComponent(restaurantId)}/menu`);
      const json = (await res.json()) as CatalogResponse<{ restaurant: Restaurant; items: MenuItem[] }>;
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.error || `Unable to load menu (HTTP ${res.status}).`);
      }
      return json;
    },
    []
  );

  // Initial read-only catalog sync on mount
  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Surface any storage recovery notice once on boot
  useEffect(() => {
    if (!recoveryNoticeShownRef.current && initialLoadRef.current?.notice) {
      recoveryNoticeShownRef.current = true;
      notify(initialLoadRef.current.notice, 'warning');
    }
  }, [notify]);

  // Persist changes to localStorage with schema version stamp
  useEffect(() => {
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    saveDemoStateToStorage(state);
  }, [state]);

  // Cross-tab localStorage synchronization
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY && event.key !== null) return;

      const next =
        event.key === null || event.newValue === null
          ? { state: createInitialDemoState(), recovered: false, migrated: false }
          : parseAndValidateDemoState(event.newValue);

      skipNextPersistRef.current = true;
      setState(next.state);

      setSelectedPodId((prevId) =>
        prevId && next.state.pods.some((p) => p.id === prevId)
          ? prevId
          : next.state.pods[0]?.id ?? null
      );
      setActiveCartPodId((prevId) =>
        prevId && next.state.pods.some((p) => p.id === prevId)
          ? prevId
          : next.state.pods[0]?.id ?? null
      );

      notify(
        next.notice ?? 'Synced updates from another browser tab.',
        next.recovered ? 'warning' : 'info'
      );
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [notify]);

  const activeUser = useMemo(() => {
    return state.profiles.find((p) => p.id === state.activeUserId) ?? state.profiles[0];
  }, [state.profiles, state.activeUserId]);

  // Preserve seeded restaurants for pod references while allowing live MCP restaurant lookups
  const combinedRestaurants = useMemo(() => {
    const byId = new Map<string, Restaurant>();
    for (const r of SEED_RESTAURANTS) byId.set(r.id, r);
    for (const r of catalogRestaurants) {
      if (!byId.has(r.id)) {
        byId.set(r.id, r);
      }
    }
    return Array.from(byId.values());
  }, [catalogRestaurants]);

  const getRestaurantById = useCallback(
    (id: string) => {
      return combinedRestaurants.find((r) => r.id === id);
    },
    [combinedRestaurants]
  );

  const getPodById = useCallback(
    (id: string | null) => {
      if (!id) return undefined;
      return state.pods.find((p) => p.id === id);
    },
    [state.pods]
  );

  const navigate = useCallback(
    (nextView: AppView, opts?: { podId?: string; restaurantId?: string; cartPodId?: string }) => {
      if (opts?.podId) setSelectedPodId(opts.podId);
      if (opts?.restaurantId) setSelectedRestaurantId(opts.restaurantId);
      if (opts?.cartPodId !== undefined) setActiveCartPodId(opts.cartPodId);
      setView(nextView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const setActiveUser = useCallback(
    (userId: string) => {
      setState((prev) => {
        if (!prev.profiles.some((p) => p.id === userId)) return prev;
        return { ...prev, activeUserId: userId };
      });
      const found = state.profiles.find((p) => p.id === userId);
      if (found) {
        notify(`Switched demo persona to ${found.name}.`, 'info');
      }
    },
    [notify, state.profiles]
  );

  const updateActiveProfile = useCallback(
    (updates: Pick<StudentProfile, 'name' | 'department' | 'year' | 'hostelOrBlock'>) => {
      const cleanedName = updates.name.trim();
      if (!cleanedName) return;
      const initials = getInitials(cleanedName);
      setState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === prev.activeUserId
            ? { ...p, ...updates, name: cleanedName, initials }
            : p
        ),
        pods: prev.pods.map((pod) => ({
          ...pod,
          members: pod.members.map((m) =>
            m.id === prev.activeUserId
              ? {
                  ...m,
                  name: cleanedName,
                  department: updates.department.trim() || m.department,
                  year: updates.year.trim() || m.year,
                  initials,
                }
              : m
          ),
        })),
      }));
      notify('Demo student profile updated.', 'success');
    },
    [notify]
  );

  const createPod = useCallback(
    (input: CreatePodInput): Pod => {
      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      const newPod: Pod = {
        id: `pod-${Date.now()}`,
        title: input.title.trim(),
        restaurantId: input.restaurantId,
        cuisine: input.cuisine,
        budgetPerPerson: input.budgetPerPerson,
        orderingSlot: input.orderingSlot,
        cutoffTime: input.cutoffTime.trim() || '8:00 PM',
        maxMembers: Math.min(10, Math.max(2, input.maxMembers)),
        pickupLocation: input.pickupLocation,
        note: input.note.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
        hostId: activeUser.id,
        splitMode: 'equal',
        isLocked: false,
        members: [
          {
            id: activeUser.id,
            name: activeUser.name,
            department: activeUser.department,
            year: activeUser.year,
            initials: activeUser.initials,
            role: 'host',
            joinedAt: nowTime,
          },
        ],
        cart: [],
      };
      setState((prev) => ({
        ...prev,
        pods: [newPod, ...prev.pods],
      }));
      setSelectedPodId(newPod.id);
      setActiveCartPodId(newPod.id);
      setSelectedRestaurantId(newPod.restaurantId);
      notify(`Created "${newPod.title}". Share with campus friends!`, 'success');
      return newPod;
    },
    [activeUser, notify]
  );

  const joinPod = useCallback(
    (podId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.isLocked) {
        notify('This simulated order is locked and no longer accepting new members.', 'warning');
        return { ok: false, reason: 'Order is locked.' };
      }
      if (pod.status === 'closed') {
        notify('This pod is closed and no longer accepting members.', 'warning');
        return { ok: false, reason: 'Pod is closed.' };
      }
      if (pod.members.some((m) => m.id === activeUser.id)) {
        notify('You have already joined this pod.', 'warning');
        return { ok: false, reason: 'Already joined.' };
      }
      if (pod.members.length >= pod.maxMembers) {
        notify('This pod is already full.', 'warning');
        return { ok: false, reason: 'Pod is full.' };
      }

      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                members: [
                  ...p.members,
                  {
                    id: activeUser.id,
                    name: activeUser.name,
                    department: activeUser.department,
                    year: activeUser.year,
                    initials: activeUser.initials,
                    role: 'member',
                    joinedAt: nowTime,
                  },
                ],
              }
            : p
        ),
      }));
      setActiveCartPodId(podId);
      notify(`Joined "${pod.title}" as ${activeUser.name}.`, 'success');
      return { ok: true };
    },
    [activeUser, notify, state.pods]
  );

  const leavePod = useCallback(
    (podId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.isLocked) {
        notify('This simulated order is locked. The host must unlock it before members leave.', 'warning');
        return { ok: false, reason: 'Order is locked.' };
      }
      if (pod.hostId === activeUser.id) {
        notify('Hosts cannot leave their own pod. You can close or delete it instead.', 'warning');
        return { ok: false, reason: 'Host cannot leave.' };
      }
      if (!pod.members.some((m) => m.id === activeUser.id)) {
        return { ok: false, reason: 'Not a member.' };
      }
      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                members: p.members.filter((m) => m.id !== activeUser.id),
                cart: p.cart.filter((item) => item.memberId !== activeUser.id),
              }
            : p
        ),
      }));
      notify(`Left "${pod.title}" and removed your simulated items.`, 'info');
      return { ok: true };
    },
    [activeUser.id, notify, state.pods]
  );

  const togglePodStatus = useCallback(
    (podId: string) => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return;
      const nextStatus = pod.status === 'open' ? 'closed' : 'open';
      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) => (p.id === podId ? { ...p, status: nextStatus } : p)),
      }));
      notify(
        nextStatus === 'closed'
          ? `"${pod.title}" is now closed to new joins.`
          : `"${pod.title}" is reopened for campus members.`,
        'info'
      );
    },
    [notify, state.pods]
  );

  const deletePod = useCallback(
    (podId: string) => {
      const pod = state.pods.find((p) => p.id === podId);
      setState((prev) => ({
        ...prev,
        pods: prev.pods.filter((p) => p.id !== podId),
      }));
      if (selectedPodId === podId) {
        setSelectedPodId(null);
      }
      if (activeCartPodId === podId) {
        setActiveCartPodId(null);
      }
      if (pod) notify(`Deleted "${pod.title}".`, 'info');
      navigate('discover');
    },
    [activeCartPodId, navigate, notify, selectedPodId, state.pods]
  );

  const addToPodCart = useCallback(
    (podId: string, item: MenuItem): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Select or create a pod first.' };
      if (pod.isLocked) {
        notify('This simulated order is locked and cannot be modified unless unlocked.', 'warning');
        return { ok: false, reason: 'Order is locked.' };
      }
      if (pod.status === 'closed') {
        notify('This pod is closed. Reopen or choose an open pod to add items.', 'warning');
        return { ok: false, reason: 'Pod is closed.' };
      }

      const isAlreadyMember = pod.members.some((m) => m.id === activeUser.id);
      if (!isAlreadyMember && pod.members.length >= pod.maxMembers) {
        notify('Cannot add items because this pod is already full.', 'warning');
        return { ok: false, reason: 'Pod is full.' };
      }

      const nowTime = new Date().toLocaleTimeString('en-IN', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) => {
          if (p.id !== podId) return p;
          const nextMembers = p.members.some((m) => m.id === activeUser.id)
            ? p.members
            : [
                ...p.members,
                {
                  id: activeUser.id,
                  name: activeUser.name,
                  department: activeUser.department,
                  year: activeUser.year,
                  initials: activeUser.initials,
                  role: 'member' as const,
                  joinedAt: nowTime,
                },
              ];

          const existingIdx = p.cart.findIndex(
            (c) => c.menuItemId === item.id && c.memberId === activeUser.id
          );
          const nextCart =
            existingIdx >= 0
              ? p.cart.map((c, idx) =>
                  idx === existingIdx ? { ...c, quantity: c.quantity + 1 } : c
                )
              : [
                  ...p.cart,
                  {
                    id: `ci-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                    menuItemId: item.id,
                    memberId: activeUser.id,
                    name: item.name,
                    price: item.price,
                    isVeg: item.isVeg,
                    quantity: 1,
                  },
                ];

          return { ...p, members: nextMembers, cart: nextCart };
        }),
      }));

      if (!isAlreadyMember) {
        notify(`Joined "${pod.title}" and added ${item.name} to the shared cart.`, 'success');
      }
      return { ok: true };
    },
    [activeUser, notify, state.pods]
  );

  const decrementPodCartItem = useCallback(
    (podId: string, menuItemId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.isLocked) {
        notify('This simulated order is locked. Unlock it before editing items.', 'warning');
        return { ok: false, reason: 'Order is locked.' };
      }
      if (pod.status === 'closed') {
        notify('This pod is closed. Reopen it before editing items.', 'warning');
        return { ok: false, reason: 'Pod is closed.' };
      }

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) => {
          if (p.id !== podId) return p;
          const existing = p.cart.find(
            (c) => c.menuItemId === menuItemId && c.memberId === activeUser.id
          );
          if (!existing) return p;
          if (existing.quantity <= 1) {
            return { ...p, cart: p.cart.filter((c) => c.id !== existing.id) };
          }
          return {
            ...p,
            cart: p.cart.map((c) =>
              c.id === existing.id ? { ...c, quantity: c.quantity - 1 } : c
            ),
          };
        }),
      }));
      return { ok: true };
    },
    [activeUser.id, notify, state.pods]
  );

  const removePodCartItem = useCallback(
    (podId: string, cartItemId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.isLocked) {
        notify('This simulated order is locked. Unlock it before removing items.', 'warning');
        return { ok: false, reason: 'Order is locked.' };
      }
      if (pod.status === 'closed') {
        notify('This pod is closed. Reopen it before removing items.', 'warning');
        return { ok: false, reason: 'Pod is closed.' };
      }

      const targetItem = pod.cart.find((c) => c.id === cartItemId);
      if (!targetItem) return { ok: false, reason: 'Item not found.' };
      if (targetItem.memberId !== activeUser.id) {
        notify(
          `Only the item owner can remove "${targetItem.name}". Switch demo persona to modify their cart.`,
          'warning'
        );
        return { ok: false, reason: 'Unauthorized cart modification.' };
      }

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                cart: p.cart.filter((c) => !(c.id === cartItemId && c.memberId === activeUser.id)),
              }
            : p
        ),
      }));
      return { ok: true };
    },
    [activeUser.id, notify, state.pods]
  );

  const setPodSplitMode = useCallback((podId: string, mode: SplitMode) => {
    setState((prev) => ({
      ...prev,
      pods: prev.pods.map((p) => (p.id === podId ? { ...p, splitMode: mode } : p)),
    }));
  }, []);

  const confirmSimulatedOrder = useCallback(
    (podId: string): ActionResult & { receipt?: SimulatedOrderReceipt } => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.isLocked) {
        const existing = (state.receipts ?? []).find((r) => r.referenceId === pod.latestReceiptId);
        return { ok: true, ...(existing ? { receipt: existing } : {}) };
      }

      const restaurant = combinedRestaurants.find((r) => r.id === pod.restaurantId);
      if (!restaurant) {
        notify('Restaurant details unavailable for this pod.', 'warning');
        return { ok: false, reason: 'Restaurant unavailable.' };
      }

      const breakdown = calculatePodBreakdown(pod, restaurant);
      if (breakdown.totalItems === 0 || breakdown.groupSubtotal <= 0) {
        const reason = 'Add at least one item before confirming this simulated order.';
        notify(reason, 'warning');
        return { ok: false, reason };
      }

      if (breakdown.groupSubtotal < restaurant.minOrder) {
        const shortfall = restaurant.minOrder - breakdown.groupSubtotal;
        const reason = `Minimum order of ${formatINR(restaurant.minOrder)} not reached for ${restaurant.name}. Add ${formatINR(shortfall)} more to confirm this simulated order.`;
        notify(reason, 'warning');
        return { ok: false, reason };
      }

      const now = new Date();
      const stamp = now.toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
      const referenceId = `DEMO-AU-${now.getFullYear()}-${randSuffix}`;

      const orderingMembers = breakdown.members.filter((m) => m.itemSubtotal > 0);
      const receipt: SimulatedOrderReceipt = {
        referenceId,
        podId: pod.id,
        podTitle: pod.title,
        confirmedAtIso: now.toISOString(),
        confirmedAtLabel: stamp,
        confirmedByMemberId: activeUser.id,
        confirmedByName: activeUser.name,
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
        stage: 'confirmed',
        stageUpdatedAt: stamp,
        isSimulated: true,
      };

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                isLocked: true,
                lockedById: activeUser.id,
                demoOrderSimulatedAt: stamp,
                latestReceiptId: referenceId,
              }
            : p
        ),
        receipts: [receipt, ...(prev.receipts ?? [])],
      }));

      notify(
        `Simulated order confirmed (${referenceId}). Cart frozen — no real payment or Swiggy order placed.`,
        'success'
      );
      return { ok: true, receipt };
    },
    [activeUser.id, activeUser.name, combinedRestaurants, notify, state.pods, state.receipts]
  );

  const simulateOrderLock = useCallback(
    (podId: string): ActionResult => {
      const res = confirmSimulatedOrder(podId);
      return { ok: res.ok, reason: res.reason };
    },
    [confirmSimulatedOrder]
  );

  const unlockSimulatedOrder = useCallback(
    (podId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.hostId !== activeUser.id && pod.lockedById !== activeUser.id) {
        notify('Only the pod host (or the student who locked it) can unlock this demo order.', 'warning');
        return { ok: false, reason: 'Host or locker required.' };
      }

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                isLocked: false,
                lockedById: undefined,
                demoOrderSimulatedAt: undefined,
              }
            : p
        ),
      }));
      notify(`Unlocked "${pod.title}" for simulated cart edits. Previous receipt remains saved.`, 'info');
      return { ok: true };
    },
    [activeUser.id, notify, state.pods]
  );

  const resetPodForFreshOrder = useCallback(
    (podId: string): ActionResult => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
      if (pod.hostId !== activeUser.id && pod.lockedById !== activeUser.id) {
        notify('Only the pod host can start a fresh demo order for this pod.', 'warning');
        return { ok: false, reason: 'Host required.' };
      }

      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId
            ? {
                ...p,
                status: 'open',
                isLocked: false,
                lockedById: undefined,
                demoOrderSimulatedAt: undefined,
                latestReceiptId: undefined,
                cart: [],
              }
            : p
        ),
      }));
      notify(`Ready for a fresh demo order in "${pod.title}". Previous receipts are preserved.`, 'info');
      return { ok: true };
    },
    [activeUser.id, notify, state.pods]
  );

  const advanceReceiptStage = useCallback(
    (referenceId: string): ActionResult => {
      const stageOrder: SimulatedOrderStage[] = ['confirmed', 'preparing', 'ready', 'completed'];
      const stageLabels: Record<SimulatedOrderStage, string> = {
        confirmed: 'Pod order confirmed',
        preparing: 'Restaurant preparation started',
        ready: 'Order ready for pickup',
        completed: 'Pickup completed',
      };
      const existing = (state.receipts ?? []).find((r) => r.referenceId === referenceId);
      if (!existing) return { ok: false, reason: 'Receipt not found.' };
      const idx = stageOrder.indexOf(existing.stage);
      if (idx >= stageOrder.length - 1) return { ok: true };
      const nextStage = stageOrder[idx + 1];
      const stamp = new Date().toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });

      setState((prev) => ({
        ...prev,
        receipts: (prev.receipts ?? []).map((r) =>
          r.referenceId === referenceId
            ? { ...r, stage: nextStage, stageUpdatedAt: stamp }
            : r
        ),
      }));
      notify(`Demo tracker updated: ${stageLabels[nextStage]} (simulated).`, 'info');
      return { ok: true };
    },
    [notify, state.receipts]
  );

  const getReceiptsForPod = useCallback(
    (podId: string): SimulatedOrderReceipt[] => {
      return (state.receipts ?? []).filter((r) => r.podId === podId);
    },
    [state.receipts]
  );

  const resetDemo = useCallback(() => {
    clearDemoStateStorage();
    const fresh = createInitialDemoState();
    setState(fresh);
    setSelectedPodId(fresh.pods[0]?.id ?? null);
    setSelectedRestaurantId(SEED_RESTAURANTS[0].id);
    setActiveCartPodId(fresh.pods[0]?.id ?? null);
    setView('discover');
    notify('Demo data restored to original Adamas University sample pods.', 'success');
  }, [notify]);

  const value = useMemo<PodsContextValue>(
    () => ({
      pods: state.pods,
      restaurants: combinedRestaurants,
      catalogRestaurants,
      catalogSource,
      catalogStatus,
      catalogLoading,
      catalogError,
      catalogMeta,
      refreshCatalog,
      loadRestaurantMenu,
      profiles: state.profiles,
      activeUser,
      view,
      selectedPodId,
      selectedRestaurantId,
      activeCartPodId,
      toasts,
      navigate,
      setActiveUser,
      updateActiveProfile,
      createPod,
      joinPod,
      leavePod,
      togglePodStatus,
      deletePod,
      addToPodCart,
      decrementPodCartItem,
      removePodCartItem,
      setPodSplitMode,
      simulateOrderLock,
      confirmSimulatedOrder,
      unlockSimulatedOrder,
      resetPodForFreshOrder,
      advanceReceiptStage,
      receipts: state.receipts ?? [],
      getReceiptsForPod,
      setActiveCartPodId,
      resetDemo,
      notify,
      dismissToast,
      getRestaurantById,
      getPodById,
    }),
    [
      state.pods,
      state.receipts,
      combinedRestaurants,
      catalogRestaurants,
      catalogSource,
      catalogStatus,
      catalogLoading,
      catalogError,
      catalogMeta,
      refreshCatalog,
      loadRestaurantMenu,
      state.profiles,
      activeUser,
      view,
      selectedPodId,
      selectedRestaurantId,
      activeCartPodId,
      toasts,
      navigate,
      setActiveUser,
      updateActiveProfile,
      createPod,
      joinPod,
      leavePod,
      togglePodStatus,
      deletePod,
      addToPodCart,
      decrementPodCartItem,
      removePodCartItem,
      setPodSplitMode,
      simulateOrderLock,
      confirmSimulatedOrder,
      unlockSimulatedOrder,
      resetPodForFreshOrder,
      advanceReceiptStage,
      getReceiptsForPod,
      resetDemo,
      notify,
      dismissToast,
      getRestaurantById,
      getPodById,
    ]
  );

  return <PodsContext.Provider value={value}>{children}</PodsContext.Provider>;
}

export function usePods(): PodsContextValue {
  const ctx = useContext(PodsContext);
  if (!ctx) throw new Error('usePods must be used inside PodsProvider');
  return ctx;
}
