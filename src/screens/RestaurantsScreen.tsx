import { useMemo, useState } from 'react';
import { ArrowRight, Search, Star, X } from 'lucide-react';
import { CUISINES } from '../data/seedData';
import { CuisineType } from '../types';
import { usePods } from '../context/PodsContext';
import { formatINR } from '../utils/calculations';
import { FoodImage } from '../components/FoodImage';

type SortOption = 'popular' | 'fee' | 'distance';

export function RestaurantsScreen() {
  const { restaurants, pods, navigate } = usePods();
  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState<'All' | CuisineType>('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = restaurants.filter((r) => {
      if (cuisine !== 'All' && r.cuisine !== cuisine) return false;
      if (vegOnly && !r.isPureVeg) return false;
      if (q) {
        const hay = `${r.name} ${r.cuisine} ${r.tagline} ${r.areaLabel} ${r.menu.map((m) => m.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'fee') return a.deliveryFee - b.deliveryFee;
      if (sortBy === 'distance') return a.distanceKm - b.distanceKm;
      return b.rating - a.rating;
    });
  }, [cuisine, restaurants, search, sortBy, vegOnly]);

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#C25A06]">
            Fictional demonstration catalogue · Not live Swiggy listings
          </p>
          <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
            Restaurants near Adamas University
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
            Browse illustrative Barasat and Kolkata-inspired demo kitchens to test shared carts, group discounts, and delivery splitting.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search kitchen or dish..."
            aria-label="Search restaurants"
            className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-9 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...CUISINES] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCuisine(item)}
              className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                cuisine === item
                  ? 'bg-[#1C1917] text-white'
                  : 'bg-[#F7F4EE] text-[#57534E] hover:bg-stone-200/80 hover:text-[#1C1917]'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#57534E]">
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 accent-[#1B8A5A]"
            />
            Pure Veg only
          </label>
          <select
            aria-label="Sort restaurants"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
          >
            <option value="popular">Sort: Highest Rated</option>
            <option value="fee">Sort: Lowest Delivery Fee</option>
            <option value="distance">Sort: Nearest to Campus</option>
          </select>
        </div>
      </div>

      {/* Restaurant Cards */}
      {filtered.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((restaurant) => {
            const openPodsAtRest = pods.filter(
              (p) => p.restaurantId === restaurant.id && p.status === 'open'
            );
            const firstOpenPod = openPodsAtRest.find((p) => p.members.length < p.maxMembers) ?? openPodsAtRest[0];

            return (
              <article
                key={restaurant.id}
                onClick={() =>
                  navigate('menu', {
                    restaurantId: restaurant.id,
                    cartPodId: firstOpenPod?.id,
                  })
                }
                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_10px_28px_-12px_rgba(28,25,23,0.12)]"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F4EE]">
                  <FoodImage
                    src={restaurant.image}
                    alt={`${restaurant.name} — fictional demonstration restaurant`}
                    title={restaurant.name}
                    subtitle={restaurant.areaLabel}
                    accentTone={restaurant.accentTone}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between text-xs text-white">
                    <span className="font-semibold">
                      {formatINR(restaurant.discountAmount)} off above {formatINR(restaurant.discountThreshold)}
                    </span>
                    <span className="shrink-0 tabular-nums text-white/90">{restaurant.etaMinutes}</span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-[#78716C]">
                        {restaurant.cuisine}
                        {restaurant.isPureVeg ? ' · Pure Veg' : ''}
                      </p>
                      <h2 className="mt-0.5 truncate text-base font-bold text-[#1C1917] transition-colors group-hover:text-[#E56F0C]">
                        {restaurant.name}
                      </h2>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold tabular-nums text-[#1B8A5A]">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {restaurant.rating.toFixed(1)}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-[#57534E]">
                    {restaurant.tagline}
                  </p>

                  <div className="mt-4 space-y-1 border-t border-stone-100 pt-3 text-xs text-[#78716C] tabular-nums">
                    <p>
                      Delivery {formatINR(restaurant.deliveryFee)} · Free above {formatINR(restaurant.freeDeliveryThreshold)}
                    </p>
                    <p>
                      {restaurant.distanceKm.toFixed(1)} km from gate · {openPodsAtRest.length} open pod{openPodsAtRest.length === 1 ? '' : 's'}
                    </p>
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                    <span className="text-[11px] font-medium text-[#78716C]">Demo menu ({restaurant.menu.length} items)</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('menu', {
                          restaurantId: restaurant.id,
                          cartPodId: firstOpenPod?.id,
                        });
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#FFF3E8] px-3.5 py-2 text-xs font-semibold text-[#C25A06] transition-colors hover:bg-[#FFE5CE]"
                    >
                      View Menu
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
          <p className="text-base font-semibold text-[#1C1917]">No demo restaurants match your filters</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCuisine('All');
              setVegOnly(false);
            }}
            className="mt-4 rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E56F0C]"
          >
            Reset Restaurant Filters
          </button>
        </div>
      )}
    </div>
  );
}
