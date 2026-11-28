import React from 'react';
import type { EnemyWeaponType, ShinobiBagInventory } from '../types/pgf';
import type { Translations } from '../game/localization';

export type WeaponSlotId = 'katana' | EnemyWeaponType;

interface PartialWeaponMap {
  bat?: { charges: number; maxCharges: number };
  ninjato?: { charges: number; maxCharges: number };
  rifle?: { charges: number; maxCharges: number };
  knuckle?: { charges: number; maxCharges: number };
}

interface WeaponWheelHudProps {
  t: Translations;
  bag: ShinobiBagInventory;
  activeWeapon: { type: EnemyWeaponType; charges: number; maxCharges: number } | null;
  partialWeapons: PartialWeaponMap;
  onSelectSlot: (slot: WeaponSlotId) => void;
}

const WeaponGlyph: React.FC<{ slot: WeaponSlotId; className?: string }> = ({ slot, className = 'w-5 h-5' }) => {
  switch (slot) {
    case 'katana':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 19.5L8.2 15.8M8.2 15.8L7 14.6M8.2 15.8L9.4 17M8.8 15.2C12.2 12.1 16.4 7.7 19.8 3.6C17.4 4.4 13.6 7.8 9.9 11.7L7.5 14.1"
            stroke="currentColor"
            strokeWidth="1.85"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'bat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 19.5L6.5 17.5M6.5 17.5L16.8 5.2C17.5 4.4 18.8 4.4 19.4 5.1C20.1 5.8 20 7 19.2 7.7L7.8 18.2L6.5 17.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="4.8" cy="19.2" r="1.2" fill="currentColor" />
        </svg>
      );
    case 'ninjato':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 19.5L8 16M6.8 14.8L9.2 17.2M8.3 15.7L19.5 4.5L16.5 4.5L7.6 13.4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rifle':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M3 13.5H7.2L8.4 16.5H10.3L9.8 13.5H14.5L15.4 16.2L17.2 16L16.5 13.5H21V11.2H16.2L15.2 9.4H9.4L8.2 11.2H4.2L3 13.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M11 9.2V7.6H13.6V9.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'knuckle':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="6.2" cy="10.2" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <circle cx="10.1" cy="8.8" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <circle cx="14.1" cy="9.2" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <circle cx="17.8" cy="11.1" r="2.1" stroke="currentColor" strokeWidth="1.65" />
          <path
            d="M6 12.6C7 15.8 9.2 17 12.2 17C15.1 17 17.2 15.6 18 13.2"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

export const WeaponWheelHud: React.FC<WeaponWheelHudProps> = ({
  t,
  bag,
  activeWeapon,
  partialWeapons,
  onSelectSlot,
}) => {
  const slots: Array<{
    id: WeaponSlotId;
    label: string;
    fullTitle: string;
    bagCount: number;
    isSelected: boolean;
    chargesText: string | null;
    chargeRatio: number;
  }> = [
    {
      id: 'katana',
      label: t.weaponShortKatana,
      fullTitle: t.katanaName,
      bagCount: 1,
      isSelected: activeWeapon === null,
      chargesText: '∞',
      chargeRatio: 1,
    },
    {
      id: 'bat',
      label: t.weaponShortBat,
      fullTitle: t.bagBatTitle,
      bagCount:
        bag.bats +
        (activeWeapon?.type === 'bat' ? 1 : 0) +
        (partialWeapons.bat && partialWeapons.bat.charges > 0 && activeWeapon?.type !== 'bat' ? 1 : 0),
      isSelected: activeWeapon?.type === 'bat',
      chargesText:
        activeWeapon?.type === 'bat'
          ? `${activeWeapon.charges}/${activeWeapon.maxCharges}`
          : partialWeapons.bat && partialWeapons.bat.charges > 0
          ? `${partialWeapons.bat.charges}/${partialWeapons.bat.maxCharges}`
          : null,
      chargeRatio:
        activeWeapon?.type === 'bat'
          ? activeWeapon.charges / Math.max(1, activeWeapon.maxCharges)
          : partialWeapons.bat
          ? partialWeapons.bat.charges / Math.max(1, partialWeapons.bat.maxCharges)
          : 1,
    },
    {
      id: 'ninjato',
      label: t.weaponShortNinjato,
      fullTitle: t.bagNinjatoTitle,
      bagCount:
        bag.ninjatos +
        (activeWeapon?.type === 'ninjato' ? 1 : 0) +
        (partialWeapons.ninjato && partialWeapons.ninjato.charges > 0 && activeWeapon?.type !== 'ninjato' ? 1 : 0),
      isSelected: activeWeapon?.type === 'ninjato',
      chargesText:
        activeWeapon?.type === 'ninjato'
          ? `${activeWeapon.charges}/${activeWeapon.maxCharges}`
          : partialWeapons.ninjato && partialWeapons.ninjato.charges > 0
          ? `${partialWeapons.ninjato.charges}/${partialWeapons.ninjato.maxCharges}`
          : null,
      chargeRatio:
        activeWeapon?.type === 'ninjato'
          ? activeWeapon.charges / Math.max(1, activeWeapon.maxCharges)
          : partialWeapons.ninjato
          ? partialWeapons.ninjato.charges / Math.max(1, partialWeapons.ninjato.maxCharges)
          : 1,
    },
    {
      id: 'rifle',
      label: t.weaponShortRifle,
      fullTitle: t.bagRifleTitle,
      bagCount:
        bag.rifles +
        (activeWeapon?.type === 'rifle' ? 1 : 0) +
        (partialWeapons.rifle && partialWeapons.rifle.charges > 0 && activeWeapon?.type !== 'rifle' ? 1 : 0),
      isSelected: activeWeapon?.type === 'rifle',
      chargesText:
        activeWeapon?.type === 'rifle'
          ? `${activeWeapon.charges}/${activeWeapon.maxCharges}`
          : partialWeapons.rifle && partialWeapons.rifle.charges > 0
          ? `${partialWeapons.rifle.charges}/${partialWeapons.rifle.maxCharges}`
          : null,
      chargeRatio:
        activeWeapon?.type === 'rifle'
          ? activeWeapon.charges / Math.max(1, activeWeapon.maxCharges)
          : partialWeapons.rifle
          ? partialWeapons.rifle.charges / Math.max(1, partialWeapons.rifle.maxCharges)
          : 1,
    },
    {
      id: 'knuckle',
      label: t.weaponShortKnuckle,
      fullTitle: t.bagKnuckleTitle,
      bagCount:
        bag.knuckles +
        (activeWeapon?.type === 'knuckle' ? 1 : 0) +
        (partialWeapons.knuckle && partialWeapons.knuckle.charges > 0 && activeWeapon?.type !== 'knuckle' ? 1 : 0),
      isSelected: activeWeapon?.type === 'knuckle',
      chargesText:
        activeWeapon?.type === 'knuckle'
          ? `${activeWeapon.charges}/${activeWeapon.maxCharges}`
          : partialWeapons.knuckle && partialWeapons.knuckle.charges > 0
          ? `${partialWeapons.knuckle.charges}/${partialWeapons.knuckle.maxCharges}`
          : null,
      chargeRatio:
        activeWeapon?.type === 'knuckle'
          ? activeWeapon.charges / Math.max(1, activeWeapon.maxCharges)
          : partialWeapons.knuckle
          ? partialWeapons.knuckle.charges / Math.max(1, partialWeapons.knuckle.maxCharges)
          : 1,
    },
  ];

  const selectedSlot = slots.find((s) => s.isSelected) || slots[0];
  const radius = 21;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-end gap-1.5 select-none">
      {/* Compact Selected Weapon & Cycle Hint Readout */}
      <div className="flex items-center gap-2 bg-[#070b16]/85 backdrop-blur-md border border-white/10 shinobi-bevel-sm px-2.5 py-1 shadow-lg text-[11px]">
        <span
          className={`font-bold tracking-wide whitespace-nowrap ${
            selectedSlot.id === 'katana' ? 'text-cyan-300' : 'text-amber-300'
          }`}
        >
          {selectedSlot.fullTitle}
        </span>
        {selectedSlot.chargesText && (
          <>
            <span className="text-white/25" aria-hidden="true">·</span>
            <span className="font-mono font-bold text-slate-200 tabular-nums whitespace-nowrap">
              {selectedSlot.chargesText}
            </span>
          </>
        )}
        <span className="text-white/25 hidden sm:inline" aria-hidden="true">·</span>
        <span className="text-[10px] font-mono text-slate-400 whitespace-nowrap hidden sm:inline">
          {t.weaponCycleHint}
        </span>
      </div>

      {/* 5 Circular Weapon Slots */}
      <div className="flex items-center gap-2 bg-[#070b16]/75 backdrop-blur-md border border-white/10 rounded-full px-2.5 py-1.5 shadow-2xl">
        {slots.map((slot) => {
          const isAvailable = slot.id === 'katana' || slot.bagCount > 0;
          const isKatanaSelected = slot.isSelected && slot.id === 'katana';
          const isTrophySelected = slot.isSelected && slot.id !== 'katana';
          const dashOffset = circumference * (1 - Math.max(0, Math.min(1, slot.chargeRatio)));

          return (
            <button
              key={slot.id}
              type="button"
              disabled={!isAvailable}
              onClick={() => isAvailable && onSelectSlot(slot.id)}
              title={`${slot.fullTitle}${slot.chargesText ? ` (${slot.chargesText})` : ` (${slot.bagCount})`}`}
              aria-label={slot.fullTitle}
              aria-pressed={slot.isSelected}
              className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isKatanaSelected
                  ? 'bg-cyan-950/90 text-cyan-200 border border-cyan-400 scale-110 shadow-[0_0_16px_rgba(34,211,238,0.42)] cursor-pointer'
                  : isTrophySelected
                  ? 'bg-amber-950/90 text-amber-200 border border-amber-400 scale-110 shadow-[0_0_16px_rgba(245,158,11,0.45)] cursor-pointer'
                  : isAvailable
                  ? 'bg-[#0d1629]/90 text-amber-100 border border-amber-400/45 hover:border-amber-300 hover:scale-105 cursor-pointer'
                  : 'bg-[#090d18]/75 text-slate-500 border border-white/10 opacity-50 cursor-default'
              }`}
            >
              {/* Active Durability / Magazine Ring */}
              {slot.isSelected && slot.id !== 'katana' && (
                <svg
                  className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                  viewBox="0 0 46 46"
                  aria-hidden="true"
                >
                  <circle
                    cx="23"
                    cy="23"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="2.5"
                  />
                  <circle
                    cx="23"
                    cy="23"
                    r={radius}
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
              )}

              <WeaponGlyph slot={slot.id} className="w-5 h-5" />

              {/* Bottom-Right Count Badge (0 grayed out, ∞ for Katana) */}
              <span
                className={`absolute -bottom-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center text-[10px] font-mono font-extrabold tabular-nums border ${
                  isKatanaSelected
                    ? 'bg-cyan-500 text-slate-950 border-cyan-200'
                    : isTrophySelected
                    ? 'bg-amber-400 text-slate-950 border-amber-100'
                    : isAvailable
                    ? 'bg-slate-900 text-amber-300 border-amber-400/50'
                    : 'bg-slate-900 text-slate-500 border-white/15'
                }`}
              >
                {slot.id === 'katana' ? '∞' : slot.bagCount}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
