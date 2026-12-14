/**
 * GameMenu: Cyber-Shinobi Neon tactical pause & customization interface.
 * Sharp katana-bevel geometry, obsidian shoji grid, cyan & gold accents,
 * multi-lingual switching (RU/EN/ZH), armor selector, audio/music mixer, and camera/graphics settings.
 */

import React, { useState } from 'react';
import {
  Language,
  translations,
  Translations,
} from './localization';
import { HeroVersion, OutfitMode, SuitType } from './NinjaModel';
import type { MusicTheme } from './SoundEngine';
import type { GameMode } from './WorldTypes';

export type TimeOfDay = 'sunset' | 'day' | 'night';
export type GraphicsQuality = 'low' | 'medium' | 'high';

import {
  X,
  Volume2,
  VolumeX,
  Music,
  Sun,
  Sunset,
  Moon,
  RotateCcw,
  Play,
  Shield,
  Layers,
  Eye,
  Sliders,
  Check,
  Cpu,
  Coins,
  Gem,
  LogOut,
  Trash2,
  Database,
  Calendar,
  Swords,
  Building2,
  Landmark,
  History,
} from 'lucide-react';
import { PlayGameFreeLogo } from '../components/PlayGameFreeLogo';
import { ShinobiCrest } from '../components/ShinobiCrest';
import { useMenuScale } from '../components/useMenuScale';

interface GameMenuProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: Language;
  onSelectLang: (lang: Language) => void;
  currentGameMode: GameMode;
  onSelectGameMode: (mode: GameMode) => void;
  currentSuit: SuitType;
  unlockedSuits: SuitType[];
  currentOutfit: OutfitMode;
  onSelectOutfit: (outfit: OutfitMode) => void;
  currentHeroVersion: HeroVersion;
  onSelectHeroVersion: (version: HeroVersion) => void;
  coins: number;
  level: number;
  highScore: number;
  dailyStreakDay: number;
  canClaimDaily: boolean;
  onOpenDaily: () => void;
  onOpenShop: () => void;
  onSelectSuit: (suit: SuitType) => void;
  currentTimeOfDay: TimeOfDay;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  musicVolume: number;
  onChangeMusicVolume: (val: number) => void;
  musicMuted: boolean;
  onToggleMusicMuted: () => void;
  musicTheme: MusicTheme;
  onRestart: () => void;
  onResetProgress: () => void;
  onExitPortal: () => void;
  // Camera Settings
  invertX: boolean;
  onToggleInvertX: () => void;
  invertY: boolean;
  onToggleInvertY: () => void;
  cameraSensitivity: number;
  onChangeSensitivity: (val: number) => void;
  cameraSmoothing: boolean;
  onToggleSmoothing: () => void;
  // Graphics Quality
  graphicsQuality: GraphicsQuality;
  onSelectQuality: (quality: GraphicsQuality) => void;
}

export const GameMenu: React.FC<GameMenuProps> = ({
  isOpen,
  onClose,
  currentLang,
  onSelectLang,
  currentGameMode,
  onSelectGameMode,
  currentSuit,
  unlockedSuits,
  currentOutfit,
  onSelectOutfit,
  currentHeroVersion,
  onSelectHeroVersion,
  coins,
  level,
  highScore,
  dailyStreakDay,
  canClaimDaily,
  onOpenDaily,
  onOpenShop,
  onSelectSuit,
  currentTimeOfDay,
  onSelectTimeOfDay,
  isMuted,
  onToggleMute,
  musicVolume,
  onChangeMusicVolume,
  musicMuted,
  onToggleMusicMuted,
  musicTheme,
  onRestart,
  onResetProgress,
  onExitPortal,
  invertX,
  onToggleInvertX,
  invertY,
  onToggleInvertY,
  cameraSensitivity,
  onChangeSensitivity,
  cameraSmoothing,
  onToggleSmoothing,
  graphicsQuality,
  onSelectQuality,
}) => {
  const [activeTab, setActiveTab] = useState<'suits' | 'atmosphere' | 'audio' | 'camera' | 'controls'>('suits');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const { scale, isCompactMobile } = useMenuScale(790, 640, 20);
  const t: Translations = translations[currentLang];

  if (!isOpen) return null;

  const themeLabel =
    musicTheme === 'combat'
      ? t.themeCombat
      : musicTheme === 'ancient'
      ? t.themeAncient
      : musicTheme === 'explore'
      ? t.themeExplore
      : t.themeMenu;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-3 bg-[#03050b]/82 backdrop-blur-xl select-none overflow-hidden">
      <div
        style={
          isCompactMobile
            ? undefined
            : {
                width: 790,
                maxHeight: 590,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
              }
        }
        className={`relative p-[1px] shinobi-panel bg-gradient-to-br from-cyan-400/50 via-slate-700/35 to-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.95)] flex flex-col shrink-0 ${
          isCompactMobile ? 'w-full max-h-[92dvh]' : ''
        }`}
      >
        <div className="shinobi-panel bg-[#070b16]/96 bg-shoji-grid overflow-hidden flex flex-col flex-1 min-h-0">
          {/* CYBER-SHINOBI HEADER */}
          <div className="px-4 sm:px-5 py-3 bg-[#0a1020]/90 border-b border-cyan-500/15 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShinobiCrest size="sm" />
              <div className="min-w-0">
                <h2 className="font-shinobi text-lg sm:text-xl tracking-wider text-white truncate">
                  {t.gameTitle}
                </h2>
                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono tracking-wider uppercase">
                  <span data-pgf="pause" className="text-cyan-300">{t.pause}</span>
                  <span>·</span>
                  <span className="text-emerald-400 flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    {t.saveSynced}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDaily();
                }}
                className={`flex items-center gap-1.5 px-2.5 py-1 shinobi-bevel-sm border text-xs font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  canClaimDaily
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30'
                    : 'bg-slate-900 border-cyan-500/20 text-slate-200 hover:border-cyan-400/40'
                }`}
                title={t.dailyBtn}
              >
                <Calendar className="w-3.5 h-3.5 text-amber-400" />
                <span>{dailyStreakDay}/30</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShop();
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 shinobi-bevel-sm bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <Gem className="w-3.5 h-3.5" />
                <span data-pgf="shop">{t.shop}</span>
                <span className="px-1.5 py-0.2 bg-black/15 font-mono text-[10px]">
                  {coins.toLocaleString()}
                </span>
              </button>

              {/* Language Switcher */}
              <div className="flex items-center bg-[#04070f] p-0.5 shinobi-bevel-sm border border-cyan-500/20">
                {(['ru', 'en', 'zh'] as Language[]).map((lang) => (
                  <button
                    key={lang}
                    onClick={() => onSelectLang(lang)}
                    className={`px-2 py-0.5 text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                      currentLang === lang
                        ? 'bg-cyan-400 text-slate-950 shinobi-bevel-sm'
                        : 'text-slate-400 hover:text-cyan-200'
                    }`}
                  >
                    {lang.toUpperCase()}
                  </button>
                ))}
              </div>

              <button
                onClick={onClose}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-white/5 shinobi-bevel-sm transition-colors cursor-pointer"
                title={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* PORTAL STATS STRIP */}
          <div className="px-5 py-2 bg-[#050811]/80 border-b border-cyan-500/10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
            <div className="flex items-center gap-4">
              <span className="text-amber-300 flex items-center gap-1 tabular-nums">
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                <span data-pgf="coins">{t.coins}</span>: <strong>{coins.toLocaleString()}</strong>
              </span>
              <span className="text-cyan-300 tabular-nums">
                <span data-pgf="level">{t.level}</span>: <strong>{level}</strong>
              </span>
              <span className="text-emerald-300 tabular-nums">
                <span data-pgf="record">{t.record}</span>: <strong>{highScore.toLocaleString()}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onSelectHeroVersion(currentHeroVersion === 'mocap_v2' ? 'classic_v1' : 'mocap_v2')
                }
                className={`px-2 py-0.5 shinobi-bevel-sm border text-[10px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  currentHeroVersion === 'classic_v1'
                    ? 'bg-amber-500/25 border-amber-400 text-amber-200 hover:bg-amber-500/35'
                    : 'bg-white/5 border-white/15 text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
                }`}
                title={t.heroVersionClassicDesc}
              >
                <History className="w-3 h-3 shrink-0" />
                <span>
                  {currentHeroVersion === 'mocap_v2' ? t.restoreClassicBtn : t.restorePointUpgradeBtn}
                </span>
              </button>

              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="text-[10px] text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  {t.resetProgress}
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                    className="px-2 py-0.5 shinobi-bevel-sm bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.confirmReset}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="px-2 py-0.5 shinobi-bevel-sm bg-white/10 hover:bg-white/20 text-slate-300 text-[10px] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.cancel}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* GAME MODE & ERA SWITCHER STRIP */}
          <div className="px-4 sm:px-5 py-2 bg-[#060a14] border-b border-cyan-500/15 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              {t.modeSwitcherTitle}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'mission_ch0' as GameMode, label: t.modeMissionCh0, Icon: Swords, activeCls: 'bg-cyan-400 text-slate-950 border-cyan-300' },
                  { id: 'free_modern' as GameMode, label: t.modeFreeModern, Icon: Building2, activeCls: 'bg-sky-400 text-slate-950 border-sky-300' },
                  { id: 'free_ancient' as GameMode, label: t.modeFreeAncient, Icon: Landmark, activeCls: 'bg-amber-400 text-slate-950 border-amber-300' },
                ]
              ).map(({ id, label, Icon, activeCls }) => {
                const active = currentGameMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelectGameMode(id);
                      onClose();
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? activeCls
                        : 'bg-[#0b1121] border-white/10 text-slate-300 hover:border-cyan-400/40'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TABS BAR */}
          <div className="flex items-center gap-1 px-4 sm:px-5 pt-2 border-b border-cyan-500/15 bg-[#050811]/60 overflow-x-auto shinobi-no-scrollbar">
            <button
              onClick={() => setActiveTab('suits')}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'suits'
                  ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              {t.selectSuit}
            </button>
            <button
              onClick={() => setActiveTab('atmosphere')}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'atmosphere'
                  ? 'bg-[#0b1224] text-amber-300 border-t border-x border-amber-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sunset className="w-3.5 h-3.5" />
              {t.timeOfDay}
            </button>
            <button
              onClick={() => setActiveTab('audio')}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'audio'
                  ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              {t.audioSettings}
            </button>
            <button
              onClick={() => setActiveTab('camera')}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'camera'
                  ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {t.cameraSettings}
            </button>
            <button
              onClick={() => setActiveTab('controls')}
              className={`flex items-center gap-1.5 px-2.5 py-2 text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'controls'
                  ? 'bg-[#0b1224] text-cyan-300 border-t border-x border-cyan-400/35'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {t.controls}
            </button>
          </div>

          {/* TAB CONTENTS */}
          <div className="flex-1 overflow-y-auto shinobi-scroll p-4 text-white">
            {/* TAB 1: SUITS & OUTFIT SILHOUETTE */}
            {activeTab === 'suits' && (
              <div className="space-y-3">
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber-300/85 mb-2 flex items-center gap-1.5">
                    <History className="w-3 h-3 text-amber-400" />
                    <span>{t.heroVersionTitle}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([
                      {
                        id: 'mocap_v2' as HeroVersion,
                        label: t.heroVersionV2Label,
                        desc: t.heroVersionV2Desc,
                        badge: '65 BONES · 27 CLIPS',
                        activeCls: 'bg-cyan-950/45 border-cyan-400 shadow-md shadow-cyan-950/50',
                        titleCls: 'text-cyan-300',
                        pillCls: 'bg-cyan-400 text-slate-950',
                      },
                      {
                        id: 'classic_v1' as HeroVersion,
                        label: t.heroVersionClassicLabel,
                        desc: t.heroVersionClassicDesc,
                        badge: 'RESTORE POINT',
                        activeCls: 'bg-amber-950/45 border-amber-400 shadow-md shadow-amber-950/50',
                        titleCls: 'text-amber-300',
                        pillCls: 'bg-amber-400 text-slate-950',
                      },
                    ]).map((ver) => {
                      const active = currentHeroVersion === ver.id;
                      return (
                        <button
                          key={ver.id}
                          type="button"
                          onClick={() => onSelectHeroVersion(ver.id)}
                          className={`text-left p-2.5 shinobi-bevel-sm border transition-all cursor-pointer flex flex-col justify-between ${
                            active
                              ? ver.activeCls
                              : 'bg-[#0b1121] border-white/10 hover:border-amber-400/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-shinobi font-bold text-xs whitespace-nowrap shrink-0 ${
                                active ? ver.titleCls : 'text-slate-200'
                              }`}
                            >
                              {ver.label}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 text-[9px] font-mono font-bold whitespace-nowrap shrink-0 shinobi-bevel-sm ${
                                active ? ver.pillCls : 'bg-white/5 text-slate-400'
                              }`}
                            >
                              {active
                                ? ver.id === 'classic_v1'
                                  ? t.restorePointActive
                                  : t.equipped
                                : ver.badge}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-300 mt-1 leading-snug">{ver.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300/80 mb-2">
                    {t.outfitModeTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {([
                      { id: 'latex' as OutfitMode, label: t.outfitLatexLabel, desc: t.outfitLatexDesc, tag: 'STEALTH LATEX' },
                      { id: 'street_hoodie' as OutfitMode, label: t.outfitHoodieLabel, desc: t.outfitHoodieDesc, tag: 'HOODIE + JACKET' },
                    ]).map((opt) => {
                      const active = currentOutfit === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onSelectOutfit(opt.id)}
                          className={`text-left p-2.5 shinobi-bevel-sm border transition-all cursor-pointer flex flex-col justify-between ${
                            active
                              ? 'bg-cyan-950/45 border-cyan-400 shadow-md shadow-cyan-950/50'
                              : 'bg-[#0b1121] border-white/10 hover:border-cyan-400/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`font-shinobi font-bold text-xs whitespace-nowrap shrink-0 ${active ? 'text-cyan-300' : 'text-slate-200'}`}>
                              {opt.label}
                            </span>
                            <span className={`px-1.5 py-0.5 text-[9px] font-mono font-bold whitespace-nowrap shrink-0 shinobi-bevel-sm ${
                              active ? 'bg-cyan-400 text-slate-950' : 'bg-white/5 text-slate-400'
                            }`}>
                              {active ? t.equipped : opt.tag}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-300 mt-1 leading-snug">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {([
                  { id: 'shadow' as SuitType, tag: 'SHADOW', name: t.suitShadow, desc: t.suitShadowDesc, sub: 'Obsidian & Cyan', activeCard: 'bg-cyan-950/35 border-cyan-400 shadow-md shadow-cyan-950/50', activePill: 'bg-cyan-400 text-slate-950', tagColor: 'text-cyan-300' },
                  { id: 'ronin' as SuitType, tag: 'RONIN', name: t.suitRonin, desc: t.suitRoninDesc, sub: 'Gunmetal & Gold', activeCard: 'bg-amber-950/40 border-amber-400 shadow-md shadow-amber-950/50', activePill: 'bg-amber-400 text-slate-950', tagColor: 'text-amber-300' },
                  { id: 'ghost' as SuitType, tag: 'GHOST', name: t.suitGhost, desc: t.suitGhostDesc, sub: 'Arctic Titanium', activeCard: 'bg-sky-950/40 border-sky-400 shadow-md shadow-sky-950/50', activePill: 'bg-sky-400 text-slate-950', tagColor: 'text-sky-300' },
                  { id: 'oni' as SuitType, tag: 'ONI', name: t.suitOni, desc: t.suitOniDesc, sub: 'Shogun Lacquer', activeCard: 'bg-amber-950/40 border-amber-500 shadow-md shadow-amber-950/50', activePill: 'bg-amber-500 text-slate-950', tagColor: 'text-amber-400' },
                  { id: 'neon' as SuitType, tag: 'NEON', name: t.suitNeon, desc: t.suitNeonDesc, sub: 'Cyber Indigo', activeCard: 'bg-emerald-950/40 border-emerald-400 shadow-md shadow-emerald-950/50', activePill: 'bg-emerald-400 text-slate-950', tagColor: 'text-emerald-400' },
                ]).map((suit) => {
                  const isUnlocked = unlockedSuits.includes(suit.id);
                  const isActive = currentSuit === suit.id;
                  return (
                    <div
                      key={suit.id}
                      onClick={() => {
                        if (isUnlocked) {
                          onSelectSuit(suit.id);
                        } else {
                          onClose();
                          onOpenShop();
                        }
                      }}
                      className={`p-3 shinobi-bevel-sm cursor-pointer border transition-all flex flex-col justify-between ${
                        isActive ? suit.activeCard : 'bg-[#0b1121] border-white/10 hover:border-cyan-400/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-shinobi font-bold text-sm ${suit.tagColor}`}>{suit.tag}</span>
                        <Shield className={`w-3.5 h-3.5 ${suit.tagColor}`} />
                      </div>
                      <h4 className="font-bold text-xs mt-1 text-white">{suit.name}</h4>
                      <p className="text-[11px] text-slate-300 mt-1 leading-snug">{suit.desc}</p>
                      <div className="mt-2 flex items-center justify-between text-[10px]">
                        <span className="text-slate-400">{suit.sub}</span>
                        {isActive ? (
                          <span className={`px-1.5 py-0.5 shinobi-bevel-sm font-mono font-bold ${suit.activePill}`}>
                            {t.equipped}
                          </span>
                        ) : !isUnlocked ? (
                          <span className="px-1.5 py-0.5 shinobi-bevel-sm bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono font-bold">
                            {t.shop}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
                </div>
              </div>
            )}

            {/* TAB 2: ATMOSPHERE & GRAPHICS */}
            {activeTab === 'atmosphere' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div
                  onClick={() => onSelectTimeOfDay('sunset')}
                  className={`p-4 shinobi-bevel-sm cursor-pointer border transition-all flex flex-col justify-between ${
                    currentTimeOfDay === 'sunset'
                      ? 'bg-amber-950/40 border-amber-400 shadow-md'
                      : 'bg-[#0b1121] border-white/10 hover:border-amber-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-shinobi font-bold text-base text-amber-300">GOLDEN HOUR</span>
                    <Sunset className="w-5 h-5 text-amber-400" />
                  </div>
                  <h4 className="font-bold text-sm mt-2 text-white">
                    {t.timeSunset}
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {t.timeSunsetDesc}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[10px]">
                    <span className="text-amber-300 font-mono">Warm 2400K</span>
                    {currentTimeOfDay === 'sunset' && (
                      <span className="px-1.5 py-0.5 bg-amber-400 text-slate-950 font-mono font-bold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                </div>

                <div
                  onClick={() => onSelectTimeOfDay('day')}
                  className={`p-4 shinobi-bevel-sm cursor-pointer border transition-all flex flex-col justify-between ${
                    currentTimeOfDay === 'day'
                      ? 'bg-sky-950/40 border-sky-400 shadow-md'
                      : 'bg-[#0b1121] border-white/10 hover:border-sky-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-shinobi font-bold text-base text-sky-300">NOON</span>
                    <Sun className="w-5 h-5 text-sky-400" />
                  </div>
                  <h4 className="font-bold text-sm mt-2 text-white">
                    {t.timeDay}
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {t.timeDayDesc}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[10px]">
                    <span className="text-sky-300 font-mono">Daylight</span>
                    {currentTimeOfDay === 'day' && (
                      <span className="px-1.5 py-0.5 bg-sky-400 text-slate-950 font-mono font-bold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                </div>

                <div
                  onClick={() => onSelectTimeOfDay('night')}
                  className={`p-4 shinobi-bevel-sm cursor-pointer border transition-all flex flex-col justify-between ${
                    currentTimeOfDay === 'night'
                      ? 'bg-cyan-950/40 border-cyan-400 shadow-md'
                      : 'bg-[#0b1121] border-white/10 hover:border-cyan-400/40'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-shinobi font-bold text-base text-cyan-300">CYBER NIGHT</span>
                    <Moon className="w-5 h-5 text-cyan-400" />
                  </div>
                  <h4 className="font-bold text-sm mt-2 text-white">
                    {t.timeNight}
                  </h4>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {t.timeNightDesc}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-[10px]">
                    <span className="text-cyan-300 font-mono">Midnight</span>
                    {currentTimeOfDay === 'night' && (
                      <span className="px-1.5 py-0.5 bg-cyan-400 text-slate-950 font-mono font-bold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                </div>

                {/* GRAPHICS QUALITY PRESETS */}
                <div className="md:col-span-3 mt-2 pt-4 border-t border-cyan-500/15">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold tracking-wider uppercase text-slate-300 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-cyan-400" />
                      {t.graphicsQuality}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {t.telemetryHint}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {([
                      { id: 'low' as GraphicsQuality, title: t.qualityLow, desc: t.qualityLowDesc, badge: 'FPS MAX' },
                      { id: 'medium' as GraphicsQuality, title: t.qualityMedium, desc: t.qualityMediumDesc, badge: '1024px' },
                      { id: 'high' as GraphicsQuality, title: t.qualityHigh, desc: t.qualityHighDesc, badge: '2048px' },
                    ]).map((preset) => {
                      const active = graphicsQuality === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onSelectQuality(preset.id)}
                          className={`text-left p-3 shinobi-bevel-sm border transition-all flex flex-col justify-between cursor-pointer ${
                            active
                              ? 'bg-cyan-950/40 border-cyan-400 shadow-md'
                              : 'bg-[#0b1121] border-white/10 hover:border-cyan-400/35'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="font-bold text-xs text-white">{preset.title}</span>
                            <span className="text-[10px] font-mono text-cyan-300">{preset.badge}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                            {preset.desc}
                          </p>
                          {active && (
                            <span className="mt-2 inline-block w-fit px-1.5 py-0.5 bg-cyan-400 text-slate-950 text-[9px] font-mono font-bold">
                              ACTIVE
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: AUDIO & ADAPTIVE MUSIC */}
            {activeTab === 'audio' && (
              <div className="space-y-4">
                {/* Adaptive Story Music Mixer */}
                <div className="p-4 shinobi-bevel-sm bg-[#0b1121] border border-cyan-500/25 space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Music className="w-4 h-4 text-cyan-400 shrink-0" />
                      <div>
                        <h4 className="font-bold text-sm text-white">{t.musicToggle}</h4>
                        <p className="text-[11px] text-slate-400">
                          {t.musicTrackLabel}: <span className="text-cyan-300 font-semibold">{themeLabel}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onToggleMusicMuted}
                      className={`px-3.5 py-1.5 shinobi-bevel-sm text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        !musicMuted
                          ? 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
                          : 'bg-white/10 hover:bg-white/15 text-slate-300'
                      }`}
                    >
                      {!musicMuted ? t.musicOn : t.musicOff}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-semibold">{t.musicVolume}</span>
                      <span className="font-mono font-bold text-cyan-300 tabular-nums">
                        {Math.round(musicVolume * 100)}%
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-mono text-slate-400">0%</span>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={musicVolume}
                        onChange={(e) => onChangeMusicVolume(parseFloat(e.target.value))}
                        className="flex-1 accent-cyan-400 cursor-pointer h-1.5 bg-white/10 rounded-lg"
                        aria-label={t.musicVolume}
                      />
                      <span className="text-[10px] font-mono text-slate-400">100%</span>
                    </div>
                  </div>
                </div>

                {/* Master Sound / SFX Toggle */}
                <div className="p-4 shinobi-bevel-sm bg-[#0b1121] border border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <div>
                      <h4 className="font-bold text-sm text-white">{t.sfxLabel}</h4>
                      <p className="text-[11px] text-slate-400">
                        {isMuted ? t.soundOff : t.soundOn}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`px-3.5 py-1.5 shinobi-bevel-sm text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      !isMuted
                        ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                        : 'bg-rose-500/20 border border-rose-400/40 text-rose-300 hover:bg-rose-500/30'
                    }`}
                  >
                    {isMuted ? t.soundOff : t.soundOn}
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: CAMERA & MOUSE SETTINGS */}
            {activeTab === 'camera' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Horizontal Look (X-Axis) */}
                  <div className="p-3.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                        {t.invertX}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-bold ${
                          invertX
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {invertX ? t.inverted : t.normal}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                      {invertX
                        ? 'Движение мыши вправо поворачивает камеру влево'
                        : 'Стандарт: мышь вправо = камера вправо, мышь влево = камера влево'}
                    </p>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => { if (invertX) onToggleInvertX(); }}
                        className={`px-2.5 py-1.5 shinobi-bevel-sm text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          !invertX
                            ? 'bg-cyan-400 text-slate-950 shadow-md'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {!invertX && <Check className="w-3.5 h-3.5" />}
                        {t.normal}
                      </button>
                      <button
                        onClick={() => { if (!invertX) onToggleInvertX(); }}
                        className={`px-2.5 py-1.5 shinobi-bevel-sm text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          invertX
                            ? 'bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {invertX && <Check className="w-3.5 h-3.5" />}
                        {t.inverted}
                      </button>
                    </div>
                  </div>

                  {/* Vertical Look (Y-Axis) */}
                  <div className="p-3.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10 flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-semibold text-xs text-white flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                        {t.invertY}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-mono font-bold ${
                          invertY
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {invertY ? t.inverted : t.normal}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-400 mb-3 leading-relaxed">
                      {invertY
                        ? 'Инверсия: мышь вверх = наклон вниз (авиасимулятор)'
                        : 'Стандарт: мышь вверх = взгляд в небо, мышь вниз = взгляд на землю'}
                    </p>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => { if (invertY) onToggleInvertY(); }}
                        className={`px-2.5 py-1.5 shinobi-bevel-sm text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          !invertY
                            ? 'bg-cyan-400 text-slate-950 shadow-md'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {!invertY && <Check className="w-3.5 h-3.5" />}
                        {t.normal}
                      </button>
                      <button
                        onClick={() => { if (!invertY) onToggleInvertY(); }}
                        className={`px-2.5 py-1.5 shinobi-bevel-sm text-xs font-semibold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          invertY
                            ? 'bg-amber-400 text-slate-950 shadow-md'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {invertY && <Check className="w-3.5 h-3.5" />}
                        {t.inverted}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sensitivity & Smoothing */}
                <div className="p-3.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Eye className="w-4 h-4 text-cyan-400" />
                      <span className="font-semibold text-xs text-white">
                        {t.mouseSensitivity}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-cyan-300">
                      {Math.round(cameraSensitivity * 100)}%
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-slate-400 font-mono">0.4x</span>
                    <input
                      type="range"
                      min="0.4"
                      max="2.5"
                      step="0.1"
                      value={cameraSensitivity}
                      onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                      className="flex-1 accent-cyan-400 cursor-pointer h-1.5 bg-white/10 rounded-lg"
                    />
                    <span className="text-[10px] text-slate-400 font-mono">2.5x</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/5">
                    <div>
                      <span className="text-xs font-semibold text-white block">
                        {t.cameraSmoothing}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Плавная инерционная интерполяция при поворотах
                      </span>
                    </div>

                    <button
                      onClick={onToggleSmoothing}
                      className={`px-3 py-1 shinobi-bevel-sm text-xs font-semibold transition-all cursor-pointer ${
                        cameraSmoothing
                          ? 'bg-emerald-400 text-slate-950 shadow-sm'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {cameraSmoothing ? 'ВКЛЮЧЕНО' : 'ОТКЛЮЧЕНО'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: CONTROLS TABLE */}
            {activeTab === 'controls' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2.5 p-2.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10">
                  <kbd className="px-2 py-0.5 bg-white/10 border border-white/15 text-amber-300 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlMovement}
                  </kbd>
                  <span className="text-slate-300 text-[11px]">{t.ctrlMovementDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10">
                  <kbd className="px-2 py-0.5 bg-white/10 border border-white/15 text-amber-300 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlJump}
                  </kbd>
                  <span className="text-slate-300 text-[11px]">{t.ctrlJumpDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-cyan-950/30 shinobi-bevel-sm border border-cyan-500/25">
                  <kbd className="px-2 py-0.5 bg-cyan-500 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlSwing}
                  </kbd>
                  <span className="text-cyan-100 text-[11px] font-medium">{t.ctrlSwingDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-amber-950/30 shinobi-bevel-sm border border-amber-500/25">
                  <kbd className="px-2 py-0.5 bg-amber-400 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlMelee}
                  </kbd>
                  <span className="text-amber-100 text-[11px] font-medium">{t.ctrlMeleeDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-cyan-950/30 shinobi-bevel-sm border border-cyan-500/25">
                  <kbd className="px-2 py-0.5 bg-cyan-600 text-white font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlShadowTraversalExecute}
                  </kbd>
                  <span className="text-cyan-100 text-[11px] font-medium">{t.ctrlShadowTraversalExecuteDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-sky-950/30 shinobi-bevel-sm border border-sky-500/25">
                  <kbd className="px-2 py-0.5 bg-sky-600 text-white font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlShadowTraversalSnare}
                  </kbd>
                  <span className="text-sky-100 text-[11px] font-medium">{t.ctrlShadowTraversalSnareDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10">
                  <kbd className="px-2 py-0.5 bg-white/10 border border-white/15 text-amber-300 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlSprint}
                  </kbd>
                  <span className="text-slate-300 text-[11px]">{t.ctrlSprintDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-[#0b1121] shinobi-bevel-sm border border-white/10">
                  <kbd className="px-2 py-0.5 bg-white/10 border border-white/15 text-amber-300 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlZip}
                  </kbd>
                  <span className="text-slate-300 text-[11px]">{t.ctrlZipDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-emerald-950/30 shinobi-bevel-sm border border-emerald-500/25">
                  <kbd className="px-2 py-0.5 bg-emerald-500 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlSlide}
                  </kbd>
                  <span className="text-emerald-100 text-[11px] font-medium">{t.ctrlSlideDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-slate-900/60 shinobi-bevel-sm border border-slate-500/30">
                  <kbd className="px-2 py-0.5 bg-slate-700 text-white font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlSmokeBomb}
                  </kbd>
                  <span className="text-slate-200 text-[11px] font-medium">{t.ctrlSmokeBombDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-amber-950/35 shinobi-bevel-sm border border-amber-500/30">
                  <kbd className="px-2 py-0.5 bg-amber-500 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    {t.ctrlParry}
                  </kbd>
                  <span className="text-amber-100 text-[11px] font-medium">{t.ctrlParryDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-amber-950/25 shinobi-bevel-sm border border-amber-500/25">
                  <kbd className="px-2 py-0.5 bg-amber-400 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px] whitespace-nowrap">
                    {t.ctrlWeaponSwitch}
                  </kbd>
                  <span className="text-amber-100 text-[11px] font-medium">{t.ctrlWeaponSwitchDesc}</span>
                </div>
                <div className="flex items-center gap-2.5 p-2.5 bg-cyan-950/30 shinobi-bevel-sm border border-cyan-500/20">
                  <kbd className="px-2 py-0.5 bg-cyan-500 text-slate-950 font-mono font-bold min-w-[64px] text-center text-[11px]">
                    F1
                  </kbd>
                  <span className="text-cyan-100 text-[11px] font-medium">{t.telemetryHint}</span>
                </div>
              </div>
            )}
          </div>

          {/* BOTTOM ACTION BAR */}
          <div className="px-4 sm:px-5 py-2.5 bg-[#04070f]/95 border-t border-cyan-500/15 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={onToggleMute}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white shinobi-bevel-sm border border-white/10 transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-400" />}
                <span data-pgf="sound">{isMuted ? t.soundOff : t.soundOn}</span>
              </button>
              <button
                onClick={onRestart}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white shinobi-bevel-sm border border-white/10 transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span data-pgf="restart">{t.restartGame}</span>
              </button>
              <button
                onClick={onExitPortal}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-rose-950/50 text-slate-300 hover:text-rose-300 shinobi-bevel-sm border border-white/10 transition-colors text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span data-pgf="exit">{t.exit}</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              <PlayGameFreeLogo size="sm" className="hidden sm:inline-flex" />
              <button
                onClick={onClose}
                className="flex items-center gap-2 px-5 py-1.5 bg-cyan-400 hover:bg-cyan-300 font-shinobi font-bold text-base text-slate-950 shinobi-bevel-sm shadow-[0_0_20px_rgba(6,182,212,0.3)] transition-transform hover:-translate-y-0.5 active:translate-y-0 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span data-pgf="resume">{t.resumeGame}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
