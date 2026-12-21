import { ArrowRight, Clock, MapPin, Users } from 'lucide-react';
import { Pod } from '../types';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';
import { FoodImage } from './FoodImage';

interface PodCardProps {
  pod: Pod;
}

export function PodCard({ pod }: PodCardProps) {
  const { activeUser, getRestaurantById, joinPod, navigate } = usePods();
  const restaurant = getRestaurantById(pod.restaurantId);
  const breakdown = restaurant ? calculatePodBreakdown(pod, restaurant) : null;

  const isMember = pod.members.some((m) => m.id === activeUser.id);
  const isHost = pod.hostId === activeUser.id;
  const isFull = pod.members.length >= pod.maxMembers;
  const isClosed = pod.status === 'closed';
  const isLocked = Boolean(pod.isLocked);
  const fillPct = Math.min(100, Math.round((pod.members.length / pod.maxMembers) * 100));

  const statusText = isLocked
    ? 'Locked'
    : isClosed
    ? 'Closed'
    : isFull
    ? 'Full'
    : isHost
    ? 'Hosting'
    : isMember
    ? 'Joined'
    : 'Open';

  const statusColor = isLocked || isClosed
    ? 'text-[#78716C]'
    : isFull
    ? 'text-[#B45309]'
    : isMember
    ? 'text-[#1B8A5A]'
    : 'text-[#C25A06]';

  const host = pod.members.find((m) => m.id === pod.hostId) ?? pod.members[0];

  const handlePrimaryAction = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isMember) {
      navigate('pod-detail', { podId: pod.id });
      return;
    }
    if (isClosed || isFull || isLocked) {
      navigate('pod-detail', { podId: pod.id });
      return;
    }
    const res = joinPod(pod.id);
    if (res.ok) {
      navigate('pod-detail', { podId: pod.id });
    }
  };

  return (
    <article
      onClick={() => navigate('pod-detail', { podId: pod.id })}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-stone-200/80 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-stone-300 hover:shadow-[0_10px_28px_-12px_rgba(28,25,23,0.12)]"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F4EE]">
        <FoodImage
          src={restaurant?.image}
          alt={`${restaurant?.name ?? pod.cuisine} shared campus food pod`}
          title={restaurant?.name ?? pod.title}
          subtitle={`${pod.cuisine} · Demo`}
          accentTone={restaurant?.accentTone}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 via-black/25 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
          <span className="truncate text-xs font-medium tracking-tight text-white/95">
            {restaurant?.name ?? 'Demo Restaurant'}
          </span>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-white">
            Budget {formatINR(pod.budgetPerPerson)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-[#78716C]">
          <span className="truncate">
            {pod.cuisine} <span aria-hidden="true">·</span> {pod.orderingSlot}
          </span>
          <span className={`shrink-0 font-semibold ${statusColor}`}>{statusText}</span>
        </div>

        <h3 className="mt-1.5 text-base font-bold leading-snug text-[#1C1917] transition-colors group-hover:text-[#E56F0C]">
          {pod.title}
        </h3>

        <div className="mt-2.5 space-y-1.5 text-[13px] text-[#57534E]">
          <p className="flex items-center gap-1.5 truncate">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
            <span className="truncate">{pod.pickupLocation}</span>
          </p>
          <p className="flex items-center gap-1.5 truncate">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#78716C]" />
            <span className="truncate tabular-nums">Order cutoff: {pod.cutoffTime}</span>
          </p>
        </div>

        <div className="mt-4 pt-3 border-t border-stone-100">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1 font-medium tabular-nums">
              <Users className="h-3.5 w-3.5 text-[#78716C]" />
              {pod.members.length}/{pod.maxMembers} joined
            </span>
            <span className="tabular-nums text-[#78716C]">
              Est. delivery{' '}
              <strong className="font-semibold text-[#1C1917]">
                {breakdown ? (breakdown.deliveryPerPerson === 0 ? 'Free' : `${formatINR(breakdown.deliveryPerPerson)}/ea`) : '—'}
              </strong>
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isClosed ? 'bg-stone-400' : isFull ? 'bg-amber-600' : 'bg-[#FC8019]'
              }`}
              style={{ width: `${fillPct}%` }}
            />
          </div>
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <span className="truncate text-xs text-[#78716C]">
            Host: <span className="font-medium text-[#1C1917]">{host?.name ?? 'Student'}</span>
          </span>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              isMember
                ? 'bg-[#FFF3E8] text-[#C25A06] hover:bg-[#FFE5CE]'
                : isClosed || isFull || isLocked
                ? 'bg-stone-100 text-[#57534E] hover:bg-stone-200'
                : 'bg-[#FC8019] text-white hover:bg-[#E56F0C]'
            }`}
          >
            {isMember ? (isLocked ? 'View Locked' : 'Open Pod') : isLocked ? 'View Locked' : isClosed ? 'View Closed' : isFull ? 'View Full' : 'Join Pod'}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
