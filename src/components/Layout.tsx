import React, { useState } from 'react';
import {
  BarChart3,
  Compass,
  Plus,
  RotateCcw,
  ShoppingBag,
  Store,
  X,
} from 'lucide-react';
import { AppView } from '../types';
import { usePods } from '../context/PodsContext';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'discover', label: 'Discover', icon: Compass },
  { id: 'restaurants', label: 'Restaurants', icon: Store },
  { id: 'my-pods', label: 'My Pods', icon: ShoppingBag },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { view, navigate, resetDemo, toasts, dismissToast, pods, activeUser } = usePods();
  const [confirmReset, setConfirmReset] = useState(false);

  const isNavActive = (id: AppView) => {
    if (id === 'discover') return view === 'discover' || view === 'pod-detail' || view === 'split';
    if (id === 'restaurants') return view === 'restaurants' || view === 'menu';
    return view === id;
  };

  const myJoinedCount = pods.filter(
    (p) => p.status === 'open' && p.members.some((m) => m.id === activeUser.id)
  ).length;

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFDF9] text-[#1C1917]">
      {/* Slim demo disclaimer ribbon */}
      <div className="border-b border-stone-200/70 bg-[#F7F4EE]">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-1.5 text-xs text-[#57534E] sm:px-6">
          <p className="truncate">
            Simulated student demo for <strong className="font-semibold text-[#1C1917]">Adamas University, Barasat</strong> · Fictional restaurants, no real payments or live Swiggy orders.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-medium text-[#57534E] transition-colors hover:text-[#FC8019]"
            >
              <RotateCcw className="h-3 w-3" />
              Reset Demo
            </button>
          ) : (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  resetDemo();
                  setConfirmReset(false);
                }}
                className="whitespace-nowrap font-semibold text-[#C25A06] underline underline-offset-2"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="whitespace-nowrap text-[#78716C] hover:text-[#1C1917]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Top Navigation Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FFFDF9]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => navigate('discover')}
            className="whitespace-nowrap shrink-0 text-left text-[18px] font-extrabold tracking-tight text-[#1C1917] transition-opacity hover:opacity-85"
          >
            Swiggy <span className="text-[#FC8019]">Campus Pods</span>
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                    active ? 'text-[#1C1917]' : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                  {item.id === 'my-pods' && myJoinedCount > 0 && (
                    <span className="ml-1 text-xs font-semibold tabular-nums text-[#FC8019]">
                      ({myJoinedCount})
                    </span>
                  )}
                  <span
                    className={`absolute inset-x-0 -bottom-[20px] h-[2px] bg-[#FC8019] transition-opacity ${
                      active ? 'opacity-100' : 'opacity-0'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => navigate('create')}
              className="inline-flex whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-[#FC8019] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
            >
              <Plus className="h-4 w-4" />
              Create Pod
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
        {children}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="hidden border-t border-stone-200/80 bg-[#F7F4EE]/70 md:block">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-[#57534E]">
          <div>
            <p className="font-semibold text-[#1C1917]">Swiggy Campus Pods · Adamas University Concept Demo</p>
            <p className="mt-0.5 text-[#78716C]">
              All restaurants, menus, savings estimates, and pilot charts use simulated demonstration data saved locally in your browser.
            </p>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('insights')}
              className="whitespace-nowrap font-medium hover:text-[#1C1917]"
            >
              Campus Insights
            </button>
            <button
              type="button"
              onClick={() => navigate('restaurants')}
              className="whitespace-nowrap font-medium hover:text-[#1C1917]"
            >
              Demo Menus
            </button>
            <button
              type="button"
              onClick={() => resetDemo()}
              className="inline-flex whitespace-nowrap items-center gap-1 font-semibold text-[#C25A06] hover:text-[#9A4603]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Demo Data
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (height ~60px, well under 15% cap) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-[#FFFDF9]/98 backdrop-blur-md md:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? 'text-[#FC8019]' : 'text-[#57534E]'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" />
                <span className="truncate">{item.id === 'restaurants' ? 'Menu' : item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => navigate('create')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
              view === 'create' ? 'text-[#FC8019]' : 'text-[#1C1917]'
            }`}
          >
            <Plus className="h-[19px] w-[19px]" />
            <span>Create</span>
          </button>
        </div>
      </nav>

      {/* Non-blocking Toast Stack */}
      <div
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex w-full max-w-xs flex-col gap-2 md:bottom-6 md:right-6"
        aria-live="polite"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto animate-panel flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg ${
              toast.tone === 'success'
                ? 'border-[#1B8A5A]/25 bg-[#1C1917] text-white'
                : toast.tone === 'warning'
                ? 'border-amber-300 bg-[#FFF8EB] text-[#78350F]'
                : 'border-stone-200 bg-[#1C1917] text-white'
            }`}
          >
            <p className="leading-relaxed">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss message"
              className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
