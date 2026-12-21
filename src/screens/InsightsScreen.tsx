import { useMemo, useState } from 'react';
import {
  ILLUSTRATIVE_PICKUP_DEMAND,
  ILLUSTRATIVE_SLOT_SPLIT,
  ILLUSTRATIVE_WEEKLY_PILOT,
} from '../data/seedData';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';

export function InsightsScreen() {
  const { pods, restaurants } = usePods();
  const [hoveredWeek, setHoveredWeek] = useState<string | null>(
    ILLUSTRATIVE_WEEKLY_PILOT[ILLUSTRATIVE_WEEKLY_PILOT.length - 1].week
  );

  const liveMetrics = useMemo(() => {
    let totalOrdersValue = 0;
    let totalSavings = 0;
    let totalSeatsFilled = 0;
    const cuisineCounts = new Map<string, number>();

    for (const pod of pods) {
      const rest = restaurants.find((r) => r.id === pod.restaurantId);
      if (rest) {
        const b = calculatePodBreakdown(pod, rest);
        totalOrdersValue += b.grandTotal;
        totalSavings += b.totalGroupSavings;
      }
      totalSeatsFilled += pod.members.length;
      cuisineCounts.set(pod.cuisine, (cuisineCounts.get(pod.cuisine) ?? 0) + 1);
    }

    return {
      totalOrdersValue,
      totalSavings,
      totalSeatsFilled,
      avgPodSize: pods.length > 0 ? totalSeatsFilled / pods.length : 0,
      cuisineRows: Array.from(cuisineCounts.entries())
        .map(([cuisine, count]) => ({ cuisine, count }))
        .sort((a, b) => b.count - a.count),
    };
  }, [pods, restaurants]);

  const maxWeeklyOrders = Math.max(...ILLUSTRATIVE_WEEKLY_PILOT.map((w) => w.orders));
  const activeWeekData =
    ILLUSTRATIVE_WEEKLY_PILOT.find((w) => w.week === hoveredWeek) ??
    ILLUSTRATIVE_WEEKLY_PILOT[ILLUSTRATIVE_WEEKLY_PILOT.length - 1];

  return (
    <div className="animate-panel space-y-8">
      <div>
        <p className="text-xs font-semibold text-[#C25A06]">
          Illustrative pilot metrics · Simulated data for Adamas University, Barasat
        </p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
          Campus Insights
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-[#57534E]">
          Hypothetical 6-week campus pilot projections combined with live totals from your current browser session. Figures are illustrative only, not actual Swiggy data.
        </p>
      </div>

      {/* Top KPI Row */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Simulated 6-wk pooled orders</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">593</p>
          <p className="mt-1 text-[11px] text-[#1B8A5A]">Illustrative growth: +276% Wk 1→6</p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Avg saved per student</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">₹36</p>
          <p className="mt-1 text-[11px] text-[#78716C]">Delivery + shared coupon (est.)</p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-5">
          <p className="text-xs text-[#78716C]">Live session pods</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-[#1C1917]">{pods.length}</p>
          <p className="mt-1 text-[11px] tabular-nums text-[#78716C]">
            Avg {liveMetrics.avgPodSize.toFixed(1)} students / pod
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
      </section>

      {/* Main Chart Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekly Pooled Orders Bar Chart */}
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#1C1917]">Weekly Pooled Orders (Illustrative Pilot)</h2>
              <p className="mt-0.5 text-xs text-[#78716C]">Hover or tap any week to inspect pilot assumptions.</p>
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

        {/* Peak Ordering Windows */}
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-[#1C1917]">Peak Ordering Windows</h2>
          <p className="mt-0.5 text-xs text-[#78716C]">Share of illustrative campus pod volume by slot.</p>

          <div className="mt-6 space-y-5">
            {ILLUSTRATIVE_SLOT_SPLIT.map((row) => (
              <div key={row.slot}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#1C1917]">{row.slot}</span>
                  <span className="tabular-nums text-[#57534E]">
                    {row.share}% · {row.orders} orders
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-[#FC8019]"
                    style={{ width: `${row.share * 2.6}%`, maxWidth: '100%' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Bottom Row: Pickup Demand + Economics Table */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-6">
          <h2 className="text-base font-bold text-[#1C1917]">Top Adamas Pickup Locations</h2>
          <p className="mt-0.5 text-xs text-[#78716C]">Illustrative demand share across campus drop points.</p>

          <div className="mt-5 space-y-4">
            {ILLUSTRATIVE_PICKUP_DEMAND.map((spot) => (
              <div key={spot.location} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C1917]">{spot.location}</span>
                  <span className="tabular-nums text-[#57534E]">
                    {spot.orders} orders ({spot.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F7F4EE]">
                  <div
                    className="h-full rounded-full bg-[#1C1917]"
                    style={{ width: `${Math.min(100, spot.pct * 3.4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white lg:col-span-6">
          <div className="border-b border-stone-100 px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-[#1C1917]">Group Economics Snapshot (Demo)</h2>
            <p className="mt-0.5 text-xs text-[#78716C]">
              Comparison of solo delivery cost vs a 4-student pod at each fictional kitchen.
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
