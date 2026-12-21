import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  ShoppingBag,
  Star,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';
import { FoodImage } from '../components/FoodImage';
import { VegMark } from '../components/VegMark';
import { PersonaSwitcher } from '../components/PersonaSwitcher';
import { CatalogSource, MenuItem, Restaurant } from '../types';

export function MenuCartScreen() {
  const {
    pods,
    restaurants,
    selectedRestaurantId,
    activeCartPodId,
    setActiveCartPodId,
    activeUser,
    addToPodCart,
    decrementPodCartItem,
    removePodCartItem,
    confirmSimulatedOrder,
    unlockSimulatedOrder,
    loadRestaurantMenu,
    navigate,
  } = usePods();

  const fallbackRestaurant =
    restaurants.find((r) => r.id === selectedRestaurantId) ?? restaurants[0];

  const [loadedRestaurant, setLoadedRestaurant] = useState<Restaurant | null>(null);
  const [loadedItems, setLoadedItems] = useState<MenuItem[] | null>(null);
  const [menuSource, setMenuSource] = useState<CatalogSource>(fallbackRestaurant.source ?? 'demo_fallback');
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);

  const restaurant = loadedRestaurant?.id === fallbackRestaurant.id ? loadedRestaurant : fallbackRestaurant;
  const menuItems = loadedRestaurant?.id === fallbackRestaurant.id && loadedItems ? loadedItems : restaurant.menu;

  const fetchMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError(null);
    try {
      const response = await loadRestaurantMenu(fallbackRestaurant.id);
      setLoadedRestaurant(response.data.restaurant);
      setLoadedItems(response.data.items);
      setMenuSource(response.source);
      if (response.error) {
        setMenuError(response.error);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to fetch restaurant menu.';
      setMenuError(`${message} Showing cached menu if available.`);
      setMenuSource(fallbackRestaurant.source ?? 'demo_fallback');
    } finally {
      setMenuLoading(false);
    }
  }, [fallbackRestaurant.id, fallbackRestaurant.source, loadRestaurantMenu]);

  useEffect(() => {
    void fetchMenu();
  }, [fetchMenu]);

  const matchingPods = useMemo(
    () => pods.filter((p) => p.restaurantId === restaurant.id),
    [pods, restaurant.id]
  );

  const activePod =
    matchingPods.find((p) => p.id === activeCartPodId) ??
    matchingPods.find((p) => p.status === 'open' && p.members.some((m) => m.id === activeUser.id)) ??
    matchingPods.find((p) => p.status === 'open' && p.members.length < p.maxMembers) ??
    matchingPods[0] ??
    null;

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [dishSearch, setDishSearch] = useState('');
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(menuItems.map((m) => m.category)))],
    [menuItems]
  );

  const filteredMenu = useMemo(() => {
    const q = dishSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (vegOnly && !item.isVeg) return false;
      if (q && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [dishSearch, menuItems, selectedCategory, vegOnly]);

  const breakdown = activePod ? calculatePodBreakdown(activePod, restaurant) : null;

  const getMyQuantity = (menuItemId: string): number => {
    if (!activePod) return 0;
    return activePod.cart
      .filter((c) => c.menuItemId === menuItemId && c.memberId === activeUser.id)
      .reduce((sum, c) => sum + c.quantity, 0);
  };

  const isPodLocked = Boolean(activePod?.isLocked);
  const canUnlockPod = Boolean(
    activePod && (activePod.hostId === activeUser.id || activePod.lockedById === activeUser.id)
  );
  const minOrderMet = breakdown ? breakdown.groupSubtotal >= restaurant.minOrder : false;
  const minOrderShortfall = breakdown
    ? Math.max(0, restaurant.minOrder - breakdown.groupSubtotal)
    : restaurant.minOrder;

  const canModifyActivePod = Boolean(
    activePod &&
      !activePod.isLocked &&
      activePod.status === 'open' &&
      (activePod.members.some((m) => m.id === activeUser.id) ||
        activePod.members.length < activePod.maxMembers)
  );

  const handleAdd = (item: MenuItem) => {
    if (!activePod) {
      navigate('create', { restaurantId: restaurant.id });
      return;
    }
    addToPodCart(activePod.id, item);
  };

  const renderCartContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1C1917]">Simulated Shared Cart</h2>
          <p className="mt-0.5 text-xs text-[#78716C]">
            Demo calculation only · No real checkout
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMobileCartOpen(false)}
          aria-label="Close cart drawer"
          className="rounded-lg p-1 text-[#78716C] hover:bg-stone-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Pod Selector */}
      <div className="mt-4">
        <label htmlFor="active-pod-select" className="block text-xs font-semibold text-[#57534E]">
          Active Campus Pod
        </label>
        {matchingPods.length > 0 ? (
          <select
            id="active-pod-select"
            value={activePod?.id ?? ''}
            onChange={(e) => setActiveCartPodId(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs font-medium text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
          >
            {matchingPods.map((p) => {
              const tag = p.isLocked
                ? 'Locked'
                : p.status === 'closed'
                ? 'Closed'
                : p.members.length >= p.maxMembers
                ? 'Full'
                : `${p.members.length}/${p.maxMembers}`;
              return (
                <option key={p.id} value={p.id}>
                  {p.title} ({tag})
                </option>
              );
            })}
          </select>
        ) : (
          <div className="mt-2 rounded-xl bg-[#F7F4EE] p-3 text-xs text-[#57534E]">
            <p>No active pod for {restaurant.name} yet.</p>
            <button
              type="button"
              onClick={() => navigate('create', { restaurantId: restaurant.id })}
              className="mt-2 font-semibold text-[#C25A06] underline underline-offset-2"
            >
              Start a pod for this restaurant
            </button>
          </div>
        )}
      </div>

      {/* Progress nudges */}
      {activePod && breakdown && (
        <div className="mt-4 space-y-2 rounded-xl bg-[#FFF3E8]/70 p-3 text-xs text-[#7C3A06]">
          <p className="font-medium tabular-nums">
            {breakdown.discountUnlocked
              ? `Group coupon unlocked: ${formatINR(restaurant.discountAmount)} off applied!`
              : `Add ${formatINR(breakdown.amountToDiscount)} more for ${formatINR(restaurant.discountAmount)} group discount.`}
          </p>
          <p className="tabular-nums text-[#9A4603]">
            {breakdown.freeDeliveryUnlocked
              ? 'Free campus delivery unlocked!'
              : `Add ${formatINR(breakdown.amountToFreeDelivery)} more to waive ${formatINR(restaurant.deliveryFee)} delivery.`}
          </p>
        </div>
      )}

      {/* Member-grouped cart items */}
      <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
        {activePod && breakdown && breakdown.totalItems > 0 ? (
          breakdown.members
            .filter((m) => m.items.length > 0)
            .map((entry) => {
              const isMe = entry.member.id === activeUser.id;
              return (
                <div key={entry.member.id} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1C1917]">
                      {entry.member.name}
                      {isMe ? (
                        <span className="ml-1 font-medium text-[#C25A06]">(You)</span>
                      ) : (
                        <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-normal text-[#78716C]">
                          <Lock className="h-2.5 w-2.5" />
                          View only
                        </span>
                      )}
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="font-semibold text-[#1C1917]">{formatINR(entry.totalPayable)}</span>
                      <span className="ml-1 text-[10px] text-[#78716C]">(food {formatINR(entry.itemSubtotal)})</span>
                    </span>
                  </div>
                  <div className="space-y-2 border-l border-stone-200 pl-3">
                    {entry.items.map((item) => (
                      <div key={item.id} className="flex items-start justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-start gap-2">
                          <VegMark isVeg={item.isVeg} className="mt-0.5 scale-[0.85]" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#1C1917]">{item.name}</p>
                            <p className="tabular-nums text-[#78716C]">
                              {formatINR(item.price)} × {item.quantity}
                            </p>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-semibold tabular-nums text-[#1C1917]">
                            {formatINR(item.price * item.quantity)}
                          </span>
                          {isMe && activePod.status === 'open' && !isPodLocked && (
                            <button
                              type="button"
                              onClick={() => removePodCartItem(activePod.id, item.id)}
                              aria-label={`Remove ${item.name}`}
                              className="p-0.5 text-[#78716C] hover:text-[#B4412E]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
        ) : (
          <div className="rounded-xl border border-dashed border-stone-200 px-4 py-8 text-center text-xs text-[#78716C]">
            {activePod
              ? 'Add dishes from the menu to simulate your shared cart.'
              : 'Create a pod first to start filling a shared cart.'}
          </div>
        )}
      </div>

      {/* Totals */}
      {activePod && breakdown && breakdown.totalItems > 0 && (
        <div className="mt-4 space-y-2 border-t border-stone-200 pt-4 text-xs">
          <div className="flex justify-between text-[#57534E]">
            <span>Group subtotal</span>
            <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.groupSubtotal)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Delivery ({breakdown.orderingMembersCount} ordering)</span>
            <span className="font-medium tabular-nums text-[#1C1917]">
              {breakdown.deliveryFee === 0 ? 'FREE' : formatINR(breakdown.deliveryFee)}
            </span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>Packaging</span>
            <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.packagingFee)}</span>
          </div>
          <div className="flex justify-between text-[#1B8A5A]">
            <span>Group coupon discount</span>
            <span className="font-semibold tabular-nums">-{formatINR(breakdown.discountApplied)}</span>
          </div>
          <div className="flex justify-between text-[#57534E]">
            <span>GST (5%)</span>
            <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.gstAmount)}</span>
          </div>
          <div className="flex justify-between border-t border-stone-100 pt-2.5 text-sm font-bold text-[#1C1917]">
            <span>Grand total</span>
            <span className="tabular-nums">{formatINR(breakdown.grandTotal)}</span>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 space-y-2">
        {activePod && breakdown && breakdown.totalItems > 0 && (
          <>
            {isPodLocked ? (
              <div className="rounded-xl border border-stone-200 bg-[#F7F4EE] px-3 py-2.5 text-xs text-[#57534E]">
                <p className="flex items-center gap-1.5 font-semibold text-[#1C1917]">
                  <Lock className="h-3.5 w-3.5 text-[#57534E]" />
                  Simulated order locked
                </p>
                <p className="mt-1">
                  Cart items are frozen{activePod.demoOrderSimulatedAt ? ` (${activePod.demoOrderSimulatedAt})` : ''}. No real payment or Swiggy order was placed.
                </p>
                {canUnlockPod && (
                  <button
                    type="button"
                    onClick={() => unlockSimulatedOrder(activePod.id)}
                    className="mt-2 inline-flex items-center gap-1 font-semibold text-[#C25A06] underline underline-offset-2"
                  >
                    <Unlock className="h-3 w-3" />
                    Unlock cart to edit
                  </button>
                )}
              </div>
            ) : !minOrderMet ? (
              <div className="rounded-xl border border-amber-200 bg-[#FFF8EB] px-3 py-2.5 text-xs text-[#78350F]">
                <p className="font-semibold">
                  Minimum order not reached ({formatINR(restaurant.minOrder)})
                </p>
                <p className="mt-0.5 tabular-nums">
                  Add {formatINR(minOrderShortfall)} more from {restaurant.name} before locking this simulated order.
                </p>
              </div>
            ) : null}

            {!isPodLocked && (
              <button
                type="button"
                disabled={!minOrderMet}
                onClick={() => {
                  const res = confirmSimulatedOrder(activePod.id);
                  if (res.ok) {
                    setMobileCartOpen(false);
                    navigate('split', { podId: activePod.id });
                  }
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                  minOrderMet
                    ? 'bg-[#FC8019] text-white hover:bg-[#E56F0C]'
                    : 'cursor-not-allowed bg-stone-200 text-[#78716C]'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {minOrderMet
                  ? 'Confirm Simulated Order & Receipt'
                  : `Add ${formatINR(minOrderShortfall)} More to Confirm`}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileCartOpen(false);
                navigate('split', { podId: activePod.id });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
            >
              <Receipt className="h-3.5 w-3.5" />
              View Detailed Contribution Table
            </button>
          </>
        )}
        {!activePod && (
          <button
            type="button"
            onClick={() => navigate('create', { restaurantId: restaurant.id })}
            className="w-full rounded-xl bg-[#FC8019] py-2.5 text-sm font-semibold text-white hover:bg-[#E56F0C]"
          >
            Create Pod at {restaurant.name}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="animate-panel space-y-6">
      <button
        type="button"
        onClick={() => navigate('restaurants')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:text-[#1C1917]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Demo Restaurants
      </button>

      {/* Restaurant Header */}
      <section className="grid items-stretch overflow-hidden rounded-2xl border border-stone-200/80 bg-white md:grid-cols-12">
        <div className="relative h-48 bg-[#F7F4EE] md:col-span-4 md:h-full">
          <FoodImage
            src={restaurant.image}
            alt={restaurant.name}
            title={restaurant.name}
            subtitle={restaurant.areaLabel}
            accentTone={restaurant.accentTone}
            className="h-full w-full"
          />
        </div>
        <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-8">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#C25A06]">
                {menuSource === 'mcp' ? 'Live Swiggy Data' : 'Demo Catalogue'} · {restaurant.areaLabel}
              </p>
              <button
                type="button"
                onClick={() => void fetchMenu()}
                disabled={menuLoading}
                className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-[#57534E] hover:text-[#1C1917] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${menuLoading ? 'animate-spin' : ''}`} />
                Refresh Menu
              </button>
            </div>
            <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1917]">
                {restaurant.name}
              </h1>
              <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-[#1B8A5A]">
                <Star className="h-4 w-4 fill-current" />
                {restaurant.ratingKnown === false ? '—' : `${restaurant.rating.toFixed(1)} (${restaurant.reviewCount})`}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-[#57534E]">{restaurant.tagline}</p>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-stone-100 pt-3.5 text-xs text-[#57534E] tabular-nums">
            <span>ETA: <strong className="text-[#1C1917]">{restaurant.etaMinutes}</strong></span>
            <span>Min order: <strong className="text-[#1C1917]">{formatINR(restaurant.minOrder)}</strong></span>
            <span>
              Delivery:{' '}
              <strong className="text-[#1C1917]">
                {restaurant.deliveryFeeKnown === false ? '—' : formatINR(restaurant.deliveryFee)}
              </strong>
              {restaurant.freeDeliveryThreshold > 0 ? ` (free ≥ ${formatINR(restaurant.freeDeliveryThreshold)})` : ''}
            </span>
            {restaurant.discountAmount > 0 && restaurant.discountThreshold > 0 && (
              <span>Group offer: <strong className="text-[#1B8A5A]">{formatINR(restaurant.discountAmount)} off ≥ {formatINR(restaurant.discountThreshold)}</strong></span>
            )}
          </div>
        </div>
      </section>

      {menuError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-[#FFF8EB] px-4 py-3 text-xs text-[#78350F]">
          <p>{menuError}</p>
          <button
            type="button"
            onClick={() => void fetchMenu()}
            className="whitespace-nowrap font-semibold text-[#9A4603] underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      {/* Compact Demo Persona Switcher for Collaborative Cart Walkthrough */}
      <PersonaSwitcher pod={activePod} compact />

      {/* Main Split: Menu Left + Sticky Shared Cart Right */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {/* Menu controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-[#F7F4EE] text-[#57534E] hover:bg-stone-200/80'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-medium text-[#57534E]">
                <input
                  type="checkbox"
                  checked={vegOnly}
                  onChange={(e) => setVegOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-[#1B8A5A]"
                />
                Veg only
              </label>
              <div className="relative flex-1 sm:w-48">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                <input
                  type="text"
                  value={dishSearch}
                  onChange={(e) => setDishSearch(e.target.value)}
                  placeholder="Find a dish..."
                  aria-label="Search menu items"
                  className="w-full rounded-lg border border-stone-200 bg-white py-1.5 pl-8 pr-3 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {!canModifyActivePod && activePod && (
            <div className="rounded-xl border border-amber-200 bg-[#FFF8EB] px-4 py-3 text-xs text-[#78350F]">
              {activePod.isLocked
                ? `"${activePod.title}" is locked after simulated confirmation. Cart changes are disabled unless the host unlocks it.`
                : activePod.status === 'closed'
                ? `"${activePod.title}" is closed. Switch to an open pod in the cart panel or create a new pod to add items.`
                : `"${activePod.title}" is full. Switch to another open pod or start a fresh one.`}
            </div>
          )}

          {/* Menu list */}
          <div className="divide-y divide-stone-200/80 rounded-2xl border border-stone-200/80 bg-white">
            {menuLoading && filteredMenu.length === 0 && (
              <div className="p-10 text-center text-xs text-[#78716C]">Loading restaurant menu…</div>
            )}
            {filteredMenu.map((item) => {
              const qty = getMyQuantity(item.id);
              const outOfStock = item.inStock === false;
              const priceUnavailable = item.priceKnown === false;
              const cannotAdd = outOfStock || priceUnavailable || Boolean(activePod && !canModifyActivePod);

              return (
                <div key={item.id} className={`flex items-start justify-between gap-4 p-4 sm:p-5 ${outOfStock ? 'opacity-65' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.vegKnown !== false && <VegMark isVeg={item.isVeg} />}
                      <span className="text-[11px] font-medium text-[#78716C]">
                        {item.category}
                        {item.isBestseller ? ' · Student favourite' : ''}
                        {outOfStock ? ' · Out of stock' : ''}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-bold text-[#1C1917]">{item.name}</h3>
                    <p className="mt-1 text-sm font-semibold tabular-nums text-[#1C1917]">
                      {priceUnavailable ? 'Price unavailable' : formatINR(item.price)}
                      {item.serves && (
                        <span className="ml-2 text-xs font-normal text-[#78716C]">· {item.serves}</span>
                      )}
                    </p>
                    <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#57534E]">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end justify-center pt-2">
                    {qty === 0 ? (
                      <button
                        type="button"
                        disabled={cannotAdd}
                        onClick={() => handleAdd(item)}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                          cannotAdd
                            ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-[#78716C]'
                            : 'border-[#FC8019]/40 bg-white text-[#C25A06] hover:border-[#FC8019] hover:bg-[#FFF3E8]'
                        }`}
                      >
                        {outOfStock ? 'Out of stock' : priceUnavailable ? 'Unavailable' : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </>
                        )}
                      </button>
                    ) : (
                      <div className="inline-flex items-center overflow-hidden rounded-xl border border-[#FC8019] bg-[#FFF3E8]">
                        <button
                          type="button"
                          disabled={!canModifyActivePod}
                          onClick={() => activePod && decrementPodCartItem(activePod.id, item.id)}
                          aria-label={`Remove one ${item.name}`}
                          className="px-2.5 py-2 text-[#C25A06] transition-colors hover:bg-[#FFE5CE] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[26px] text-center text-xs font-bold tabular-nums text-[#1C1917]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={cannotAdd}
                          onClick={() => activePod && addToPodCart(activePod.id, item)}
                          aria-label={`Add one more ${item.name}`}
                          className="px-2.5 py-2 text-[#C25A06] transition-colors hover:bg-[#FFE5CE] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {!menuLoading && filteredMenu.length === 0 && (
              <div className="p-10 text-center text-sm text-[#57534E]">
                No menu items match your filter.
              </div>
            )}
          </div>
        </div>

        {/* Sticky Desktop Shared Cart */}
        <aside className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl border border-stone-200/80 bg-white p-5">
            {renderCartContent()}
          </div>
        </aside>
      </div>

      {/* Mobile Floating Cart Trigger (compact, sits just above 60px bottom nav) */}
      <button
        type="button"
        onClick={() => setMobileCartOpen(true)}
        className="fixed bottom-[70px] left-4 right-4 z-20 flex items-center justify-between rounded-xl bg-[#1C1917] px-4 py-3 text-white shadow-lg lg:hidden"
      >
        <span className="inline-flex items-center gap-2 text-xs font-semibold tabular-nums">
          <ShoppingBag className="h-4 w-4 text-[#FC8019]" />
          {breakdown?.totalItems ?? 0} item{(breakdown?.totalItems ?? 0) === 1 ? '' : 's'} in pod cart
        </span>
        <span className="text-xs font-bold tabular-nums">
          {breakdown ? formatINR(breakdown.grandTotal) : '₹0'} · View Cart
        </span>
      </button>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/45 lg:hidden">
          <div
            className="absolute inset-0"
            onClick={() => setMobileCartOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[82vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl">
            {renderCartContent()}
          </div>
        </div>
      )}
    </div>
  );
}
