import { useState } from 'react';
import { ArrowLeft, Check, CheckCircle2, Copy, Lock, RotateCcw, ShoppingBag, Unlock } from 'lucide-react';
import { usePods } from '../context/PodsContext';
import {
  buildSplitSummaryText,
  calculatePodBreakdown,
  formatINR,
} from '../utils/calculations';
import { OrderReceiptCard } from '../components/OrderReceiptCard';

export function SplitBreakdownScreen() {
  const {
    pods,
    selectedPodId,
    activeUser,
    getPodById,
    getRestaurantById,
    setPodSplitMode,
    confirmSimulatedOrder,
    unlockSimulatedOrder,
    resetPodForFreshOrder,
    advanceReceiptStage,
    getReceiptsForPod,
    notify,
    navigate,
  } = usePods();

  const [copied, setCopied] = useState(false);

  const pod =
    getPodById(selectedPodId) ??
    pods.find((p) => p.members.some((m) => m.id === activeUser.id)) ??
    pods[0];

  if (!pod) {
    return (
      <div className="animate-panel rounded-2xl border border-stone-200 bg-white p-12 text-center">
        <p className="text-lg font-bold text-[#1C1917]">No pod selected</p>
        <button
          type="button"
          onClick={() => navigate('discover')}
          className="mt-4 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Browse Pods
        </button>
      </div>
    );
  }

  const restaurant = getRestaurantById(pod.restaurantId);
  if (!restaurant) return null;

  const breakdown = calculatePodBreakdown(pod, restaurant);
  const activeMembers = breakdown.members.filter((m) => m.itemSubtotal > 0);
  const reconciledSum = activeMembers.reduce((sum, m) => sum + m.totalPayable, 0);
  const podReceipts = getReceiptsForPod(pod.id);
  const latestReceipt =
    podReceipts.find((r) => r.referenceId === pod.latestReceiptId) ?? podReceipts[0] ?? null;
  const historicalReceipts = podReceipts.filter(
    (r) => r.referenceId !== latestReceipt?.referenceId
  );
  const minOrderMet = breakdown.groupSubtotal >= restaurant.minOrder;
  const canManageLock = pod.hostId === activeUser.id || pod.lockedById === activeUser.id;

  const handleCopySummary = async () => {
    const text = buildSplitSummaryText(pod, restaurant, breakdown);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      notify('Copied demo split summary to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Clipboard unavailable in this browser context.', 'warning');
    }
  };

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('pod-detail', { podId: pod.id })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {pod.title}
          </button>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
            Bill Split &amp; Contribution Breakdown
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            {restaurant.name} (demo) <span aria-hidden="true">·</span> {pod.pickupLocation} <span aria-hidden="true">·</span> Cutoff {pod.cutoffTime}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleCopySummary}
            disabled={breakdown.totalItems === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#1B8A5A]" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied Summary' : 'Copy Split Summary'}
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('menu', {
                restaurantId: pod.restaurantId,
                cartPodId: pod.id,
              })
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E56F0C]"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {pod.isLocked ? 'View Locked Cart' : 'Edit Shared Cart'}
          </button>
        </div>
      </div>

      {pod.isLocked && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#F7F4EE] px-4 py-3 text-xs text-[#57534E]">
          <p className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#1C1917]" />
            <span>
              <strong className="font-semibold text-[#1C1917]">Simulated order locked</strong>
              {pod.demoOrderSimulatedAt ? ` on ${pod.demoOrderSimulatedAt}` : ''}. Cart edits are frozen to keep this bill split accurate. No real payment was made.
            </span>
          </p>
          {canManageLock && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => unlockSimulatedOrder(pod.id)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-[#C25A06] underline underline-offset-2"
              >
                <Unlock className="h-3.5 w-3.5" />
                Unlock Cart
              </button>
              <button
                type="button"
                onClick={() => resetPodForFreshOrder(pod.id)}
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-[#1C1917] underline underline-offset-2"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Start Fresh Demo Order
              </button>
            </div>
          )}
        </div>
      )}

      {!pod.isLocked && breakdown.totalItems > 0 && !minOrderMet && (
        <div className="rounded-xl border border-amber-200 bg-[#FFF8EB] px-4 py-3 text-xs text-[#78350F]">
          <strong className="font-semibold">Minimum order not yet met:</strong> {restaurant.name} requires at least{' '}
          <strong className="tabular-nums">{formatINR(restaurant.minOrder)}</strong> before this simulated order can be confirmed (add{' '}
          <strong className="tabular-nums">{formatINR(restaurant.minOrder - breakdown.groupSubtotal)}</strong> more).
        </div>
      )}

      {!pod.isLocked && breakdown.totalItems > 0 && minOrderMet && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FC8019]/30 bg-[#FFF3E8]/70 px-5 py-3.5">
          <div>
            <p className="text-sm font-bold text-[#1C1917]">Ready to confirm simulated pod order?</p>
            <p className="text-xs text-[#7C3A06]">
              Generates a unique demo reference ID, freezes this cart snapshot, and starts the simulated preparation tracker. No real payment or Swiggy order is placed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => confirmSimulatedOrder(pod.id)}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#FC8019] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#E56F0C]"
          >
            <CheckCircle2 className="h-4 w-4" />
            Confirm Simulated Order &amp; Receipt
          </button>
        </div>
      )}

      {/* Primary Simulated Order Confirmation Receipt */}
      {latestReceipt && (
        <OrderReceiptCard
          receipt={latestReceipt}
          onAdvanceStage={advanceReceiptStage}
          onNotify={notify}
          isHistorical={!pod.isLocked && pod.latestReceiptId !== latestReceipt.referenceId}
        />
      )}

      {/* Pod switcher + split mode toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200/80 bg-white p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-[#57534E]">Split rule:</span>
          <div className="inline-flex rounded-lg bg-[#F7F4EE] p-1">
            <button
              type="button"
              onClick={() => setPodSplitMode(pod.id, 'equal')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                pod.splitMode === 'equal'
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Equal Delivery Fee
            </button>
            <button
              type="button"
              onClick={() => setPodSplitMode(pod.id, 'proportional')}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                pod.splitMode === 'proportional'
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Proportional by Subtotal
            </button>
          </div>
        </div>

        <p className="text-xs text-[#78716C]">
          Simulation only — no UPI request or real Swiggy payment is triggered.
        </p>
      </div>

      {/* Group Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Group subtotal</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
            {formatINR(breakdown.groupSubtotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Grand total payable</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
            {formatINR(breakdown.grandTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Solo orders combined</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#78716C]">
            {formatINR(breakdown.soloTotalIfIndividual)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FC8019]/30 bg-[#FFF3E8] p-4">
          <p className="text-xs font-medium text-[#9A4603]">Estimated pod savings</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#C25A06]">
            {formatINR(breakdown.totalGroupSavings)}
          </p>
        </div>
      </div>

      {/* Contribution Ledger Table */}
      <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 px-5 py-4">
          <h2 className="text-base font-bold text-[#1C1917]">Individual Contributions</h2>
          <span className="text-xs text-[#78716C] tabular-nums">
            Reconciled check: {formatINR(reconciledSum)} / {formatINR(breakdown.grandTotal)}
          </span>
        </div>

        {activeMembers.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-[#F7F4EE]/70 text-xs font-semibold text-[#57534E]">
                <tr>
                  <th className="px-5 py-3">Member</th>
                  <th className="px-4 py-3 text-right">Items</th>
                  <th className="px-4 py-3 text-right">Subtotal</th>
                  <th className="px-4 py-3 text-right">Delivery</th>
                  <th className="px-4 py-3 text-right">Packaging</th>
                  <th className="px-4 py-3 text-right">Discount</th>
                  <th className="px-4 py-3 text-right">GST (5%)</th>
                  <th className="px-5 py-3 text-right">Payable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 tabular-nums">
                {activeMembers.map((entry) => {
                  const isYou = entry.member.id === activeUser.id;
                  return (
                    <tr key={entry.member.id} className={isYou ? 'bg-[#FFFDF5]' : ''}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1C1917]">
                          {entry.member.name}
                          {isYou && <span className="ml-1.5 text-xs font-medium text-[#C25A06]">(You)</span>}
                        </p>
                        <p className="text-xs text-[#78716C]">
                          {entry.member.role === 'host' ? 'Host' : 'Member'}
                          {entry.roundingAdjustment !== 0
                            ? ` · Includes ${entry.roundingAdjustment > 0 ? '+' : ''}${entry.roundingAdjustment}₹ rounding`
                            : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#57534E]">{entry.itemCount}</td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#1C1917]">
                        {formatINR(entry.itemSubtotal)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#57534E]">
                        {entry.deliveryShare === 0 ? 'FREE' : formatINR(entry.deliveryShare)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#57534E]">
                        {formatINR(entry.packagingShare)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-[#1B8A5A]">
                        -{formatINR(entry.discountShare)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-[#57534E]">
                        {formatINR(entry.gstShare)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-[#1C1917]">
                        {formatINR(entry.totalPayable)}
                        {entry.savingsVsSolo > 0 && (
                          <p className="text-[11px] font-medium text-[#1B8A5A]">
                            saves {formatINR(entry.savingsVsSolo)}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-stone-200 bg-[#F7F4EE]/60 text-xs font-bold tabular-nums text-[#1C1917]">
                <tr>
                  <td className="px-5 py-3.5">Group Total ({breakdown.orderingMembersCount} paying members)</td>
                  <td className="px-4 py-3.5 text-right">{breakdown.totalItems}</td>
                  <td className="px-4 py-3.5 text-right">{formatINR(breakdown.groupSubtotal)}</td>
                  <td className="px-4 py-3.5 text-right">
                    {breakdown.deliveryFee === 0 ? 'FREE' : formatINR(breakdown.deliveryFee)}
                  </td>
                  <td className="px-4 py-3.5 text-right">{formatINR(breakdown.packagingFee)}</td>
                  <td className="px-4 py-3.5 text-right text-[#1B8A5A]">
                    -{formatINR(breakdown.discountApplied)}
                  </td>
                  <td className="px-4 py-3.5 text-right">{formatINR(breakdown.gstAmount)}</td>
                  <td className="px-5 py-3.5 text-right text-sm">{formatINR(breakdown.grandTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-[#57534E]">
            No items have been added to this pod yet. Add dishes from the restaurant menu to generate the split table.
          </div>
        )}
      </section>

      {/* Non-ordering joined members notice */}
      {breakdown.members.some((m) => m.itemSubtotal === 0) && (
        <p className="text-xs text-[#78716C]">
          Members with ₹0 cart subtotal (
          {breakdown.members
            .filter((m) => m.itemSubtotal === 0)
            .map((m) => m.member.name)
            .join(', ')}
          ) are excluded from delivery and packaging fees until they add items.
        </p>
      )}

      {/* Previous saved receipts preserved across unlocks & fresh demo orders */}
      {historicalReceipts.length > 0 && (
        <section className="space-y-4 pt-2">
          <div>
            <h2 className="text-base font-bold text-[#1C1917]">
              Previous Simulated Receipts ({historicalReceipts.length})
            </h2>
            <p className="text-xs text-[#78716C]">
              Preserved automatically even when the host unlocks the cart or starts a fresh demo order.
            </p>
          </div>
          {historicalReceipts.map((r) => (
            <OrderReceiptCard
              key={r.referenceId}
              receipt={r}
              onAdvanceStage={advanceReceiptStage}
              onNotify={notify}
              isHistorical
            />
          ))}
        </section>
      )}
    </div>
  );
}
