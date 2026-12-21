import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface FoodImageProps {
  src?: string;
  alt: string;
  title?: string;
  subtitle?: string;
  className?: string;
  accentTone?: string;
}

export function FoodImage({
  src,
  alt,
  title,
  subtitle,
  className = '',
  accentTone,
}: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const isBengali = accentTone === 'bengali';
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden p-5 text-center ${
          isBengali
            ? 'bg-gradient-to-br from-[#2C1E14] via-[#4A2B18] to-[#8A4414] text-[#FFFDF9]'
            : 'bg-gradient-to-br from-[#FFF3E8] via-[#FDE6D0] to-[#F7D7B8] text-[#1C1917]'
        } ${className}`}
        role="img"
        aria-label={alt}
      >
        {/* Subtle decorative geometric plates */}
        <div
          className={`pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full border ${
            isBengali ? 'border-white/15' : 'border-[#FC8019]/20'
          }`}
          aria-hidden="true"
        />
        <div
          className={`pointer-events-none absolute -bottom-10 -left-10 h-36 w-36 rounded-full border ${
            isBengali ? 'border-white/10' : 'border-[#FC8019]/15'
          }`}
          aria-hidden="true"
        />
        <div
          className={`relative mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl ${
            isBengali ? 'bg-[#FC8019]/90 text-white' : 'bg-[#FC8019]/15 text-[#FC8019]'
          }`}
        >
          <UtensilsCrossed className="h-5 w-5" />
        </div>
        {title && (
          <p className="relative max-w-[85%] text-base font-bold leading-snug tracking-tight">
            {title}
          </p>
        )}
        {subtitle && (
          <p
            className={`relative mt-1 max-w-[85%] text-xs ${
              isBengali ? 'text-white/75' : 'text-[#57534E]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
