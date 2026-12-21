import { Users } from 'lucide-react';
import { usePods } from '../context/PodsContext';
import type { Pod } from '../types';

interface PersonaSwitcherProps {
  pod?: Pod | null;
  compact?: boolean;
  label?: string;
}

export function PersonaSwitcher({
  pod,
  compact = false,
  label = 'Simulated demo student',
}: PersonaSwitcherProps) {
  const { profiles, activeUser, setActiveUser } = usePods();

  return (
    <div
      className={`rounded-xl border border-stone-200/80 bg-[#F7F4EE]/75 ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-[#57534E]">
          <Users className="h-3.5 w-3.5 text-[#C25A06]" />
          <span>{label}</span>
          <span className="text-[11px] text-[#78716C]">· demo only</span>
        </div>
        {pod && (
          <span className="text-[11px] text-[#78716C]">
            Switch to test multi-student carts without losing items
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {profiles.map((profile) => {
          const isActive = profile.id === activeUser.id;
          const memberMatch = pod?.members.find((m) => m.id === profile.id);
          const roleNote = memberMatch
            ? memberMatch.role === 'host'
              ? 'Host'
              : 'Joined'
            : pod
            ? 'Not in pod'
            : '';

          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => setActiveUser(profile.id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                isActive
                  ? 'border-[#FC8019] bg-white text-[#1C1917] shadow-sm'
                  : 'border-transparent bg-white/60 text-[#57534E] hover:border-stone-200 hover:bg-white hover:text-[#1C1917]'
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  isActive ? 'bg-[#FC8019] text-white' : 'bg-stone-200/80 text-[#57534E]'
                }`}
              >
                {profile.initials}
              </span>
              <span className="whitespace-nowrap">{profile.name.split(' ')[0]}</span>
              {roleNote && (
                <span
                  className={`text-[10px] font-normal ${
                    roleNote === 'Host'
                      ? 'text-[#C25A06]'
                      : roleNote === 'Joined'
                      ? 'text-[#1B8A5A]'
                      : 'text-[#78716C]'
                  }`}
                >
                  ({roleNote})
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
