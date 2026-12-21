import { MemberBreakdown, Pod, PodBillBreakdown, Restaurant, SplitMode } from '../types';

const GST_RATE = 0.05;

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Computes exact, reconciled bill breakdown for a shared pod cart.
 * Guarantees sum(member.totalPayable) === grandTotal by applying any
 * rounding remainder (typically ±₹1) to the first ordering member (host if ordering).
 */
export function calculatePodBreakdown(
  pod: Pod,
  restaurant: Restaurant,
  modeOverride?: SplitMode
): PodBillBreakdown {
  const mode = modeOverride ?? pod.splitMode;

  const memberMap = new Map<string, typeof pod.cart>();
  for (const m of pod.members) {
    memberMap.set(m.id, []);
  }
  for (const item of pod.cart) {
    if (item.quantity <= 0) continue;
    const list = memberMap.get(item.memberId);
    if (list) {
      list.push(item);
    } else {
      memberMap.set(item.memberId, [item]);
    }
  }

  let groupSubtotal = 0;
  let totalItems = 0;

  const rawMembers = pod.members.map((member) => {
    const items = memberMap.get(member.id) ?? [];
    const itemSubtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
    groupSubtotal += itemSubtotal;
    totalItems += itemCount;
    return { member, items, itemCount, itemSubtotal };
  });

  const orderingMembers = rawMembers.filter((m) => m.itemSubtotal > 0);
  const orderingMembersCount = orderingMembers.length;

  if (groupSubtotal === 0 || orderingMembersCount === 0) {
    return {
      groupSubtotal: 0,
      totalItems: 0,
      orderingMembersCount: 0,
      packagingFee: 0,
      discountApplied: 0,
      discountUnlocked: false,
      amountToDiscount: restaurant.discountThreshold,
      deliveryFee: 0,
      freeDeliveryUnlocked: false,
      amountToFreeDelivery: restaurant.freeDeliveryThreshold,
      gstAmount: 0,
      grandTotal: 0,
      soloTotalIfIndividual: 0,
      totalGroupSavings: 0,
      deliveryPerPerson: pod.maxMembers > 0 ? Math.ceil(restaurant.deliveryFee / pod.maxMembers) : restaurant.deliveryFee,
      members: rawMembers.map((m) => ({
        ...m,
        packagingShare: 0,
        discountShare: 0,
        deliveryShare: 0,
        gstShare: 0,
        roundingAdjustment: 0,
        totalPayable: 0,
        soloEquivalent: 0,
        savingsVsSolo: 0,
      })),
    };
  }

  const discountUnlocked = groupSubtotal >= restaurant.discountThreshold;
  const discountApplied = discountUnlocked ? restaurant.discountAmount : 0;
  const amountToDiscount = Math.max(0, restaurant.discountThreshold - groupSubtotal);

  const freeDeliveryUnlocked = groupSubtotal >= restaurant.freeDeliveryThreshold;
  const deliveryFee = freeDeliveryUnlocked ? 0 : restaurant.deliveryFee;
  const amountToFreeDelivery = Math.max(0, restaurant.freeDeliveryThreshold - groupSubtotal);

  const packagingFee = orderingMembersCount * restaurant.packagingPerMember;
  const taxableAmount = Math.max(0, groupSubtotal - discountApplied) + packagingFee;
  const gstAmount = Math.round(taxableAmount * GST_RATE);
  const grandTotal = Math.max(0, groupSubtotal - discountApplied) + packagingFee + deliveryFee + gstAmount;

  let soloTotalIfIndividual = 0;

  // Allocate exact integer shares
  const drafts: MemberBreakdown[] = rawMembers.map((entry) => {
    if (entry.itemSubtotal <= 0) {
      return {
        ...entry,
        packagingShare: 0,
        discountShare: 0,
        deliveryShare: 0,
        gstShare: 0,
        roundingAdjustment: 0,
        totalPayable: 0,
        soloEquivalent: 0,
        savingsVsSolo: 0,
      };
    }

    const ratio = entry.itemSubtotal / groupSubtotal;
    const packagingShare =
      mode === 'equal'
        ? restaurant.packagingPerMember
        : Math.round(packagingFee * ratio);
    const discountShare = Math.round(discountApplied * ratio);
    const deliveryShare =
      mode === 'equal'
        ? Math.round(deliveryFee / orderingMembersCount)
        : Math.round(deliveryFee * ratio);
    const memberTaxable = Math.max(0, entry.itemSubtotal - discountShare) + packagingShare;
    const gstShare = Math.round(memberTaxable * GST_RATE);
    const totalPayable = Math.max(0, entry.itemSubtotal - discountShare) + packagingShare + deliveryShare + gstShare;

    // What this student would pay ordering alone on the same app/restaurant
    const soloDelivery = entry.itemSubtotal >= restaurant.freeDeliveryThreshold ? 0 : restaurant.deliveryFee;
    const soloDiscount = entry.itemSubtotal >= restaurant.discountThreshold ? restaurant.discountAmount : 0;
    const soloPackaging = restaurant.packagingPerMember;
    const soloGst = Math.round((Math.max(0, entry.itemSubtotal - soloDiscount) + soloPackaging) * GST_RATE);
    const soloEquivalent = Math.max(0, entry.itemSubtotal - soloDiscount) + soloPackaging + soloDelivery + soloGst;
    soloTotalIfIndividual += soloEquivalent;

    return {
      ...entry,
      packagingShare,
      discountShare,
      deliveryShare,
      gstShare,
      roundingAdjustment: 0,
      totalPayable,
      soloEquivalent,
      savingsVsSolo: Math.max(0, soloEquivalent - totalPayable),
    };
  });

  // Reconcile any rounding discrepancy on the host (if ordering) or first ordering member
  const allocatedSum = drafts.reduce((sum, d) => sum + d.totalPayable, 0);
  const diff = grandTotal - allocatedSum;

  if (diff !== 0) {
    const adjusterIdx = drafts.findIndex(
      (d) => d.itemSubtotal > 0 && d.member.id === pod.hostId
    );
    const fallbackIdx = adjusterIdx >= 0 ? adjusterIdx : drafts.findIndex((d) => d.itemSubtotal > 0);
    if (fallbackIdx >= 0) {
      drafts[fallbackIdx].roundingAdjustment = diff;
      drafts[fallbackIdx].totalPayable = Math.max(0, drafts[fallbackIdx].totalPayable + diff);
      drafts[fallbackIdx].savingsVsSolo = Math.max(
        0,
        drafts[fallbackIdx].soloEquivalent - drafts[fallbackIdx].totalPayable
      );
    }
  }

  return {
    groupSubtotal,
    totalItems,
    orderingMembersCount,
    packagingFee,
    discountApplied,
    discountUnlocked,
    amountToDiscount,
    deliveryFee,
    freeDeliveryUnlocked,
    amountToFreeDelivery,
    gstAmount,
    grandTotal,
    soloTotalIfIndividual,
    totalGroupSavings: Math.max(0, soloTotalIfIndividual - grandTotal),
    deliveryPerPerson: orderingMembersCount > 0 ? Math.round(deliveryFee / orderingMembersCount) : deliveryFee,
    members: drafts,
  };
}

export function buildSplitSummaryText(
  pod: Pod,
  restaurant: Restaurant,
  breakdown: PodBillBreakdown
): string {
  const lines = [
    `Swiggy Campus Pods — Demo Split Summary`,
    `Campus: Adamas University, Barasat`,
    `Pod: ${pod.title}`,
    `Restaurant: ${restaurant.name} (Simulated Demo)`,
    `Pickup: ${pod.pickupLocation} · ${pod.cutoffTime}`,
    `--------------------------------`,
    ...breakdown.members
      .filter((m) => m.itemSubtotal > 0)
      .map(
        (m) =>
          `${m.member.name}: ${formatINR(m.totalPayable)} (${m.itemCount} item${m.itemCount === 1 ? '' : 's'})`
      ),
    `--------------------------------`,
    `Group Subtotal: ${formatINR(breakdown.groupSubtotal)}`,
    `Delivery Fee: ${breakdown.deliveryFee === 0 ? 'FREE' : formatINR(breakdown.deliveryFee)}`,
    `Packaging: ${formatINR(breakdown.packagingFee)}`,
    `Group Discount: -${formatINR(breakdown.discountApplied)}`,
    `GST (5%): ${formatINR(breakdown.gstAmount)}`,
    `Grand Total: ${formatINR(breakdown.grandTotal)}`,
    `Estimated Savings vs Solo: ${formatINR(breakdown.totalGroupSavings)}`,
    `(Simulation only — no real payment or Swiggy order placed)`,
  ];
  return lines.join('\n');
}
