import { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Lock,
  LogOut,
  MapPin,
  Receipt,
  ShoppingBag,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';
import { FoodImage } from '../components/FoodImage';
import { PersonaSwitcher } from '../components/PersonaSwitcher';

export function PodDetailScreen() {
  const {
    selectedPodId,
    getPodById,
    getRestaurantById,
    activeUser,
    joinPod,
    leavePod,
    togglePodStatus,
    deletePod,
    unlockSimulatedOrder,
    resetPodForFreshOrder,
    getReceiptsForPod,
    navigate,
  } = usePods();

  const [confirmDelete, setConfirmDelete] = useState(false);

  const pod = getPodById(selectedPodId);
  if (!pod) {
    return (
      <div className="animate-panel flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white px-6 py-16 text-center">
        <p className="text-lg font-bold text-[#1C1917]">Pod not found</p>
        <p className="mt-1 text-sm text-[#57534E]">It may have been deleted or reset.</p>
        <button
          type="button"
          onClick={() => navigate('discover')}
          className="mt-5 rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#E56F0C]"
        >
          Back to Discover
        </button>
      </div>
    );
  }

  const restaurant = getRestaurantById(pod.restaurantId);
  const breakdown = restaurant ? calculatePodBreakdown(pod, restaurant) : null;

  const isMember = pod.members.some((m) => m.id === activeUser.id);
  const isHost = pod.hostId === activeUser.id;
  const isFull = pod.members.length >= pod.maxMembers;
  const isClosed = pod.status === 'closed';
  const isLocked = Boolean(pod.isLocked);
  const canUnlock = isHost || pod.lockedById === activeUser.id;
  const fillPct = Math.min(100, Math.round((pod.members.length / pod.maxMembers) * 100));
  const podReceipts = getReceiptsForPod(pod.id);
  const latestReceipt =
    podReceipts.find((r) => r.referenceId === pod.latestReceiptId) ?? podReceipts[0] ?? null;

  const myBreakdown = breakdown?.members.find((m) => m.member.id === activeUser.id);

  return (
    <div className="animate-panel space-y-6">
      <button
        type="button"
        onClick={() => navigate('discover')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:text-[#1C1917]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Discover Pods
      </button>

      {/* Compact Demo Student Persona Switcher */}
      <PersonaSwitcher pod={pod} />

      {/* Persisted Simulated Order Receipt Banner */}
      {latestReceipt && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FC8019]/30 bg-[#FFF3E8]/75 px-5 py-3.5">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#9A4603]">
              <Receipt className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
              <span>
                {podReceipts.length > 1
                  ? `${podReceipts.length} simulated receipts saved`
                  : 'Simulated order receipt saved'}
              </span>
              <span className="font-mono text-[#1C1917]">({latestReceipt.referenceId})</span>
            </p>
            <p className="mt-0.5 text-xs text-[#7C3A06] tabular-nums">
              Total {formatINR(latestReceipt.totals.grandTotal)} · {latestReceipt.participants.length} participants · Confirmed {latestReceipt.confirmedAtLabel} · Simulated status only
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('split', { podId: pod.id })}
              className="whitespace-nowrap rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#332E2B]"
            >
              View Receipt &amp; Tracker
            </button>
            {isLocked && canUnlock && (
              <button
                type="button"
                onClick={() => resetPodForFreshOrder(pod.id)}
                className="whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
              >
                Start Fresh Order
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Pod Overview */}
      <section className="grid items-stretch overflow-hidden rounded-2xl border border-stone-200/80 bg-white lg:grid-cols-12">
        <div className="relative h-56 bg-[#F7F4EE] sm:h-72 lg:col-span-5 lg:h-full">
          <FoodImage
            src={restaurant?.image}
            alt={restaurant?.name ?? pod.title}
            title={restaurant?.name ?? pod.title}
            subtitle={`${pod.cuisine} · Fictional Demo`}
            accentTone={restaurant?.accentTone}
            className="h-full w-full"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <p className="text-xs text-white/80">Ordering from (demo)</p>
            <p className="text-base font-bold">{restaurant?.name ?? 'Demo Restaurant'}</p>
          </div>
        </div>

        <div className="flex flex-col justify-between p-5 sm:p-7 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#78716C]">
                {pod.cuisine} <span aria-hidden="true">·</span> {pod.orderingSlot} <span aria-hidden="true">·</span> Adamas University
              </span>
              <span
                className={`font-semibold ${
                  isLocked || isClosed ? 'text-[#78716C]' : isFull ? 'text-[#B45309]' : 'text-[#1B8A5A]'
                }`}
              >
                {isLocked ? 'Order locked (demo)' : isClosed ? 'Closed to new joins' : isFull ? 'Pod full' : 'Open for joining'}
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
              {pod.title}
            </h1>

            {pod.note && (
              <p className="mt-2.5 text-sm leading-relaxed text-[#57534E]">{pod.note}</p>
            )}

            <div className="mt-5 grid gap-3 text-sm text-[#57534E] sm:grid-cols-3">
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-xs text-[#78716C]">
                  <MapPin className="h-3.5 w-3.5" />
                  Pickup spot
                </p>
                <p className="mt-1 text-xs font-semibold text-[#1C1917]">{pod.pickupLocation}</p>
              </div>
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-xs text-[#78716C]">
                  <Clock className="h-3.5 w-3.5" />
                  Order cutoff
                </p>
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#1C1917]">{pod.cutoffTime}</p>
              </div>
              <div className="rounded-xl bg-[#F7F4EE] px-3.5 py-2.5">
                <p className="flex items-center gap-1.5 text-xs text-[#78716C]">
                  <Users className="h-3.5 w-3.5" />
                  Target budget
                </p>
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#1C1917]">
                  {formatINR(pod.budgetPerPerson)} / student
                </p>
              </div>
            </div>

            {/* Capacity Bar */}
            <div className="mt-5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1C1917] tabular-nums">
                  {pod.members.length} of {pod.maxMembers} spots filled
                </span>
                <span className="text-[#78716C]">
                  {isFull ? 'No open spots remaining' : `${pod.maxMembers - pod.members.length} spot${pod.maxMembers - pod.members.length === 1 ? '' : 's'} left`}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isClosed ? 'bg-stone-400' : isFull ? 'bg-amber-600' : 'bg-[#FC8019]'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-5">
            {!isMember ? (
              <button
                type="button"
                disabled={isFull || isClosed || isLocked}
                onClick={() => joinPod(pod.id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                  isFull || isClosed || isLocked
                    ? 'cursor-not-allowed bg-stone-200 text-[#78716C]'
                    : 'bg-[#FC8019] text-white hover:bg-[#E56F0C]'
                }`}
              >
                <UserPlus className="h-4 w-4" />
                {isLocked
                  ? 'Order Locked'
                  : isClosed
                  ? 'Pod Closed'
                  : isFull
                  ? 'Pod is Full'
                  : `Join Pod as ${activeUser.name}`}
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  navigate('menu', {
                    restaurantId: pod.restaurantId,
                    cartPodId: pod.id,
                  })
                }
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#FC8019] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
              >
                <ShoppingBag className="h-4 w-4" />
                {isLocked ? 'View Locked Cart' : 'Add Items to Shared Cart'}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('split', { podId: pod.id })}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-stone-50"
            >
              <Receipt className="h-4 w-4 text-[#57534E]" />
              Bill Split Breakdown
            </button>

            {isLocked && canUnlock && (
              <button
                type="button"
                onClick={() => unlockSimulatedOrder(pod.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
              >
                <Unlock className="h-3.5 w-3.5" />
                Unlock Cart
              </button>
            )}

            {isMember && !isHost && !isLocked && (
              <button
                type="button"
                onClick={() => leavePod(pod.id)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#B4412E] transition-colors hover:bg-red-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Leave Pod
              </button>
            )}

            {isHost && (
              <>
                <button
                  type="button"
                  onClick={() => togglePodStatus(pod.id)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
                >
                  {isClosed ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {isClosed ? 'Reopen Pod' : 'Close Pod'}
                </button>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2.5 text-xs font-semibold text-[#B4412E] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => deletePod(pod.id)}
                      className="font-semibold text-[#B4412E] underline underline-offset-2"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-[#78716C] hover:text-[#1C1917]"
                    >
                      Cancel
                    </button>
                  </span>
                )}
              </>
            )}
          </div>

          {!isMember && (isFull || isClosed || isLocked) && (
            <p className="mt-3 text-xs text-[#78716C]">
              {isLocked
                ? 'This simulated order is locked and cart changes are frozen. Only the host or student who locked it can unlock it.'
                : isClosed
                ? 'Joining is blocked because the host closed this pod after cutoff.'
                : 'Joining is blocked because all spots are filled. Duplicate joins and over-capacity entries are prevented automatically.'}
            </p>
          )}
          {isMember && isLocked && (
            <p className="mt-3 text-xs text-[#78716C]">
              Cart items are frozen because this simulated order was locked{pod.demoOrderSimulatedAt ? ` on ${pod.demoOrderSimulatedAt}` : ''}. No real payment or Swiggy order was placed.
            </p>
          )}
        </div>
      </section>

      {/* Members + Simulated Summary Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#1C1917]">Pod Members</h2>
            <span className="text-xs font-medium tabular-nums text-[#78716C]">
              {pod.members.length} joined
            </span>
          </div>

          <div className="mt-4 divide-y divide-stone-100">
            {pod.members.map((member) => {
              const memberStats = breakdown?.members.find((m) => m.member.id === member.id);
              const isYou = member.id === activeUser.id;
              return (
                <div key={member.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        member.role === 'host'
                          ? 'bg-[#FC8019] text-white'
                          : 'bg-[#F7F4EE] text-[#1C1917]'
                      }`}
                    >
                      {member.initials}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#1C1917]">
                        {member.name}
                        {isYou && <span className="ml-1.5 text-xs font-medium text-[#C25A06]">(You)</span>}
                      </p>
                      <p className="truncate text-xs text-[#78716C]">
                        {member.department} · {member.year} · {member.role === 'host' ? 'Host' : 'Member'} · Joined {member.joinedAt}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-bold text-[#1C1917]">
                      {memberStats && memberStats.itemCount > 0 ? formatINR(memberStats.totalPayable) : '₹0'}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      {memberStats?.itemCount ?? 0} item{(memberStats?.itemCount ?? 0) === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Simulated Shared Cart Summary */}
        <aside className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-lg font-bold text-[#1C1917]">Simulated Cart Summary</h2>
          <p className="mt-1 text-xs text-[#78716C]">
            Live preview calculated from items added in this browser demo.
          </p>

          {breakdown && breakdown.totalItems > 0 ? (
            <div className="mt-5 space-y-3 text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Group subtotal ({breakdown.totalItems} items)</span>
                <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.groupSubtotal)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Shared delivery fee</span>
                <span className="font-medium tabular-nums text-[#1C1917]">
                  {breakdown.deliveryFee === 0 ? 'FREE' : formatINR(breakdown.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Packaging</span>
                <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.packagingFee)}</span>
              </div>
              <div className="flex justify-between text-[#1B8A5A]">
                <span>Group discount</span>
                <span className="font-semibold tabular-nums">-{formatINR(breakdown.discountApplied)}</span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>GST (5%)</span>
                <span className="font-medium tabular-nums text-[#1C1917]">{formatINR(breakdown.gstAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-3 text-base font-bold text-[#1C1917]">
                <span>Group total</span>
                <span className="tabular-nums">{formatINR(breakdown.grandTotal)}</span>
              </div>

              {isMember && myBreakdown && (
                <div className="rounded-xl bg-[#FFF3E8] px-3.5 py-2.5 text-xs text-[#7C3A06]">
                  Your estimated share:{' '}
                  <strong className="font-bold tabular-nums text-[#1C1917]">{formatINR(myBreakdown.totalPayable)}</strong>
                  {myBreakdown.savingsVsSolo > 0 && (
                    <span className="ml-1 tabular-nums">
                      (saves ~{formatINR(myBreakdown.savingsVsSolo)} vs solo)
                    </span>
                  )}
                </div>
              )}

              {breakdown.totalGroupSavings > 0 && (
                <p className="text-xs text-[#1B8A5A] tabular-nums">
                  Combined group savings vs ordering separately: <strong>{formatINR(breakdown.totalGroupSavings)}</strong>
                </p>
              )}

              {pod.demoOrderSimulatedAt && (
                <p className="text-xs font-medium text-[#57534E]">
                  Split snapshot locked on {pod.demoOrderSimulatedAt} (demo only).
                </p>
              )}
            </div>
          ) : (
            <div className="mt-5 rounded-xl bg-[#F7F4EE] p-4 text-center text-xs text-[#57534E]">
              No items in this pod&apos;s simulated cart yet.
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={() =>
                navigate('menu', {
                  restaurantId: pod.restaurantId,
                  cartPodId: pod.id,
                })
              }
              className="w-full rounded-xl bg-[#FC8019] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
            >
              Open Restaurant Menu
            </button>
            <button
              type="button"
              onClick={() => navigate('split', { podId: pod.id })}
              className="w-full rounded-xl border border-stone-300 bg-white py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-stone-50"
            >
              View Individual Contributions
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
