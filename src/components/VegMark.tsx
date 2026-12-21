export function VegMark({ isVeg, className = '' }: { isVeg: boolean; className?: string }) {
  return (
    <span
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border ${
        isVeg ? 'border-[#1B8A5A]' : 'border-[#B4412E]'
      } ${className}`}
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      aria-label={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span
        className={`h-2 w-2 rounded-full ${isVeg ? 'bg-[#1B8A5A]' : 'bg-[#B4412E]'}`}
      />
    </span>
  );
}
