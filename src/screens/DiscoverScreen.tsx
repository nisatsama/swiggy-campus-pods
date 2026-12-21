import { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { CUISINES, ORDERING_SLOTS } from '../data/seedData';
import { CuisineType, OrderingSlot } from '../types';
import { usePods } from '../context/PodsContext';
import { FoodImage } from '../components/FoodImage';
import { PodCard } from '../components/PodCard';
import { SmartMatchPanel } from '../components/SmartMatchPanel';

const HERO_IMAGE = '/src/assets/images/hero_campus_feast_1797873072444.jpg';

export function DiscoverScreen() {
  const { pods, restaurants, activeUser, profiles, setActiveUser, navigate } = usePods();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState<'All' | CuisineType>('All');
  const [selectedSlot, setSelectedSlot] = useState<'All' | OrderingSlot>('All');
  const [maxBudget, setMaxBudget] = useState<number>(0); // 0 = Any
  const [onlyOpen, setOnlyOpen] = useState<boolean>(false);

  const hasFilters =
    searchQuery.trim() !== '' ||
    selectedCuisine !== 'All' ||
    selectedSlot !== 'All' ||
    maxBudget > 0 ||
    onlyOpen;

  const filteredPods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return pods.filter((pod) => {
      if (onlyOpen && (pod.status === 'closed' || pod.isLocked || pod.members.length >= pod.maxMembers)) {
        return false;
      }
      if (selectedCuisine !== 'All' && pod.cuisine !== selectedCuisine) {
        return false;
      }
      if (selectedSlot !== 'All' && pod.orderingSlot !== selectedSlot) {
        return false;
      }
      if (maxBudget > 0 && pod.budgetPerPerson > maxBudget) {
        return false;
      }
      if (q) {
        const rest = restaurants.find((r) => r.id === pod.restaurantId);
        const host = pod.members.find((m) => m.id === pod.hostId);
        const haystack = [
          pod.title,
          pod.cuisine,
          pod.pickupLocation,
          pod.orderingSlot,
          rest?.name ?? '',
          host?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [maxBudget, onlyOpen, pods, restaurants, searchQuery, selectedCuisine, selectedSlot]);

  const openPodCount = pods.filter((p) => p.status === 'open').length;
  const joinableSpots = pods
    .filter((p) => p.status === 'open')
    .reduce((sum, p) => sum + Math.max(0, p.maxMembers - p.members.length), 0);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCuisine('All');
    setSelectedSlot('All');
    setMaxBudget(0);
    setOnlyOpen(false);
  };

  return (
    <div className="animate-panel space-y-10">
      {/* Hero Split */}
      <section className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="flex flex-col justify-between lg:col-span-6 lg:py-3">
          <div>
            <p className="text-sm font-medium text-[#C25A06]">
              Adamas University, Barasat <span aria-hidden="true">·</span> West Bengal
            </p>
            <h1 className="mt-3 max-w-xl text-balance text-[clamp(2rem,4vw,3.15rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#1C1917]">
              Pool your campus cravings. Split delivery, not taste.
            </h1>
            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-[#57534E]">
              Join fellow students ordering from the same restaurant around your hostel or block. Share delivery charges, hit group coupon thresholds, and track every rupee transparently.
            </p>
          </div>

          <div className="mt-7 space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('create')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#FC8019] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
              >
                <Plus className="h-4 w-4" />
                Start a Campus Pod
              </button>
              <button
                type="button"
                onClick={() => navigate('restaurants')}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-[#1C1917] transition-colors hover:border-stone-400 hover:bg-stone-50"
              >
                Browse Demo Menus
                <ArrowRight className="h-4 w-4 text-[#57534E]" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
              <span>Demo student:</span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-[#F7F4EE] p-1">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveUser(p.id)}
                    className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      p.id === activeUser.id
                        ? 'bg-white text-[#1C1917] shadow-sm'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-64 overflow-hidden rounded-2xl border border-stone-200/80 bg-[#F7F4EE] sm:h-80 lg:h-full lg:min-h-[340px]">
            <FoodImage
              src={HERO_IMAGE}
              alt="Indian university students sharing biryani, masala dosa, momos, kathi rolls, and cold coffee at a sunlit table"
              title="Campus Shared Table"
              subtitle="Biryani · Momos · Dosa · Rolls · Cold Coffee"
              className="h-full w-full"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
              aria-hidden="true"
            />
            <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4 text-white">
              <div>
                <p className="text-xs font-medium text-white/80">Tonight&apos;s popular pool</p>
                <p className="mt-0.5 text-base font-bold">Kolkata Dum Biryani &amp; Momos</p>
              </div>
              <p className="shrink-0 text-right text-xs tabular-nums text-white/90">
                Typical split <strong className="block text-sm font-bold text-white">₹9–₹15 delivery</strong>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column metric strip */}
      <section className="grid grid-cols-2 gap-4 border-y border-stone-200/80 py-5 sm:grid-cols-4 sm:gap-6">
        <div>
          <p className="text-xs font-medium text-[#78716C]">Open pods now</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">{openPodCount}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#78716C]">Spots available</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">{joinableSpots}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#78716C]">Demo restaurants</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">{restaurants.length}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#78716C]">Pickup zones</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">7 campus gates</p>
        </div>
      </section>

      {/* Natural-language Smart Match */}
      <SmartMatchPanel />

      {/* Search & Filters */}
      <section className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#1C1917]">Discover Open Pods</h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Filter by cuisine, budget per student, ordering window, or hostel pickup spot.
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pod, hostel, dish, or host..."
              aria-label="Search pods"
              className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-10 pr-9 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#78716C] hover:text-[#1C1917]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Interactive Cuisine Tabs */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...CUISINES] as const).map((cuisine) => {
            const active = selectedCuisine === cuisine;
            return (
              <button
                key={cuisine}
                type="button"
                onClick={() => setSelectedCuisine(cuisine)}
                className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#1C1917] text-white'
                    : 'bg-[#F7F4EE] text-[#57534E] hover:bg-stone-200/80 hover:text-[#1C1917]'
                }`}
              >
                {cuisine}
              </button>
            );
          })}
        </div>

        {/* Secondary Filter Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200/80 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </span>

            <select
              aria-label="Filter by ordering time"
              value={selectedSlot}
              onChange={(e) => setSelectedSlot(e.target.value as 'All' | OrderingSlot)}
              className="rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              <option value="All">Any ordering time</option>
              {ORDERING_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by max budget"
              value={maxBudget}
              onChange={(e) => setMaxBudget(Number(e.target.value))}
              className="rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-1.5 text-xs font-medium text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              <option value={0}>Any budget</option>
              <option value={140}>Under ₹140 / person</option>
              <option value={160}>Under ₹160 / person</option>
              <option value={200}>Under ₹200 / person</option>
              <option value={250}>Under ₹250 / person</option>
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#57534E]">
              <input
                type="checkbox"
                checked={onlyOpen}
                onChange={(e) => setOnlyOpen(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-[#FC8019]"
              />
              Open &amp; joinable only
            </label>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#78716C]">
            <span className="tabular-nums">
              Showing <strong className="font-semibold text-[#1C1917]">{filteredPods.length}</strong> of {pods.length} pods
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="whitespace-nowrap font-semibold text-[#C25A06] hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Pods Grid */}
        {filteredPods.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPods.map((pod) => (
              <PodCard key={pod.id} pod={pod} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-16 text-center">
            <p className="text-base font-semibold text-[#1C1917]">No pods match those filters</p>
            <p className="mt-1.5 max-w-md text-sm text-[#57534E]">
              Try widening your budget or ordering time, or start a fresh pod for your hostel or department.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
              >
                Clear all filters
              </button>
              <button
                type="button"
                onClick={() => navigate('create')}
                className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E56F0C]"
              >
                Create a Pod
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
