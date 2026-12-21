import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Edit3,
  Plus,
  Receipt,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { PICKUP_LOCATIONS } from '../data/seedData';
import { usePods } from '../context/PodsContext';
import { calculatePodBreakdown, formatINR } from '../utils/calculations';

type MyPodsTab = 'joined' | 'hosted' | 'closed';

export function MyPodsScreen() {
  const {
    pods,
    activeUser,
    profiles,
    setActiveUser,
    updateActiveProfile,
    getRestaurantById,
    leavePod,
    togglePodStatus,
    resetDemo,
    navigate,
  } = usePods();

  const [tab, setTab] = useState<MyPodsTab>('joined');
  const [editingProfile, setEditingProfile] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draftName, setDraftName] = useState(activeUser.name);
  const [draftDept, setDraftDept] = useState(activeUser.department);
  const [draftYear, setDraftYear] = useState(activeUser.year);
  const [draftGate, setDraftGate] = useState(activeUser.hostelOrBlock);

  const openEditProfile = () => {
    setDraftName(activeUser.name);
    setDraftDept(activeUser.department);
    setDraftYear(activeUser.year);
    setDraftGate(activeUser.hostelOrBlock);
    setEditingProfile(true);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    updateActiveProfile({
      name: draftName,
      department: draftDept,
      year: draftYear,
      hostelOrBlock: draftGate,
    });
    setEditingProfile(false);
  };

  const myPods = useMemo(
    () => pods.filter((p) => p.members.some((m) => m.id === activeUser.id)),
    [activeUser.id, pods]
  );

  const activeJoinedPods = myPods.filter((p) => p.status === 'open');
  const hostedPods = myPods.filter((p) => p.hostId === activeUser.id);
  const closedPods = myPods.filter((p) => p.status === 'closed');

  const stats = useMemo(() => {
    let totalContribution = 0;
    let totalSavings = 0;
    for (const pod of myPods) {
      const rest = getRestaurantById(pod.restaurantId);
      if (!rest) continue;
      const b = calculatePodBreakdown(pod, rest);
      const mine = b.members.find((m) => m.member.id === activeUser.id);
      if (mine) {
        totalContribution += mine.totalPayable;
        totalSavings += mine.savingsVsSolo;
      }
    }
    return { totalContribution, totalSavings };
  }, [activeUser.id, getRestaurantById, myPods]);

  const visibleList =
    tab === 'joined' ? activeJoinedPods : tab === 'hosted' ? hostedPods : closedPods;

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
            My Pods
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Manage the campus pods you&apos;ve joined or host, review your split shares, and switch demo personas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('create')}
          className="inline-flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap rounded-xl bg-[#FC8019] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E56F0C] sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          New Pod
        </button>
      </div>

      {/* Student Persona Card */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#FC8019] text-sm font-bold text-white">
              {activeUser.initials}
            </div>
            <div>
              <p className="text-base font-bold text-[#1C1917]">{activeUser.name}</p>
              <p className="text-xs text-[#57534E]">
                {activeUser.department} · {activeUser.year} · Default pickup: {activeUser.hostelOrBlock}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#F7F4EE] p-1">
              {profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveUser(p.id)}
                  className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    p.id === activeUser.id
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openEditProfile}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit Profile
            </button>
          </div>
        </div>

        {editingProfile && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 grid gap-3 border-t border-stone-100 pt-5 sm:grid-cols-2 lg:grid-cols-4"
          >
            <input
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Student name"
              aria-label="Student name"
              className="rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917]"
            />
            <input
              type="text"
              value={draftDept}
              onChange={(e) => setDraftDept(e.target.value)}
              placeholder="Department"
              aria-label="Department"
              className="rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917]"
            />
            <input
              type="text"
              value={draftYear}
              onChange={(e) => setDraftYear(e.target.value)}
              placeholder="Year (e.g., 3rd Yr)"
              aria-label="Year"
              className="rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917]"
            />
            <select
              value={draftGate}
              onChange={(e) => setDraftGate(e.target.value)}
              aria-label="Default pickup spot"
              className="rounded-xl border border-stone-200 bg-[#FFFDF9] px-3 py-2 text-xs text-[#1C1917]"
            >
              {PICKUP_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-4">
              <button
                type="submit"
                className="rounded-lg bg-[#FC8019] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#E56F0C]"
              >
                Save Changes
              </button>
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="rounded-lg border border-stone-300 bg-white px-4 py-1.5 text-xs font-semibold text-[#57534E] hover:bg-stone-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Stats Strip */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Active joined</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">{activeJoinedPods.length}</p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Hosted by you</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">{hostedPods.length}</p>
        </div>
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
          <p className="text-xs text-[#78716C]">Your simulated spend</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#1C1917]">
            {formatINR(stats.totalContribution)}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FC8019]/30 bg-[#FFF3E8] p-4">
          <p className="text-xs font-medium text-[#9A4603]">Est. savings vs solo</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-[#C25A06]">
            {formatINR(stats.totalSavings)}
          </p>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-[#F7F4EE] p-1">
          {[
            { id: 'joined' as const, label: `Active Joined (${activeJoinedPods.length})` },
            { id: 'hosted' as const, label: `Hosted by Me (${hostedPods.length})` },
            { id: 'closed' as const, label: `Closed / Past (${closedPods.length})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#1C1917] shadow-sm'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-[#57534E] hover:text-[#C25A06]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        ) : (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#57534E]">Restore original seed pods?</span>
            <button
              type="button"
              onClick={() => {
                resetDemo();
                setConfirmReset(false);
              }}
              className="font-semibold text-[#C25A06] underline underline-offset-2"
            >
              Reset Now
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="text-[#78716C] hover:text-[#1C1917]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Pods List */}
      {visibleList.length > 0 ? (
        <div className="space-y-4">
          {visibleList.map((pod) => {
            const restaurant = getRestaurantById(pod.restaurantId);
            const breakdown = restaurant ? calculatePodBreakdown(pod, restaurant) : null;
            const myShare = breakdown?.members.find((m) => m.member.id === activeUser.id);
            const isHost = pod.hostId === activeUser.id;
            const isClosed = pod.status === 'closed';

            return (
              <article
                key={pod.id}
                className="flex flex-col gap-4 rounded-2xl border border-stone-200/80 bg-white p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <p className="text-xs text-[#78716C]">
                    {restaurant?.name ?? 'Demo Restaurant'} · {pod.cuisine} · {pod.orderingSlot} ·{' '}
                    <span className={isClosed || pod.isLocked ? 'text-[#78716C] font-semibold' : 'text-[#1B8A5A] font-semibold'}>
                      {pod.isLocked ? 'Locked' : isClosed ? 'Closed' : 'Open'}
                    </span>
                  </p>
                  <h2 className="truncate text-base font-bold text-[#1C1917]">{pod.title}</h2>
                  <p className="text-xs text-[#57534E] tabular-nums">
                    {pod.pickupLocation} · Cutoff {pod.cutoffTime} · {pod.members.length}/{pod.maxMembers} joined ·{' '}
                    {isHost ? 'You are the host' : 'Member'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:shrink-0 sm:justify-end">
                  <div className="text-left tabular-nums sm:text-right">
                    <p className="text-[11px] text-[#78716C]">Your share</p>
                    <p className="text-base font-bold text-[#1C1917]">
                      {myShare && myShare.itemCount > 0 ? formatINR(myShare.totalPayable) : '₹0'}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate('menu', {
                          restaurantId: pod.restaurantId,
                          cartPodId: pod.id,
                        })
                      }
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#FFF3E8] px-3 py-2 text-xs font-semibold text-[#C25A06] hover:bg-[#FFE5CE]"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Cart
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('split', { podId: pod.id })}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Split
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('pod-detail', { podId: pod.id })}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
                    >
                      Details
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    {isHost ? (
                      <button
                        type="button"
                        onClick={() => togglePodStatus(pod.id)}
                        className="whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold text-[#57534E] hover:bg-stone-100"
                      >
                        {isClosed ? 'Reopen' : 'Close'}
                      </button>
                    ) : !pod.isLocked ? (
                      <button
                        type="button"
                        onClick={() => leavePod(pod.id)}
                        className="whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-semibold text-[#B4412E] hover:bg-red-50"
                      >
                        Leave
                      </button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-14 text-center">
          <p className="text-base font-semibold text-[#1C1917]">No pods in this view</p>
          <p className="mt-1 text-sm text-[#57534E]">
            Join an open pod from Discover or create a new one for your hostel group.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('discover')}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-[#1C1917] hover:bg-stone-50"
            >
              Browse Discover
            </button>
            <button
              type="button"
              onClick={() => navigate('create')}
              className="rounded-xl bg-[#FC8019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#E56F0C]"
            >
              Create Pod
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
