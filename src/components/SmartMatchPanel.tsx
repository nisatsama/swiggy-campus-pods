import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Info,
  Loader2,
  MapPin,
  RotateCcw,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import { ORDERING_SLOTS, PICKUP_LOCATIONS } from '../data/seedData';
import type { OrderingSlot, SmartMatchItem, SmartMatchRequest, SmartMatchResponse } from '../types';
import { usePods } from '../context/PodsContext';
import { formatINR } from '../utils/calculations';

const EXAMPLE_PROMPTS: Array<{
  label: string;
  query: string;
  budget?: string;
  groupSize?: number;
  desiredTime?: OrderingSlot | 'Any';
  pickupLocation?: string;
}> = [
  {
    label: 'Veg dinner under ₹160',
    query: 'Vegetarian dinner under ₹160 near Hostel Block A',
    budget: '160',
    groupSize: 1,
    desiredTime: 'Dinner',
    pickupLocation: 'Hostel Block A Reception',
  },
  {
    label: 'Group momos for 2',
    query: 'Spicy momos or rolls to share with 2 students in the evening',
    budget: '180',
    groupSize: 2,
    desiredTime: 'Evening',
    pickupLocation: 'Any',
  },
  {
    label: 'Late-night chai & snacks',
    query: 'Affordable cold coffee, chai or snacks for late night study',
    budget: '140',
    groupSize: 1,
    desiredTime: 'Late Night',
    pickupLocation: 'Any',
  },
  {
    label: 'Biryani feast pool',
    query: 'Kolkata chicken biryani pod under ₹220',
    budget: '220',
    groupSize: 1,
    desiredTime: 'Dinner',
    pickupLocation: 'Any',
  },
];

function MatchCard({
  item,
  onOpenPod,
  onOpenMenu,
}: {
  item: SmartMatchItem;
  onOpenPod: (podId: string) => void;
  onOpenMenu: (restaurantId: string) => void;
}) {
  const isPod = item.type === 'pod';

  return (
    <article className="flex flex-col justify-between rounded-xl border border-stone-200/80 bg-[#FFFDF9] p-4 transition-colors hover:border-stone-300">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#78716C]">
              <span className="inline-flex items-center gap-1 text-[#C25A06]">
                {isPod ? <Users className="h-3.5 w-3.5" /> : <Store className="h-3.5 w-3.5" />}
                {isPod ? 'Open Pod' : 'Restaurant'}
              </span>
              {item.availableSpots !== undefined && (
                <span>· {item.availableSpots} spot{item.availableSpots === 1 ? '' : 's'} left</span>
              )}
            </div>
            <h4 className="mt-1 truncate text-[15px] font-bold text-[#1C1917]">{item.title}</h4>
            <p className="text-xs text-[#57534E]">{item.subtitle}</p>
          </div>

          <div className="shrink-0 rounded-lg bg-[#FFF3E8] px-2.5 py-1 text-right">
            <p className="text-xs font-bold tabular-nums text-[#C25A06]">{item.score}/100</p>
            <p className="text-[11px] text-[#78716C]">match</p>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-[#44403C]">{item.explanation}</p>

        {isPod && (item.pickupLocation || item.cutoffTime) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
            {item.pickupLocation && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                {item.pickupLocation}
              </span>
            )}
            {item.cutoffTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-[#78716C]" />
                Cutoff {item.cutoffTime}
              </span>
            )}
          </div>
        )}

        {item.relevantDishes.length > 0 && (
          <div className="rounded-lg bg-[#F7F4EE]/80 px-3 py-2">
            <p className="text-[11px] font-semibold text-[#57534E]">Verified menu matches</p>
            <ul className="mt-1.5 space-y-1">
              {item.relevantDishes.map((dish) => (
                <li key={dish.id} className="flex items-center justify-between gap-2 text-xs text-[#1C1917]">
                  <span className="truncate">{dish.name}</span>
                  <span className="shrink-0 tabular-nums text-[#57534E]">
                    {dish.price !== null ? formatINR(dish.price) : 'Price unavailable'}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {item.limitations.length > 0 && (
          <p className="flex items-start gap-1.5 text-[11px] leading-snug text-[#78716C]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{item.limitations.join(' ')}</span>
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-stone-200/70 pt-3">
        <div className="text-xs text-[#57534E]">
          {item.estimatedCostPerPerson !== null ? (
            <span className="tabular-nums">
              Est. <strong className="font-semibold text-[#1C1917]">~{formatINR(item.estimatedCostPerPerson)}</strong> / person
            </span>
          ) : (
            <span className="text-[#78716C]">Cost estimate unavailable</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => (isPod ? onOpenPod(item.id) : onOpenMenu(item.restaurantId))}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#332E2B]"
        >
          {isPod ? 'Open Pod' : 'View Menu'}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
}

export function SmartMatchPanel() {
  const { pods, activeUser, navigate } = usePods();
  const [query, setQuery] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [groupSize, setGroupSize] = useState<number>(1);
  const [desiredTime, setDesiredTime] = useState<OrderingSlot | 'Any'>('Any');
  const [pickupLocation, setPickupLocation] = useState<string>('Any');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SmartMatchResponse | null>(null);

  const runMatch = async (override?: {
    query: string;
    budget?: string;
    groupSize?: number;
    desiredTime?: OrderingSlot | 'Any';
    pickupLocation?: string;
  }) => {
    const targetQuery = (override?.query ?? query).trim();
    const targetBudget = override?.budget !== undefined ? override.budget : budgetInput;
    const targetGroupSize = override?.groupSize ?? groupSize;
    const targetTime = override?.desiredTime ?? desiredTime;
    const targetPickup = override?.pickupLocation ?? pickupLocation;

    if (targetQuery.length < 3) {
      setError('Enter a short craving or meal request (at least 3 characters).');
      return;
    }

    const parsedBudget = targetBudget.trim() ? Number(targetBudget) : undefined;
    if (
      parsedBudget !== undefined &&
      (!Number.isFinite(parsedBudget) || parsedBudget < 20 || parsedBudget > 5000)
    ) {
      setError('Budget per person must be between ₹20 and ₹5,000.');
      return;
    }

    setLoading(true);
    setError(null);

    const payload: SmartMatchRequest = {
      query: targetQuery,
      ...(parsedBudget !== undefined ? { budgetPerPerson: Math.round(parsedBudget) } : {}),
      desiredTime: targetTime,
      groupSize: targetGroupSize,
      ...(targetPickup !== 'Any' ? { pickupLocation: targetPickup } : {}),
      currentUserId: activeUser.id,
      pods,
    };

    try {
      const response = await fetch('/api/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as SmartMatchResponse & { error?: string };
      if (!response.ok || !data.success) {
        setResult(null);
        setError(data.error || 'Could not complete Smart Match right now.');
        return;
      }

      setResult(data);
    } catch {
      setResult(null);
      setError('Unable to reach the Smart Match service. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runMatch();
  };

  const handleExampleClick = (preset: (typeof EXAMPLE_PROMPTS)[number]) => {
    const nextBudget = preset.budget ?? '';
    const nextGroupSize = preset.groupSize ?? 1;
    const nextTime = preset.desiredTime ?? 'Any';
    const nextPickup = preset.pickupLocation ?? 'Any';

    setQuery(preset.query);
    setBudgetInput(nextBudget);
    setGroupSize(nextGroupSize);
    setDesiredTime(nextTime);
    setPickupLocation(nextPickup);

    void runMatch({
      query: preset.query,
      budget: nextBudget,
      groupSize: nextGroupSize,
      desiredTime: nextTime,
      pickupLocation: nextPickup,
    });
  };

  const handleReset = () => {
    setQuery('');
    setBudgetInput('');
    setGroupSize(1);
    setDesiredTime('Any');
    setPickupLocation('Any');
    setResult(null);
    setError(null);
  };

  const hasContent =
    query.trim() !== '' ||
    budgetInput.trim() !== '' ||
    groupSize !== 1 ||
    desiredTime !== 'Any' ||
    pickupLocation !== 'Any' ||
    result !== null ||
    error !== null;

  return (
    <section
      aria-label="Smart Match recommendations"
      className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3E8] text-[#FC8019]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#1C1917]">Smart Match</h2>
            <p className="mt-0.5 text-sm text-[#57534E]">
              Describe your craving, budget, and group size to find open pods or matching restaurants.
            </p>
          </div>
        </div>

        {hasContent && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#78716C] transition-colors hover:bg-stone-100 hover:text-[#1C1917]"
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={400}
            placeholder="e.g. Veg dinner under ₹160 near Hostel Block A for 2 students"
            aria-label="Describe what you want to eat"
            className="flex-1 rounded-xl border border-stone-200 bg-[#FFFDF9] px-4 py-3 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#FC8019] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Matching...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Smart Match
              </>
            )}
          </button>
        </div>

        {/* Example prompt suggestions */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#78716C]">Try:</span>
          {EXAMPLE_PROMPTS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={loading}
              onClick={() => handleExampleClick(preset)}
              className="rounded-lg border border-stone-200 bg-[#F7F4EE]/70 px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#FC8019]/50 hover:bg-[#FFF3E8] hover:text-[#1C1917] disabled:opacity-60"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Optional structured constraints */}
        <div className="grid grid-cols-2 gap-3 border-t border-stone-100 pt-3.5 sm:grid-cols-4">
          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#57534E]">Max budget (₹)</span>
            <input
              type="number"
              min={20}
              max={5000}
              step={10}
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none"
            />
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#57534E]">Group size</span>
            <select
              value={groupSize}
              onChange={(e) => setGroupSize(Number(e.target.value))}
              className="w-full rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'student' : 'students'}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#57534E]">Ordering time</span>
            <select
              value={desiredTime}
              onChange={(e) => setDesiredTime(e.target.value as OrderingSlot | 'Any')}
              className="w-full rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              <option value="Any">Any time</option>
              {ORDERING_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs">
            <span className="font-medium text-[#57534E]">Pickup spot</span>
            <select
              value={pickupLocation}
              onChange={(e) => setPickupLocation(e.target.value)}
              className="w-full rounded-lg border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917] focus:border-[#FC8019] focus:outline-none"
            >
              <option value="Any">Any campus spot</option>
              {PICKUP_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </label>
        </div>
      </form>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-900"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void runMatch()}
            disabled={loading || query.trim().length < 3}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 font-semibold text-red-800 hover:bg-red-50 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Results State */}
      {result && !loading && (
        <div className="mt-5 space-y-4 border-t border-stone-200/80 pt-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold">
                <span className={result.engine === 'gemini' ? 'text-[#C25A06]' : 'text-[#57534E]'}>
                  {result.engine === 'gemini' ? 'AI-Matched · Gemini' : 'Rule-Based Fallback'}
                </span>
                <span className="text-stone-300" aria-hidden="true">·</span>
                <span className="text-[#57534E]">
                  {result.catalogSource === 'mcp' ? 'Live Swiggy Data' : 'Demo Catalogue'}
                </span>
              </div>
              <p className="text-sm text-[#1C1917]">{result.summary}</p>
            </div>
            <p className="shrink-0 text-xs tabular-nums text-[#78716C]">
              Checked {result.meta.eligiblePods} open pod{result.meta.eligiblePods === 1 ? '' : 's'},{' '}
              {result.meta.eligibleRestaurants} open restaurant{result.meta.eligibleRestaurants === 1 ? '' : 's'}
            </p>
          </div>

          {result.notice && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>{result.notice}</span>
            </div>
          )}

          {result.matches.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {result.matches.map((item) => (
                <MatchCard
                  key={`${item.type}-${item.id}`}
                  item={item}
                  onOpenPod={(podId) => navigate('pod-detail', { podId })}
                  onOpenMenu={(restaurantId) => navigate('menu', { restaurantId })}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-stone-300 bg-[#FFFDF9] px-5 py-8 text-center">
              <p className="text-sm font-semibold text-[#1C1917]">No matching pods or restaurants found</p>
              <p className="mt-1 text-xs text-[#57534E]">
                Try raising your budget, reducing group size, or describing a broader cuisine.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
