import { useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Copy,
  MapPin,
  PackageCheck,
  Receipt,
  Sparkles,
  Store,
} from 'lucide-react';
import type { SimulatedOrderReceipt, SimulatedOrderStage } from '../types';
import { formatINR } from '../utils/calculations';
import { VegMark } from './VegMark';

const STAGES: Array<{
  key: SimulatedOrderStage;
  label: string;
  description: string;
  icon: typeof CheckCircle2;
}> = [
  {
    key: 'confirmed',
    label: 'Pod order confirmed',
    description: 'Snapshot & split frozen in this browser',
    icon: CheckCircle2,
  },
  {
    key: 'preparing',
    label: 'Restaurant preparation started',
    description: 'Simulated kitchen prep state',
    icon: ChefHat,
  },
  {
    key: 'ready',
    label: 'Order ready for pickup',
    description: 'Simulated campus drop readiness',
    icon: PackageCheck,
  },
  {
    key: 'completed',
    label: 'Pickup completed',
    description: 'Simulated handover finished',
    icon: Sparkles,
  },
];

interface OrderReceiptCardProps {
  receipt: SimulatedOrderReceipt;
  onAdvanceStage: (referenceId: string) => void;
  onNotify: (msg: string, tone?: 'info' | 'success' | 'warning') => void;
  isHistorical?: boolean;
}

export function OrderReceiptCard({
  receipt,
  onAdvanceStage,
  onNotify,
  isHistorical = false,
}: OrderReceiptCardProps) {
  const [copiedRef, setCopiedRef] = useState(false);

  const stageIndex = STAGES.findIndex((s) => s.key === receipt.stage);
  const canAdvance = stageIndex >= 0 && stageIndex < STAGES.length - 1;
  const reconciledSum = receipt.participants.reduce((s, p) => s + p.totalPayable, 0);

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(receipt.referenceId);
      setCopiedRef(true);
      onNotify(`Copied demo reference ${receipt.referenceId}.`, 'success');
      window.setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      onNotify('Clipboard unavailable in this browser context.', 'warning');
    }
  };

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-white ${
        isHistorical ? 'border-stone-200/80' : 'border-[#FC8019]/40'
      }`}
    >
      {/* Top ticket header */}
      <div
        className={`flex flex-wrap items-start justify-between gap-4 border-b px-5 py-4 sm:px-6 ${
          isHistorical
            ? 'border-stone-200/70 bg-[#F7F4EE]/60'
            : 'border-[#FC8019]/20 bg-[#FFF3E8]/75'
        }`}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 text-[#C25A06]">
              <Receipt className="h-3.5 w-3.5" />
              {isHistorical ? 'Saved Simulated Receipt' : 'Simulated Order Confirmation Receipt'}
            </span>
            <span className="text-stone-300" aria-hidden="true">·</span>
            <span className="text-[#57534E]">Not a real Swiggy order or payment</span>
          </div>

          <h3 className="text-lg font-extrabold tracking-tight text-[#1C1917] sm:text-xl">
            {receipt.podTitle}
          </h3>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1">
              <Store className="h-3.5 w-3.5 text-[#78716C]" />
              {receipt.restaurantName} ({receipt.restaurantId})
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
              {receipt.pickupLocation}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Clock className="h-3.5 w-3.5 text-[#78716C]" />
              Confirmed {receipt.confirmedAtLabel}
            </span>
          </div>
        </div>

        <div className="shrink-0 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-right">
          <p className="text-[11px] font-medium text-[#78716C]">Demo reference ID</p>
          <div className="mt-0.5 flex items-center justify-end gap-1.5">
            <span className="font-mono text-xs font-bold text-[#1C1917]">{receipt.referenceId}</span>
            <button
              type="button"
              onClick={handleCopyRef}
              aria-label={`Copy demo reference ${receipt.referenceId}`}
              className="rounded p-0.5 text-[#78716C] hover:bg-stone-100 hover:text-[#1C1917]"
            >
              {copiedRef ? <Check className="h-3.5 w-3.5 text-[#1B8A5A]" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>
          <p className="mt-0.5 text-[11px] text-[#78716C]">By {receipt.confirmedByName}</p>
        </div>
      </div>

      {/* Simulated 4-step preparation & pickup tracker */}
      <div className="border-b border-stone-100 px-5 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1C1917]">
              Simulated Preparation &amp; Pickup Tracker
            </p>
            <p className="text-[11px] text-[#78716C]">
              Interactive walkthrough state only · Last updated {receipt.stageUpdatedAt}
            </p>
          </div>

          {canAdvance && (
            <button
              type="button"
              onClick={() => onAdvanceStage(receipt.referenceId)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1C1917] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#332E2B]"
            >
              Simulate Next State
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <ol className="mt-4 grid gap-3 sm:grid-cols-4">
          {STAGES.map((step, idx) => {
            const Icon = step.icon;
            const completed = idx < stageIndex;
            const active = idx === stageIndex;
            return (
              <li
                key={step.key}
                className={`rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  active
                    ? 'border-[#FC8019] bg-[#FFF3E8]/60 text-[#1C1917]'
                    : completed
                    ? 'border-[#1B8A5A]/30 bg-emerald-50/40 text-[#1C1917]'
                    : 'border-stone-200/80 bg-[#FFFDF9] text-[#78716C]'
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? 'text-[#FC8019]'
                        : completed
                        ? 'text-[#1B8A5A]'
                        : 'text-stone-400'
                    }`}
                  />
                  <span className="truncate">{step.label}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#78716C]">
                  {step.description}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Frozen Cart Snapshot & Individual Payable Breakdown */}
      <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-12">
        {/* Frozen items */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#1C1917]">
              Frozen Cart Snapshot ({receipt.totals.totalItems} item{receipt.totals.totalItems === 1 ? '' : 's'})
            </h4>
            <span className="text-[11px] text-[#78716C]">
              {receipt.splitMode === 'equal' ? 'Equal delivery split' : 'Proportional split'}
            </span>
          </div>

          <div className="space-y-2.5 rounded-xl border border-stone-200/70 bg-[#FFFDF9] p-3.5">
            {receipt.participants.map((p) => {
              const items = receipt.cartSnapshot.filter((c) => c.memberId === p.memberId);
              return (
                <div key={p.memberId} className="space-y-1.5 border-b border-stone-100 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#1C1917]">
                    <span>
                      {p.name}
                      {p.role === 'host' ? ' (Host)' : ''}
                    </span>
                    <span className="tabular-nums text-[#57534E]">
                      Subtotal {formatINR(p.itemSubtotal)}
                    </span>
                  </div>
                  {items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2 pl-2 text-xs text-[#57534E]">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <VegMark isVeg={item.isVeg} className="scale-[0.8]" />
                        <span className="truncate">
                          {item.name} × {item.quantity}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-[#1C1917]">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Participant payables & reconciled total */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#1C1917]">Individual Payable Snapshot</h4>
            <span className="text-[11px] tabular-nums text-[#1B8A5A]">
              Reconciled {formatINR(reconciledSum)} / {formatINR(receipt.totals.grandTotal)}
            </span>
          </div>

          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200/70 bg-white">
            {receipt.participants.map((p) => (
              <div key={p.memberId} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#1C1917]">{p.name}</p>
                  <p className="tabular-nums text-[11px] text-[#78716C]">
                    Food {formatINR(p.itemSubtotal)} · Del {p.deliveryShare === 0 ? 'FREE' : formatINR(p.deliveryShare)} · Pack {formatINR(p.packagingShare)} · Disc -{formatINR(p.discountShare)} · GST {formatINR(p.gstShare)}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-sm font-bold text-[#1C1917]">{formatINR(p.totalPayable)}</p>
                  {p.savingsVsSolo > 0 && (
                    <p className="text-[11px] font-medium text-[#1B8A5A]">
                      saves {formatINR(p.savingsVsSolo)}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 rounded-xl bg-[#F7F4EE]/80 px-4 py-3 text-xs tabular-nums">
            <div className="flex justify-between text-[#57534E]">
              <span>Food subtotal</span>
              <span>{formatINR(receipt.totals.groupSubtotal)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Delivery + packaging</span>
              <span>
                {receipt.totals.deliveryFee === 0 ? 'FREE' : formatINR(receipt.totals.deliveryFee)} + {formatINR(receipt.totals.packagingFee)}
              </span>
            </div>
            <div className="flex justify-between text-[#1B8A5A]">
              <span>Group coupon discount</span>
              <span>-{formatINR(receipt.totals.discountApplied)}</span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>GST (5%)</span>
              <span>{formatINR(receipt.totals.gstAmount)}</span>
            </div>
            <div className="flex justify-between border-t border-stone-300/60 pt-2 text-sm font-extrabold text-[#1C1917]">
              <span>Reconciled grand total</span>
              <span>{formatINR(receipt.totals.grandTotal)}</span>
            </div>
            {receipt.totals.totalGroupSavings > 0 && (
              <p className="pt-1 text-[11px] font-medium text-[#1B8A5A]">
                Total estimated group savings vs solo orders: {formatINR(receipt.totals.totalGroupSavings)}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
