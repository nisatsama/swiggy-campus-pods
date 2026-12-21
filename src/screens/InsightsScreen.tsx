import { useMemo, useState } from 'react';
import {
  CUISINES,
  ILLUSTRATIVE_PICKUP_DEMAND,
  ILLUSTRATIVE_SLOT_SPLIT,
  ILLUSTRATIVE_WEEKLY_PILOT,
  ORDERING_SLOTS,
} from '../data/seedData';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';

type ViewMode = 'live' | 'pilot';

export function InsightsScreen() {
  const { pods, restaurants, receipts } = usePods();
  const [hoveredWeek, setHoveredWeek] = useState<string | null>(
    ILLUSTRATIVE_WEEKLY_PILOT[ILLUSTRATIVE_WEEKLY_PILOT.length - 1].week
  );
  const [slotMode, setSlotMode] = useState<ViewMode>('live');
  const [pickupMode, setPickupMode] = useState<ViewMode>('live');

  const liveMetrics = useMemo(() => {
    let totalOrdersValue = 0;
    let totalSoloValue = 0;
    let totalSavings = 0;
    let totalSeatsFilled = 0;
    let totalIndividualOrders = 0;
    let openPods = 0;
    let fullPods = 0;
    let closedPods = 0;
    let lockedPods = 0;

    const cuisineMap = new Map<string, { count: number; members: number; value: number }>();
    for (const c of CUISINES) {
      cuisineMap.set(c, { count: 0, members: 0, value: 0 });
    }

    const slotMap = new Map<string, number>();
    for (const s of ORDERING_SLOTS) {
      slotMap.set(s, 0);
    }

    const pickupMap = new Map<string, { pods: number; members: number }>();

    for (const pod of pods) {
      const rest = restaurants.find((r) => r.id === pod.restaurantId);
      let podValue = 0;
      if (rest) {
        const b = calculatePodBreakdown(pod, rest);
        podValue = b.grandTotal;
        totalOrdersValue += b.grandTotal;
        totalSoloValue += b.soloTotalIfIndividual;
        totalSavings += b.totalGroupSavings;
        totalIndividualOrders += b.orderingMembersCount;
      }

      totalSeatsFilled += pod.members.length;
      if (pod.isLocked) lockedPods += 1;
      if (pod.status === 'closed') {
        closedPods += 1;
      } else if (pod.members.length >= pod.maxMembers) {
        fullPods += 1;
      } else {
        openPods += 1;
      }

      const cEntry = cuisineMap.get(pod.cuisine) ?? { count: 0, members: 0, value: 0 };
      cEntry.count += 1;
      cEntry.members += pod.members.length;
      cEntry.value += podValue;
      cuisineMap.set(pod.cuisine, cEntry);

      slotMap.set(pod.orderingSlot, (slotMap.get(pod.orderingSlot) ?? 0) + 1);

      const pEntry = pickupMap.get(pod.pickupLocation) ?? { pods: 0, members: 0 };
      pEntry.pods += 1;
      pEntry.members += pod.members.length;
      pickupMap.set(pod.pickupLocation, pEntry);
    }

    const cuisineRows = Array.from(cuisineMap.entries())
      .map(([cuisine, stats]) => ({
        cuisine,
        ...stats,
        pct: pods.length > 0 ? Math.round((stats.count / pods.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.value - a.value);

    const slotRows = ORDERING_SLOTS.map((slot) => {
      const count = slotMap.get(slot) ?? 0;
      return {
        slot,
        count,
        pct: pods.length > 0 ? Math.round((count / pods.length) * 100) : 0,
      };
    });

    const pickupRows = Array.from(pickupMap.entries())
      .map(([location, stats]) => ({
        location,
        ...stats,
        pct: pods.length > 0 ? Math.round((stats.pods / pods.length) * 100) : 0,
      }))
      .sort((a, b) => b.pods - a.pods || b.members - a.members);

    const runReductionPct =
      totalIndividualOrders > 0 && pods.length < totalIndividualOrders
        ? Math.round(((totalIndividualOrders - pods.length) / totalIndividualOrders) * 100)
        : 0;

    return {
      totalOrdersValue,
      totalSoloValue,
      totalSavings,
      totalSeatsFilled,
      totalIndividualOrders,
      runReductionPct,
      openPods,
      fullPods,
      closedPods,
      lockedPods,
      avgPodSize: pods.length > 0 ? totalSeatsFilled / pods.length : 0,
      cuisineRows,
      slotRows,
      pickupRows,
    };
  }, [pods, restaurants]);

  const maxWeeklyOrders = Math.max(...ILLUSTRATIVE_WEEKLY_PILOT.map((w) => w.orders));
  const maxCuisineCount = Math.max(1, ...liveMetrics.cuisineRows.map((c) => c.count));
  const activeWeekData =
    ILLUSTRATIVE_WEEKLY_PILOT.find((w) => w.week === hoveredWeek) ??
    ILLUSTRATIVE_WEEKLY_PILOT[ILLUSTRATIVE_WEEKLY_PILOT.length - 1];

  const completionPct =
    pods.length > 0 ? Math.round(((liveMetrics.lockedPods + liveMetrics.closedPods) / pods.length) * 100) : 0;

  return (
    <div className="animate-panel space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#C25A06]">
          Live browser session data + illustrative pilot projections (simulated) · Adamas University, Barasat
        </p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
          Campus Insights
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
          Separates actual counts from your current demo session from hypothetical 6-week campus pilot scenarios. Simulated figures are illustrative only and do not represent measured campus research or live Swiggy data.
        </p>
      </div>

      {/* Top KPI Row */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Live session pods</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">{pods.length}</p>
          <p className="mt-1 text-[11px] tabular-nums text-[#78716C]">
            Avg {liveMetrics.avgPodSize.toFixed(1)} students / pod
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Simulated receipts saved</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">{receipts.length}</p>
          <p className="mt-1 text-[11px] tabular-nums text-[#78716C]">
            {liveMetrics.lockedPods} locked · {liveMetrics.closedPods} closed pod{liveMetrics.closedPods === 1 ? '' : 's'}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FC8019]/30 bg-[#FFF3E8] p-5">
          <p className="text-xs font-medium text-[#9A4603]">Session savings simulated</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#C25A06]">
            {formatINR(liveMetrics.totalSavings)}
          </p>
          <p className="mt-1 text-[11px] tabular-nums text-[#9A4603]">
            Across {formatINR(liveMetrics.totalOrdersValue)} demo cart value
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Illustrative 6-wk orders</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">593</p>
          <p className="mt-1 text-[11px] text-[#78716C]">Simulated pilot scenario (avg ₹36 saved)</p>
        </div>
      </section>

      {/* Live Cuisine Breakdown + Pod Creation & Completion Patterns */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">Popular Cuisine Categories</h2>
              <p className="mt-0.5 text-xs text-[#78716C]">
                Live session breakdown across your active and closed demo pods.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-[#1B8A5A]">Live session data</span>
          </div>

          {pods.length > 0 ? (
            <div className="mt-5 space-y-4">
              {liveMetrics.cuisineRows.map((row) => {
                const widthPct = row.count > 0 ? Math.max(8, Math.round((row.count / maxCuisineCount) * 100)) : 0;
                return (
                  <div key={row.cuisine} className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1C1917]">{row.cuisine}</span>
                      <span className="tabular-nums text-[#57534E]">
                        {row.count} pod{row.count === 1 ? '' : 's'} ({row.pct}%) · {row.members} student{row.members === 1 ? '' : 's'} · {formatINR(row.value)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F7F4EE]">
                      <div
                        className="h-full rounded-full bg-[#FC8019] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-stone-200 p-8 text-center text-xs text-[#78716C]">
              Create a pod to populate the live cuisine breakdown.
            </div>
          )}
        </section>

        {/* Pod Lifecycle + Potential Demand Aggregation */}
        <section className="flex flex-col justify-between gap-5 rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#1C1917]">Pod Completion Patterns</h2>
              <span className="text-[11px] font-semibold text-[#1B8A5A]">Live session data</span>
            </div>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Status distribution of pods created in this browser session.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 tabular-nums">
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-3">
                <p className="text-[11px] text-[#78716C]">Open &amp; joinable</p>
                <p className="mt-0.5 text-xl font-bold text-[#1B8A5A]">{liveMetrics.openPods}</p>
              </div>
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-3">
                <p className="text-[11px] text-[#78716C]">Full capacity</p>
                <p className="mt-0.5 text-xl font-bold text-[#B45309]">{liveMetrics.fullPods}</p>
              </div>
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-3">
                <p className="text-[11px] text-[#78716C]">Simulated locked</p>
                <p className="mt-0.5 text-xl font-bold text-[#1C1917]">{liveMetrics.lockedPods}</p>
              </div>
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-3">
                <p className="text-[11px] text-[#78716C]">Closed pods</p>
                <p className="mt-0.5 text-xl font-bold text-[#57534E]">{liveMetrics.closedPods}</p>
              </div>
            </div>
            <p className="mt-3 text-[11px] text-[#78716C] tabular-nums">
              Session locked/closed rate: <strong className="text-[#1C1917]">{completionPct}%</strong> · {receipts.length} total demo receipt{receipts.length === 1 ? '' : 's'} archived.
            </p>
          </div>

          <div className="rounded-xl border border-[#FC8019]/30 bg-[#FFF3E8]/65 p-4">
            <h3 className="text-xs font-bold text-[#9A4603]">Potential Demand Aggregation</h3>
            <p className="mt-1 text-xs leading-relaxed text-[#7C3A06] tabular-nums">
              {liveMetrics.totalIndividualOrders > 0 ? (
                <>
                  <strong>{liveMetrics.totalIndividualOrders} individual student orders</strong> consolidated into{' '}
                  <strong>{pods.length} shared pod{pods.length === 1 ? '' : 's'}</strong>
                  {liveMetrics.runReductionPct > 0 ? ` (${liveMetrics.runReductionPct}% fewer separate delivery runs)` : ''}, reducing combined spend from{' '}
                  <strong>{formatINR(liveMetrics.totalSoloValue)}</strong> to{' '}
                  <strong>{formatINR(liveMetrics.totalOrdersValue)}</strong>.
                </>
              ) : (
                'Add items to pods to simulate how separate orders consolidate into shared deliveries.'
              )}
            </p>
          </div>
        </section>
      </div>

      {/* Main Pilot Chart + Ordering Time Windows */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekly Pooled Orders Bar Chart */}
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">Weekly Pooled Orders</h2>
              <p className="mt-0.5 text-xs text-[#78716C]">
                Illustrative pilot projection (simulated) · Hover or tap a week to inspect assumptions.
              </p>
            </div>
            <div className="rounded-xl bg-[#F7F4EE] px-3 py-2 text-right text-xs tabular-nums">
              <p className="font-bold text-[#1C1917]">
                {activeWeekData.week}: {activeWeekData.orders} orders
              </p>
              <p className="text-[#57534E]">
                {activeWeekData.activeStudents} students · ₹{activeWeekData.avgSaved} avg saved
              </p>
            </div>
          </div>

          <div className="mt-7 grid h-56 grid-cols-6 items-end gap-3 border-b border-stone-200 pb-2 sm:gap-5">
            {ILLUSTRATIVE_WEEKLY_PILOT.map((item) => {
              const heightPct = Math.round((item.orders / maxWeeklyOrders) * 100);
              const isSelected = activeWeekData.week === item.week;
              return (
                <button
                  key={item.week}
                  type="button"
                  onMouseEnter={() => setHoveredWeek(item.week)}
                  onFocus={() => setHoveredWeek(item.week)}
                  onClick={() => setHoveredWeek(item.week)}
                  className="group flex h-full flex-col items-center justify-end focus:outline-none"
                  aria-label={`${item.week}: ${item.orders} illustrative orders`}
                >
                  <span className="mb-1.5 text-[11px] font-semibold tabular-nums text-[#57534E]">
                    {item.orders}
                  </span>
                  <div
                    className={`w-full max-w-[48px] rounded-t-lg transition-all duration-200 ${
                      isSelected ? 'bg-[#FC8019]' : 'bg-[#FDE2C8] group-hover:bg-[#FC8019]/80'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-2 grid grid-cols-6 gap-3 text-center text-xs font-medium text-[#78716C] sm:gap-5">
            {ILLUSTRATIVE_WEEKLY_PILOT.map((item) => (
              <span
                key={item.week}
                className={activeWeekData.week === item.week ? 'font-bold text-[#1C1917]' : ''}
              >
                {item.week}
              </span>
            ))}
          </div>
        </section>

        {/* Ordering Time Windows */}
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">Ordering Time Windows</h2>
              <p className="mt-0.5 text-xs text-[#78716C]">
                {slotMode === 'live'
                  ? 'Live session pod count by slot.'
                  : 'Illustrative pilot slot share (simulated).'}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-[#F7F4EE] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setSlotMode('live')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  slotMode === 'live' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setSlotMode('pilot')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  slotMode === 'pilot' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
                }`}
              >
                Pilot (sim)
              </button>
            </div>
          </div>

          <div className="mt-6 space-y-5">
            {slotMode === 'live'
              ? liveMetrics.slotRows.map((row) => (
                  <div key={row.slot}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1C1917]">{row.slot}</span>
                      <span className="tabular-nums text-[#57534E]">
                        {row.count} pod{row.count === 1 ? '' : 's'} ({row.pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-[#FC8019]"
                        style={{ width: `${Math.min(100, row.pct)}%` }}
                      />
                    </div>
                  </div>
                ))
              : ILLUSTRATIVE_SLOT_SPLIT.map((row) => (
                  <div key={row.slot}>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#1C1917]">{row.slot}</span>
                      <span className="tabular-nums text-[#57534E]">
                        {row.share}% · {row.orders} orders (sim)
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full bg-[#1C1917]"
                        style={{ width: `${row.share * 2.6}%`, maxWidth: '100%' }}
                      />
                    </div>
                  </div>
                ))}
          </div>
        </section>
      </div>

      {/* Bottom Row: Pickup Location Preferences + Solo vs Group Economics */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">Pickup Location Preferences</h2>
              <p className="mt-0.5 text-xs text-[#78716C]">
                {pickupMode === 'live'
                  ? 'Live session pods by Adamas pickup gate.'
                  : 'Illustrative pilot drop demand (simulated).'}
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-[#F7F4EE] p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setPickupMode('live')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  pickupMode === 'live' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
                }`}
              >
                Live
              </button>
              <button
                type="button"
                onClick={() => setPickupMode('pilot')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  pickupMode === 'pilot' ? 'bg-white text-[#1C1917] shadow-sm' : 'text-[#57534E]'
                }`}
              >
                Pilot (sim)
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {pickupMode === 'live' ? (
              liveMetrics.pickupRows.length > 0 ? (
                liveMetrics.pickupRows.map((spot) => (
                  <div key={spot.location} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1C1917]">{spot.location}</span>
                      <span className="tabular-nums text-[#57534E]">
                        {spot.pods} pod{spot.pods === 1 ? '' : 's'} · {spot.members} students ({spot.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F4EE]">
                      <div
                        className="h-full rounded-full bg-[#1C1917]"
                        style={{ width: `${Math.min(100, spot.pct * 2.5)}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-[#78716C]">No pickup data in current session yet.</p>
              )
            ) : (
              ILLUSTRATIVE_PICKUP_DEMAND.map((spot) => (
                <div key={spot.location} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1C1917]">{spot.location}</span>
                    <span className="tabular-nums text-[#57534E]">
                      {spot.orders} orders ({spot.pct}%, sim)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F4EE]">
                    <div
                      className="h-full rounded-full bg-[#FC8019]"
                      style={{ width: `${Math.min(100, spot.pct * 3.4)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white lg:col-span-6">
          <div className="border-b border-stone-100 px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-[#1C1917]">Solo vs Group Economics (Demo)</h2>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Comparison of solo delivery cost vs a 4-student pod at each fictional demo kitchen.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F7F4EE]/70 font-semibold text-[#57534E]">
                <tr>
                  <th className="px-5 py-3">Kitchen</th>
                  <th className="px-4 py-3 text-right">Solo Fee</th>
                  <th className="px-4 py-3 text-right">4-Pod / Person</th>
                  <th className="px-5 py-3 text-right">Free Delivery At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {restaurants.map((rest) => {
                  const perPerson = Math.ceil(rest.deliveryFee / 4);
                  return (
                    <tr key={rest.id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-[#1C1917]">{rest.name}</p>
                        <p className="text-[11px] text-[#78716C]">{rest.cuisine}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-[#57534E]">
                        {formatINR(rest.deliveryFee)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#1B8A5A]">
                        {formatINR(perPerson)}
                      </td>
                      <td className="px-5 py-3 text-right text-[#57534E]">
                        {formatINR(rest.freeDeliveryThreshold)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
