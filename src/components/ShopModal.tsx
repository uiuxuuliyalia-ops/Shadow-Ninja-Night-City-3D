import React, { useEffect, useState } from 'react';
import {
  X,
  Coins,
  Shield,
  Zap,
  Crosshair,
  Gem,
  Check,
  Lock,
  Tv,
  CreditCard,
  Sparkles,
  ArrowUpRight,
  Backpack,
  Heart,
  Cloud,
  Sword,
  Hammer,
  Target,
} from 'lucide-react';
import { Language, translations } from '../game/localization';
import { SuitType } from '../game/NinjaModel';
import {
  ARSENAL_PRICES,
  BAG_ITEM_CONFIG,
  REWARDED_AD_SHOP_COINS,
  SKILL_CATALOG,
  SUIT_CATALOG,
  USD_COIN_PACKS,
} from '../game/saveSystem';
import type {
  BagItemKey,
  EnemyWeaponType,
  ShinobiBagInventory,
  SkillKey,
  SkillLevels,
  UsdCoinPack,
} from '../types/pgf';
import { useMenuScale } from './useMenuScale';

interface ShopModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: Language;
  coins: number;
  level: number;
  unlockedSuits: SuitType[];
  activeSuit: SuitType;
  skills: SkillLevels;
  shurikensCount: number;
  maxShurikens: number;
  smokeCount: number;
  maxSmoke: number;
  bag: ShinobiBagInventory;
  health: number;
  maxHealth: number;
  playerArmor: number;
  activeWeapon: { type: EnemyWeaponType; charges: number; maxCharges: number } | null;
  onBuyOrEquipSuit: (suit: SuitType, price: number) => void;
  onUpgradeSkill: (skill: SkillKey, cost: number) => void;
  onBuyShurikens: () => void;
  onBuySmoke: () => void;
  onUseBagItem: (item: BagItemKey) => void;
  onUnequipWeapon: () => void;
  onSellBagItem: (item: BagItemKey) => void;
  onRequestTreasuryAd: () => void;
  onOpenCheckout: (pack: UsdCoinPack) => void;
  initialTab?: 'armors' | 'skills' | 'arsenal' | 'bag' | 'treasury';
}

export const ShopModal: React.FC<ShopModalProps> = ({
  isOpen,
  onClose,
  currentLang,
  coins,
  level,
  unlockedSuits,
  activeSuit,
  skills,
  shurikensCount,
  maxShurikens,
  smokeCount,
  maxSmoke,
  bag,
  health,
  maxHealth,
  playerArmor,
  activeWeapon,
  onBuyOrEquipSuit,
  onUpgradeSkill,
  onBuyShurikens,
  onBuySmoke,
  onUseBagItem,
  onUnequipWeapon,
  onSellBagItem,
  onRequestTreasuryAd,
  onOpenCheckout,
  initialTab = 'armors',
}) => {
  const [activeTab, setActiveTab] = useState<'armors' | 'skills' | 'arsenal' | 'bag' | 'treasury'>(initialTab);
  const { scale, isCompactMobile } = useMenuScale(800, 640, 20);
  const t = translations[currentLang];
  const totalBagItems =
    bag.bats +
    bag.ninjatos +
    bag.rifles +
    bag.knuckles +
    bag.healingElixirs +
    bag.armorPlates +
    bag.spareShurikens +
    bag.spareSmokeBombs;

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const getSuitMeta = (suit: SuitType) => {
    switch (suit) {
      case 'shadow':
        return { name: t.suitShadow, desc: t.suitShadowDesc, tag: 'SHADOW', accent: 'text-cyan-300 border-cyan-400/55 bg-cyan-950/35' };
      case 'ronin':
        return { name: t.suitRonin, desc: t.suitRoninDesc, tag: 'RONIN', accent: 'text-amber-400 border-amber-500/50 bg-amber-950/35' };
      case 'ghost':
        return { name: t.suitGhost, desc: t.suitGhostDesc, tag: 'GHOST', accent: 'text-sky-300 border-sky-400/50 bg-sky-950/35' };
      case 'oni':
        return { name: t.suitOni, desc: t.suitOniDesc, tag: 'ONI', accent: 'text-amber-300 border-amber-500/55 bg-amber-950/35' };
      case 'neon':
        return { name: t.suitNeon, desc: t.suitNeonDesc, tag: 'NEON', accent: 'text-emerald-400 border-emerald-400/50 bg-emerald-950/35' };
    }
  };

  const getSkillMeta = (key: SkillKey) => {
    switch (key) {
      case 'vitality':
        return { title: t.skillVitality, desc: t.skillVitalityDesc, unit: 'HP', bonusPerRank: 20 };
      case 'katanaMastery':
        return { title: t.skillKatana, desc: t.skillKatanaDesc, unit: '%', bonusPerRank: 15 };
      case 'shinobiAgility':
        return { title: t.skillAgility, desc: t.skillAgilityDesc, unit: '%', bonusPerRank: 8 };
      case 'gearCapacity':
        return { title: t.skillGear, desc: t.skillGearDesc, unit: '', bonusPerRank: 1 };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-[#03050b]/85 backdrop-blur-xl select-none overflow-hidden">
      <div
        style={
          isCompactMobile
            ? undefined
            : {
                width: 800,
                maxHeight: 625,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
              }
        }
        className={`relative p-[1px] shinobi-panel bg-gradient-to-br from-cyan-400/50 via-slate-700/35 to-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.95)] flex flex-col shrink-0 ${
          isCompactMobile ? 'w-full max-h-[92dvh]' : ''
        }`}
      >
        <div className="shinobi-panel bg-[#070b16]/96 bg-shoji-grid overflow-hidden flex flex-col flex-1 min-h-0">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0a1020]/90 border-b border-cyan-500/15 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-shinobi text-xl sm:text-2xl tracking-wider text-cyan-300 flex items-center gap-2">
              <Gem className="w-5 h-5 text-amber-400 shrink-0" />
              <span data-pgf="shop">{t.shopTitle}</span>
            </h2>
            <p className="text-[11px] text-slate-400 tracking-wide">{t.shopSubtitle}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-3 py-1.5 shinobi-bevel-sm bg-slate-900 border border-cyan-500/25 text-xs font-mono font-bold text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
              <span>{t.level}</span>
              <span>{level}</span>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 shinobi-bevel-sm bg-amber-950/45 border border-amber-400/40 text-xs font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{coins.toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-white/10 shinobi-bevel-sm transition-colors shrink-0 cursor-pointer"
              title={t.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-5 pt-2.5 border-b border-cyan-500/15 bg-[#050811]/70 overflow-x-auto shinobi-no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveTab('armors')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'armors'
                ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            {t.tabArmors}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('skills')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'skills'
                ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {t.tabSkills}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('arsenal')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'arsenal'
                ? 'bg-[#0b1224] text-emerald-300 border-t border-x border-emerald-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            {t.tabArsenal}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('bag')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              activeTab === 'bag'
                ? 'bg-[#0b1224] text-sky-300 border-t border-x border-sky-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Backpack className="w-3.5 h-3.5" />
            <span>{totalBagItems > 0 ? `${t.tabBag} (${totalBagItems})` : t.tabBag}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('treasury')}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'treasury'
                ? 'bg-[#0b1224] text-amber-300 border-t border-x border-amber-400/35'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Coins className="w-3.5 h-3.5" />
            {t.tabTreasury}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto shinobi-scroll p-4 sm:p-5 text-white space-y-4">
          {/* ARMORS TAB */}
          {activeTab === 'armors' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {SUIT_CATALOG.map((item) => {
                const isUnlocked = unlockedSuits.includes(item.id);
                const isEquipped = activeSuit === item.id;
                const canAfford = coins >= item.price;
                const meta = getSuitMeta(item.id);

                return (
                  <div
                    key={item.id}
                    className={`p-3.5 shinobi-bevel-sm border flex flex-col justify-between transition-colors ${
                      isEquipped ? meta.accent : 'bg-[#0b1121] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-shinobi text-base font-bold tracking-wider">{meta.tag}</span>
                        {isEquipped ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">
                            {t.equipped}
                          </span>
                        ) : isUnlocked ? (
                          <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 text-[10px] font-mono font-bold whitespace-nowrap shrink-0">
                            {t.unlocked}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-950/60 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold tabular-nums whitespace-nowrap shrink-0">
                            <Lock className="w-3 h-3" />
                            {item.price}
                          </span>
                        )}
                      </div>

                      <h4 className="font-bold text-sm text-white mt-1.5">{meta.name}</h4>
                      <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{meta.desc}</p>
                    </div>

                    <button
                      type="button"
                      disabled={isEquipped || (!isUnlocked && !canAfford)}
                      onClick={() => onBuyOrEquipSuit(item.id, item.price)}
                      className={`mt-3 w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isEquipped
                          ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : isUnlocked
                          ? 'bg-white/10 hover:bg-white/20 text-white'
                          : canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-white/5 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isEquipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {t.equipped}
                        </>
                      ) : isUnlocked ? (
                        t.equip
                      ) : (
                        <>
                          <Coins className="w-3.5 h-3.5" />
                          <span>{t.buy} · {item.price}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* SKILLS TAB */}
          {activeTab === 'skills' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {SKILL_CATALOG.map((skill) => {
                const rank = skills[skill.key] || 0;
                const isMax = rank >= skill.maxLevel;
                const cost = isMax ? 0 : skill.costs[rank];
                const canAfford = coins >= cost;
                const meta = getSkillMeta(skill.key);

                return (
                  <div
                    key={skill.key}
                    className="p-4 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-sm text-white">{meta.title}</h4>
                        <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                          LV {rank}/{skill.maxLevel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">{meta.desc}</p>

                      {/* Level Pips */}
                      <div className="flex items-center gap-1.5 mt-3">
                        {[...Array(skill.maxLevel)].map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-1.5 flex-1 rounded-sm ${
                              idx < rank ? 'bg-cyan-400' : 'bg-white/10'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5 gap-2">
                      <span className="text-[11px] font-mono text-emerald-300 tabular-nums">
                        +{rank * meta.bonusPerRank}{meta.unit}
                      </span>

                      <button
                        type="button"
                        disabled={isMax || !canAfford}
                        onClick={() => onUpgradeSkill(skill.key, cost)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                          isMax
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 cursor-default'
                            : canAfford
                            ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950'
                            : 'bg-white/5 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? (
                          t.maxed
                        ) : (
                          <>
                            <Coins className="w-3.5 h-3.5" />
                            <span>{t.upgrade} · {cost}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ARSENAL TAB */}
          {activeTab === 'arsenal' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Shurikens */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-white">{t.shurikenPackTitle}</h4>
                    <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                      {shurikensCount} / {maxShurikens}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{t.shurikenPackDesc}</p>
                </div>

                <button
                  type="button"
                  disabled={shurikensCount >= maxShurikens || coins < ARSENAL_PRICES.shurikensPackCost}
                  onClick={onBuyShurikens}
                  className={`py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                    shurikensCount >= maxShurikens
                      ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 cursor-default'
                      : coins >= ARSENAL_PRICES.shurikensPackCost
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {shurikensCount >= maxShurikens ? (
                    t.full
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span>{t.refill} · {ARSENAL_PRICES.shurikensPackCost}</span>
                    </>
                  )}
                </button>
              </div>

              {/* Smoke Bombs */}
              <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-white">{t.smokePackTitle}</h4>
                    <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums whitespace-nowrap shrink-0">
                      {smokeCount} / {maxSmoke}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{t.smokePackDesc}</p>
                </div>

                <button
                  type="button"
                  disabled={smokeCount >= maxSmoke || coins < ARSENAL_PRICES.smokePackCost}
                  onClick={onBuySmoke}
                  className={`py-2 px-4 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors tabular-nums whitespace-nowrap shrink-0 ${
                    smokeCount >= maxSmoke
                      ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/30 cursor-default'
                      : coins >= ARSENAL_PRICES.smokePackCost
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-white/5 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {smokeCount >= maxSmoke ? (
                    t.full
                  ) : (
                    <>
                      <Coins className="w-3.5 h-3.5" />
                      <span>{t.refill} · {ARSENAL_PRICES.smokePackCost}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* BAG / POUCH TAB */}
          {activeTab === 'bag' && (
            <div className="space-y-4">
              {totalBagItems === 0 && !activeWeapon && (
                <div className="p-3.5 shinobi-bevel-sm bg-[#0b1121] border border-cyan-500/20 flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-cyan-300">{t.bagEmptyTitle}</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">{t.bagEmptyDesc}</p>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
                    {t.bagQuickHint}
                  </span>
                </div>
              )}

              {/* SUBSECTION 1: CAPTURED ENEMY WEAPONS */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {t.bagWeaponsSection}
                  </h4>
                  <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                    {t.bagQuickHint}
                  </span>
                </div>

                {activeWeapon && (
                  <div className="p-3 shinobi-bevel-sm bg-cyan-950/35 border border-cyan-400/50 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Zap className="w-4 h-4 text-cyan-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {t.bagEquippedWeapon}:{' '}
                          <span className="text-cyan-300">
                            {activeWeapon.type === 'bat'
                              ? t.bagBatTitle
                              : activeWeapon.type === 'ninjato'
                              ? t.bagNinjatoTitle
                              : activeWeapon.type === 'rifle'
                              ? t.bagRifleTitle
                              : t.bagKnuckleTitle}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-300 tabular-nums">
                          {activeWeapon.charges}/{activeWeapon.maxCharges}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onUnequipWeapon}
                      className="py-1.5 px-3 shinobi-bevel-sm text-xs font-bold bg-white/10 hover:bg-white/20 text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.bagUnequipWeaponBtn}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        key: 'bats' as BagItemKey,
                        weaponType: 'bat' as EnemyWeaponType,
                        title: t.bagBatTitle,
                        desc: t.bagBatDesc,
                        count: bag.bats,
                        charges: BAG_ITEM_CONFIG.bats.charges,
                        sellPrice: BAG_ITEM_CONFIG.bats.sellPrice,
                        icon: <Hammer className="w-4 h-4 text-amber-400 shrink-0" />,
                        accentBtn: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
                      },
                      {
                        key: 'ninjatos' as BagItemKey,
                        weaponType: 'ninjato' as EnemyWeaponType,
                        title: t.bagNinjatoTitle,
                        desc: t.bagNinjatoDesc,
                        count: bag.ninjatos,
                        charges: BAG_ITEM_CONFIG.ninjatos.charges,
                        sellPrice: BAG_ITEM_CONFIG.ninjatos.sellPrice,
                        icon: <Sword className="w-4 h-4 text-sky-400 shrink-0" />,
                        accentBtn: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
                      },
                      {
                        key: 'rifles' as BagItemKey,
                        weaponType: 'rifle' as EnemyWeaponType,
                        title: t.bagRifleTitle,
                        desc: t.bagRifleDesc,
                        count: bag.rifles,
                        charges: BAG_ITEM_CONFIG.rifles.charges,
                        sellPrice: BAG_ITEM_CONFIG.rifles.sellPrice,
                        icon: <Target className="w-4 h-4 text-lime-400 shrink-0" />,
                        accentBtn: 'bg-lime-400 hover:bg-lime-300 text-slate-950',
                      },
                      {
                        key: 'knuckles' as BagItemKey,
                        weaponType: 'knuckle' as EnemyWeaponType,
                        title: t.bagKnuckleTitle,
                        desc: t.bagKnuckleDesc,
                        count: bag.knuckles,
                        charges: BAG_ITEM_CONFIG.knuckles.charges,
                        sellPrice: BAG_ITEM_CONFIG.knuckles.sellPrice,
                        icon: <Zap className="w-4 h-4 text-rose-400 shrink-0" />,
                        accentBtn: 'bg-rose-500 hover:bg-rose-400 text-white',
                      },
                    ] as const
                  ).map((wep) => {
                    const isEquipped = activeWeapon?.type === wep.weaponType;
                    return (
                      <div
                        key={wep.key}
                        className={`p-3.5 shinobi-bevel-sm bg-[#0b1121] border flex flex-col justify-between gap-3 ${
                          isEquipped ? 'border-cyan-400/60' : 'border-white/10'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {wep.icon}
                              <h4 className="font-bold text-sm text-white truncate">{wep.title}</h4>
                            </div>
                            <span className="font-mono text-xs font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                              ×{wep.count}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{wep.desc}</p>
                          <div className="mt-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
                            {isEquipped
                              ? `${t.bagEquippedWeapon}: ${activeWeapon.charges}/${activeWeapon.maxCharges}`
                              : `${wep.charges} ${wep.weaponType === 'rifle' ? '×' : '⚡'}`}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                          <button
                            type="button"
                            disabled={wep.count <= 0}
                            onClick={() => onUseBagItem(wep.key)}
                            className={`flex-1 py-2 px-3 shinobi-bevel-sm text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              wep.count > 0
                                ? wep.accentBtn
                                : 'bg-white/5 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            {t.bagEquipWeaponBtn}
                          </button>

                          <button
                            type="button"
                            disabled={wep.count <= 0}
                            onClick={() => onSellBagItem(wep.key)}
                            className={`py-2 px-3 shinobi-bevel-sm text-xs font-bold flex items-center justify-center gap-1 transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                              wep.count > 0
                                ? 'bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-300'
                                : 'bg-white/5 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Coins className="w-3.5 h-3.5" />
                            <span>{t.bagSellBtn} · +{wep.sellPrice}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SUBSECTION 2: SUPPLIES */}
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  {t.bagSuppliesSection}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(
                    [
                      {
                        key: 'healingElixirs' as BagItemKey,
                        title: t.bagHealTitle,
                        desc: t.bagHealDesc,
                        count: bag.healingElixirs,
                        sellPrice: BAG_ITEM_CONFIG.healingElixirs.sellPrice,
                        actionLabel: t.bagUseBtn,
                        statusText: `${Math.round(health)}/${maxHealth} HP`,
                        canUse: bag.healingElixirs > 0 && health < maxHealth,
                        disabledHint: health >= maxHealth ? t.bagHpFullHint : undefined,
                        icon: <Heart className="w-4 h-4 text-emerald-400 shrink-0" />,
                        accentBtn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
                      },
                      {
                        key: 'armorPlates' as BagItemKey,
                        title: t.bagArmorTitle,
                        desc: t.bagArmorDesc,
                        count: bag.armorPlates,
                        sellPrice: BAG_ITEM_CONFIG.armorPlates.sellPrice,
                        actionLabel: t.bagUseBtn,
                        statusText: `${playerArmor}/100`,
                        canUse: bag.armorPlates > 0 && playerArmor < 100,
                        disabledHint: playerArmor >= 100 ? t.bagArmorFullHint : undefined,
                        icon: <Shield className="w-4 h-4 text-sky-400 shrink-0" />,
                        accentBtn: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
                      },
                      {
                        key: 'spareShurikens' as BagItemKey,
                        title: t.bagShurikenTitle,
                        desc: t.bagShurikenDesc,
                        count: bag.spareShurikens,
                        sellPrice: BAG_ITEM_CONFIG.spareShurikens.sellPrice,
                        actionLabel: t.bagRefillBeltBtn,
                        statusText: `${shurikensCount}/${maxShurikens}`,
                        canUse: bag.spareShurikens > 0 && shurikensCount < maxShurikens,
                        disabledHint: shurikensCount >= maxShurikens ? t.bagBeltFullHint : undefined,
                        icon: <Crosshair className="w-4 h-4 text-cyan-400 shrink-0" />,
                        accentBtn: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950',
                      },
                      {
                        key: 'spareSmokeBombs' as BagItemKey,
                        title: t.bagSmokeTitle,
                        desc: t.bagSmokeDesc,
                        count: bag.spareSmokeBombs,
                        sellPrice: BAG_ITEM_CONFIG.spareSmokeBombs.sellPrice,
                        actionLabel: t.bagRefillBeltBtn,
                        statusText: `${smokeCount}/${maxSmoke}`,
                        canUse: bag.spareSmokeBombs > 0 && smokeCount < maxSmoke,
                        disabledHint: smokeCount >= maxSmoke ? t.bagBeltFullHint : undefined,
                        icon: <Cloud className="w-4 h-4 text-emerald-300 shrink-0" />,
                        accentBtn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
                      },
                    ] as const
                  ).map((entry) => (
                    <div
                      key={entry.key}
                      className="p-3.5 shinobi-bevel-sm bg-[#0b1121] border border-white/10 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {entry.icon}
                            <h4 className="font-bold text-sm text-white truncate">{entry.title}</h4>
                          </div>
                          <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums whitespace-nowrap shrink-0">
                            ×{entry.count}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{entry.desc}</p>
                        <div className="mt-1.5 text-[11px] font-mono text-slate-300 tabular-nums">
                          {entry.statusText}
                          {entry.count > 0 && !entry.canUse && entry.disabledHint ? ` · ${entry.disabledHint}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                        <button
                          type="button"
                          disabled={!entry.canUse}
                          onClick={() => onUseBagItem(entry.key)}
                          className={`flex-1 py-2 px-3 shinobi-bevel-sm text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            entry.canUse
                              ? entry.accentBtn
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {entry.actionLabel}
                        </button>

                        <button
                          type="button"
                          disabled={entry.count <= 0}
                          onClick={() => onSellBagItem(entry.key)}
                          className={`py-2 px-3 shinobi-bevel-sm text-xs font-bold flex items-center justify-center gap-1 transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                            entry.count > 0
                              ? 'bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/45 text-amber-300'
                              : 'bg-white/5 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>{t.bagSellBtn} · +{entry.sellPrice}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TREASURY TAB (Rewarded Ad + USD Coin Packs) */}
          {activeTab === 'treasury' && (
            <div className="space-y-4">
              {/* Rewarded Ad Card */}
              <div className="p-4 shinobi-bevel-sm bg-gradient-to-r from-amber-950/45 via-[#0b1224] to-cyan-950/35 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 shinobi-bevel-sm bg-amber-500/20 border border-amber-400/40 text-amber-300 shrink-0">
                    <Tv className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-sm text-white">{t.watchAdCoins}</h4>
                      <span className="text-xs font-mono font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                        +{REWARDED_AD_SHOP_COINS} {t.coins}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">{t.watchAdDesc}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onRequestTreasuryAd}
                  className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shinobi-bevel-sm flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t.watchAdBtn} (+{REWARDED_AD_SHOP_COINS})</span>
                </button>
              </div>

              {/* Real-money USD Packs */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-2.5 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
                  {t.realMoneyPacks}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {USD_COIN_PACKS.map((pack) => (
                    <div
                      key={pack.id}
                      className={`p-3.5 shinobi-bevel-sm border flex flex-col justify-between gap-3 ${
                        pack.bonusLabel === '+100%'
                          ? 'bg-amber-950/25 border-amber-400/50'
                          : 'bg-[#0b1121] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <Coins className="w-5 h-5 text-amber-400" />
                          {pack.bonusLabel && (
                            <span className="text-[11px] font-mono font-bold text-cyan-300 whitespace-nowrap shrink-0">
                              {pack.bonusLabel}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-xl font-black text-white mt-2 tabular-nums">
                          {pack.coins.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-400">{t.coins}</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenCheckout(pack)}
                        className="w-full py-2 px-3 shinobi-bevel-sm bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-mono font-bold text-xs flex items-center justify-center gap-1 transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>${pack.priceUsd.toFixed(2)}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  isOpen: boolean;
  currentLang: Language;
  secondsLeft: number;
  rewardLabel: string;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({
  isOpen,
  currentLang,
  secondsLeft,
  rewardLabel,
}) => {
  if (!isOpen) return null;
  const t = translations[currentLang];
  const progress = Math.min(100, Math.max(0, ((5 - secondsLeft) / 5) * 100));

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#03050b]/90 backdrop-blur-2xl select-none">
      <div className="w-full max-w-md shinobi-panel bg-[#070b16] border border-cyan-400/35 p-6 text-center text-white shadow-2xl space-y-4">
        <div className="w-12 h-12 mx-auto shinobi-bevel-sm bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
          <Tv className="w-6 h-6" />
        </div>
        <div>
          <h3 className="font-shinobi text-xl tracking-wider text-cyan-300">{t.adPlayingTitle}</h3>
          <p className="text-xs text-slate-300 mt-1">{t.adPlayingSubtitle}</p>
        </div>

        <div className="py-3 px-4 shinobi-bevel-sm bg-slate-900 border border-white/10">
          <div className="text-xs text-slate-400 uppercase tracking-wider">{t.adCountdown}</div>
          <div className="font-mono text-3xl font-black text-white tabular-nums mt-0.5">
            {secondsLeft}s
          </div>
          <div className="w-full h-1.5 bg-white/10 overflow-hidden mt-3">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-amber-400 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="text-xs font-mono font-bold text-emerald-300">{rewardLabel}</div>
      </div>
    </div>
  );
};

interface CheckoutModalProps {
  pack: UsdCoinPack | null;
  currentLang: Language;
  onClose: () => void;
  onConfirm: (pack: UsdCoinPack, provider: 'stripe' | 'xsolla') => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  pack,
  currentLang,
  onClose,
  onConfirm,
}) => {
  const [provider, setProvider] = useState<'stripe' | 'xsolla'>('stripe');
  if (!pack) return null;
  const t = translations[currentLang];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-[#03050b]/85 backdrop-blur-xl select-none">
      <div className="w-full max-w-sm shinobi-panel bg-[#070b16] border border-cyan-400/35 p-5 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-shinobi font-bold text-sm text-cyan-200">{t.checkoutTitle}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white shinobi-bevel-sm cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 shinobi-bevel-sm bg-amber-950/30 border border-amber-500/35 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-400" />
            <div>
              <div className="font-mono font-black text-base text-white tabular-nums">
                +{pack.coins.toLocaleString()} {t.coins}
              </div>
              {pack.bonusLabel && (
                <div className="text-[10px] font-mono text-amber-300">{pack.bonusLabel}</div>
              )}
            </div>
          </div>
          <div className="font-mono font-bold text-lg text-emerald-300 tabular-nums">
            ${pack.priceUsd.toFixed(2)}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-semibold text-slate-400 mb-2">{t.payWith}</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setProvider('stripe')}
              className={`py-2 px-3 shinobi-bevel-sm border text-xs font-bold transition-colors cursor-pointer ${
                provider === 'stripe'
                  ? 'bg-cyan-950/50 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
            >
              Stripe Card
            </button>
            <button
              type="button"
              onClick={() => setProvider('xsolla')}
              className={`py-2 px-3 shinobi-bevel-sm border text-xs font-bold transition-colors cursor-pointer ${
                provider === 'xsolla'
                  ? 'bg-cyan-950/50 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900 border-white/10 text-slate-300'
              }`}
            >
              Xsolla Pay
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 px-3 shinobi-bevel-sm bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(pack, provider)}
            className="flex-1 py-2 px-3 shinobi-bevel-sm bg-cyan-400 hover:bg-cyan-300 text-xs font-bold text-slate-950 tabular-nums cursor-pointer"
          >
            {t.confirmPurchase} · ${pack.priceUsd.toFixed(2)}
          </button>
        </div>
      </div>
    </div>
  );
};
