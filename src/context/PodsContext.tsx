import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppView,
  CuisineType,
  DemoState,
  MenuItem,
  OrderingSlot,
  Pod,
  Restaurant,
  SplitMode,
  StudentProfile,
} from '../types';
import { INITIAL_DEMO_STATE, SEED_RESTAURANTS } from '../data/seedData';
import { getInitials } from '../utils/calculations';

const STORAGE_KEY = 'swiggy_campus_pods_demo_v1';

interface ToastMessage {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warning';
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
  joinPod: (podId: string) => { ok: boolean; reason?: string };
  leavePod: (podId: string) => { ok: boolean; reason?: string };
  togglePodStatus: (podId: string) => void;
  deletePod: (podId: string) => void;
  addToPodCart: (podId: string, item: MenuItem) => { ok: boolean; reason?: string };
  decrementPodCartItem: (podId: string, menuItemId: string) => void;
  removePodCartItem: (podId: string, cartItemId: string) => void;
  setPodSplitMode: (podId: string, mode: SplitMode) => void;
  simulateOrderLock: (podId: string) => void;
  setActiveCartPodId: (podId: string | null) => void;
  resetDemo: () => void;
  notify: (message: string, tone?: 'info' | 'success' | 'warning') => void;
  dismissToast: (id: number) => void;
  getRestaurantById: (id: string) => Restaurant | undefined;
  getPodById: (id: string | null) => Pod | undefined;
}

const PodsContext = createContext<PodsContextValue | null>(null);

function loadStoredState(): DemoState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_DEMO_STATE;
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (!Array.isArray(parsed.pods) || !Array.isArray(parsed.profiles) || !parsed.activeUserId) {
      return INITIAL_DEMO_STATE;
    }
    return {
      pods: parsed.pods,
      profiles: parsed.profiles,
      activeUserId: parsed.activeUserId,
    };
  } catch {
    return INITIAL_DEMO_STATE;
  }
}

export function PodsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DemoState>(() => loadStoredState());
  const [view, setView] = useState<AppView>('discover');
  const [selectedPodId, setSelectedPodId] = useState<string | null>(INITIAL_DEMO_STATE.pods[0].id);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState<string>(SEED_RESTAURANTS[0].id);
  const [activeCartPodId, setActiveCartPodId] = useState<string | null>(INITIAL_DEMO_STATE.pods[0].id);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully in demo environments
    }
  }, [state]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'warning' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const activeUser = useMemo(() => {
    return state.profiles.find((p) => p.id === state.activeUserId) ?? state.profiles[0];
  }, [state.profiles, state.activeUserId]);

  const getRestaurantById = useCallback((id: string) => {
    return SEED_RESTAURANTS.find((r) => r.id === id);
  }, []);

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
    (podId: string): { ok: boolean; reason?: string } => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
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
    (podId: string): { ok: boolean; reason?: string } => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Pod not found.' };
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
    (podId: string, item: MenuItem): { ok: boolean; reason?: string } => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return { ok: false, reason: 'Select or create a pod first.' };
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
    (podId: string, menuItemId: string) => {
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
    },
    [activeUser.id]
  );

  const removePodCartItem = useCallback((podId: string, cartItemId: string) => {
    setState((prev) => ({
      ...prev,
      pods: prev.pods.map((p) =>
        p.id === podId ? { ...p, cart: p.cart.filter((c) => c.id !== cartItemId) } : p
      ),
    }));
  }, []);

  const setPodSplitMode = useCallback((podId: string, mode: SplitMode) => {
    setState((prev) => ({
      ...prev,
      pods: prev.pods.map((p) => (p.id === podId ? { ...p, splitMode: mode } : p)),
    }));
  }, []);

  const simulateOrderLock = useCallback(
    (podId: string) => {
      const pod = state.pods.find((p) => p.id === podId);
      if (!pod) return;
      const stamp = new Date().toLocaleString('en-IN', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
      setState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.id === podId ? { ...p, demoOrderSimulatedAt: stamp } : p
        ),
      }));
      notify('Demo split locked! No real payment or Swiggy order was placed.', 'success');
    },
    [notify, state.pods]
  );

  const resetDemo = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setState(INITIAL_DEMO_STATE);
    setSelectedPodId(INITIAL_DEMO_STATE.pods[0].id);
    setSelectedRestaurantId(SEED_RESTAURANTS[0].id);
    setActiveCartPodId(INITIAL_DEMO_STATE.pods[0].id);
    setView('discover');
    notify('Demo data restored to original Adamas University sample pods.', 'success');
  }, [notify]);

  const value = useMemo<PodsContextValue>(
    () => ({
      pods: state.pods,
      restaurants: SEED_RESTAURANTS,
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
      setActiveCartPodId,
      resetDemo,
      notify,
      dismissToast,
      getRestaurantById,
      getPodById,
    }),
    [
      state.pods,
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
