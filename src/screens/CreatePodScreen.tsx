import React, { useMemo, useState } from 'react';
import { ArrowLeft, Clock, MapPin, Users } from 'lucide-react';
import { CUISINES, ORDERING_SLOTS, PICKUP_LOCATIONS } from '../data/seedData';
import { CuisineType, OrderingSlot } from '../types';
import { usePods } from '../context/PodsContext';
import { formatINR } from '../utils/calculations';
import { FoodImage } from '../components/FoodImage';

export function CreatePodScreen() {
  const { restaurants, activeUser, createPod, navigate, selectedRestaurantId } = usePods();

  const initialRestaurant =
    restaurants.find((r) => r.id === selectedRestaurantId) ?? restaurants[0];

  const [title, setTitle] = useState('');
  const [restaurantId, setRestaurantId] = useState(initialRestaurant.id);
  const [cuisine, setCuisine] = useState<CuisineType>(initialRestaurant.cuisine);
  const [budgetPerPerson, setBudgetPerPerson] = useState<number>(180);
  const [orderingSlot, setOrderingSlot] = useState<OrderingSlot>('Dinner');
  const [cutoffTime, setCutoffTime] = useState('8:30 PM');
  const [maxMembers, setMaxMembers] = useState<number>(5);
  const [pickupLocation, setPickupLocation] = useState<string>(activeUser.hostelOrBlock || PICKUP_LOCATIONS[0]);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const selectedRestaurant = useMemo(
    () => restaurants.find((r) => r.id === restaurantId) ?? restaurants[0],
    [restaurantId, restaurants]
  );

  const handleRestaurantChange = (nextId: string) => {
    setRestaurantId(nextId);
    const found = restaurants.find((r) => r.id === nextId);
    if (found) setCuisine(found.cuisine);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (title.trim().length < 4) {
      nextErrors.title = 'Enter a short pod name (at least 4 characters).';
    }
    if (!Number.isFinite(budgetPerPerson) || budgetPerPerson < 50 || budgetPerPerson > 1000) {
      nextErrors.budget = 'Budget per person should be between ₹50 and ₹1,000.';
    }
    if (!cutoffTime.trim()) {
      nextErrors.cutoffTime = 'Add an order cutoff time (e.g., 8:30 PM).';
    }
    if (maxMembers < 2 || maxMembers > 10) {
      nextErrors.maxMembers = 'Group capacity must be between 2 and 10 students.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const created = createPod({
      title,
      restaurantId,
      cuisine,
      budgetPerPerson,
      orderingSlot,
      cutoffTime,
      maxMembers,
      pickupLocation,
      note,
    });
    navigate('pod-detail', { podId: created.id });
  };

  const estDeliverySplit = Math.ceil(selectedRestaurant.deliveryFee / Math.max(1, maxMembers));

  return (
    <div className="animate-panel space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('discover')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#57534E] transition-colors hover:text-[#1C1917]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Discover
          </button>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1C1917] sm:text-3xl">
            Create a Campus Pod
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Hosting as <strong className="font-semibold text-[#1C1917]">{activeUser.name}</strong> ({activeUser.department}, {activeUser.year}). Stored locally in this demo.
          </p>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Form Column */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-2xl border border-stone-200/80 bg-white p-5 sm:p-7 lg:col-span-7"
        >
          <div>
            <label htmlFor="pod-title" className="block text-sm font-semibold text-[#1C1917]">
              Pod name
            </label>
            <input
              id="pod-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Block 1 Post-Lab Biryani Pool"
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
            {errors.title && <p className="mt-1 text-xs font-medium text-[#B4412E]">{errors.title}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pod-restaurant" className="block text-sm font-semibold text-[#1C1917]">
                Restaurant (demo catalogue)
              </label>
              <select
                id="pod-restaurant"
                value={restaurantId}
                onChange={(e) => handleRestaurantChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              >
                {restaurants.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.cuisine})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pod-cuisine" className="block text-sm font-semibold text-[#1C1917]">
                Cuisine category
              </label>
              <select
                id="pod-cuisine"
                value={cuisine}
                onChange={(e) => setCuisine(e.target.value as CuisineType)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              >
                {CUISINES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="pod-budget" className="block text-sm font-semibold text-[#1C1917]">
                Budget / student (₹)
              </label>
              <input
                id="pod-budget"
                type="number"
                min={50}
                max={1000}
                step={10}
                value={budgetPerPerson}
                onChange={(e) => setBudgetPerPerson(Number(e.target.value))}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm tabular-nums text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              />
              {errors.budget && <p className="mt-1 text-xs font-medium text-[#B4412E]">{errors.budget}</p>}
            </div>

            <div>
              <label htmlFor="pod-slot" className="block text-sm font-semibold text-[#1C1917]">
                Ordering window
              </label>
              <select
                id="pod-slot"
                value={orderingSlot}
                onChange={(e) => setOrderingSlot(e.target.value as OrderingSlot)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              >
                {ORDERING_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pod-cutoff" className="block text-sm font-semibold text-[#1C1917]">
                Cutoff time
              </label>
              <input
                id="pod-cutoff"
                type="text"
                value={cutoffTime}
                onChange={(e) => setCutoffTime(e.target.value)}
                placeholder="8:30 PM"
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm tabular-nums text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              />
              {errors.cutoffTime && <p className="mt-1 text-xs font-medium text-[#B4412E]">{errors.cutoffTime}</p>}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pod-pickup" className="block text-sm font-semibold text-[#1C1917]">
                Adamas pickup location
              </label>
              <select
                id="pod-pickup"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
              >
                {PICKUP_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pod-size" className="block text-sm font-semibold text-[#1C1917]">
                Group size capacity: <span className="tabular-nums text-[#FC8019]">{maxMembers} students</span>
              </label>
              <input
                id="pod-size"
                type="range"
                min={2}
                max={10}
                value={maxMembers}
                onChange={(e) => setMaxMembers(Number(e.target.value))}
                className="mt-4 w-full accent-[#FC8019]"
              />
              <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#78716C]">
                <span>2 min</span>
                <span>10 max</span>
              </div>
              {errors.maxMembers && <p className="mt-1 text-xs font-medium text-[#B4412E]">{errors.maxMembers}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="pod-note" className="block text-sm font-semibold text-[#1C1917]">
              Coordinator note <span className="font-normal text-[#78716C]">(optional)</span>
            </label>
            <textarea
              id="pod-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Collecting orders after the 5 PM lecture. Aiming for free delivery threshold."
              className="mt-1.5 w-full resize-none rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#78716C] focus:border-[#FC8019] focus:outline-none focus:ring-2 focus:ring-[#FC8019]/15"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-stone-100 pt-5">
            <button
              type="button"
              onClick={() => navigate('discover')}
              className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#1C1917] transition-colors hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#FC8019] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#E56F0C]"
            >
              Publish Demo Pod
            </button>
          </div>
        </form>

        {/* Live Preview Column */}
        <aside className="space-y-4 lg:col-span-5">
          <p className="text-xs font-semibold text-[#78716C]">Live card preview</p>
          <div className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F4EE]">
              <FoodImage
                src={selectedRestaurant.image}
                alt={selectedRestaurant.name}
                title={selectedRestaurant.name}
                subtitle={`${selectedRestaurant.cuisine} · Demo`}
                accentTone={selectedRestaurant.accentTone}
                className="h-full w-full"
              />
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/65 via-black/25 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                <span className="text-xs font-medium">{selectedRestaurant.name}</span>
                <span className="text-xs font-semibold tabular-nums">
                  Budget {formatINR(budgetPerPerson || 0)}
                </span>
              </div>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between text-xs text-[#78716C]">
                <span>
                  {cuisine} <span aria-hidden="true">·</span> {orderingSlot}
                </span>
                <span className="font-semibold text-[#C25A06]">Open</span>
              </div>
              <h3 className="mt-1.5 text-base font-bold text-[#1C1917]">
                {title.trim() || 'Your campus pod name'}
              </h3>
              <div className="mt-2.5 space-y-1.5 text-[13px] text-[#57534E]">
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-[#78716C]" />
                  {pickupLocation}
                </p>
                <p className="flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-[#78716C]" />
                  Order cutoff: {cutoffTime || '8:30 PM'}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1 font-medium tabular-nums">
                  <Users className="h-3.5 w-3.5 text-[#78716C]" />
                  1/{maxMembers} joined
                </span>
                <span className="tabular-nums">
                  Est. delivery if full:{' '}
                  <strong className="text-[#1C1917]">{formatINR(estDeliverySplit)}/ea</strong>
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200/80 bg-[#F7F4EE] p-4 text-xs leading-relaxed text-[#57534E]">
            <p className="font-semibold text-[#1C1917]">How group savings work in this demo</p>
            <p className="mt-1">
              {selectedRestaurant.name} waives its <strong className="tabular-nums text-[#1C1917]">{formatINR(selectedRestaurant.deliveryFee)}</strong> delivery fee above{' '}
              <strong className="tabular-nums text-[#1C1917]">{formatINR(selectedRestaurant.freeDeliveryThreshold)}</strong> and applies a{' '}
              <strong className="tabular-nums text-[#1C1917]">{formatINR(selectedRestaurant.discountAmount)}</strong> coupon above{' '}
              <strong className="tabular-nums text-[#1C1917]">{formatINR(selectedRestaurant.discountThreshold)}</strong>.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
