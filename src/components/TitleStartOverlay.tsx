import React from 'react';
import {
  Play,
  Calendar,
  Gem,
  Settings,
  Volume2,
  VolumeX,
  Music,
  Tv,
  Swords,
  Building2,
  Landmark,
  Box,
} from 'lucide-react';
import { Language, translations } from '../game/localization';
import type { GameMode } from '../game/WorldTypes';
import { PlayGameFreeLogo } from './PlayGameFreeLogo';
import { ShinobiCrest } from './ShinobiCrest';
import { useMenuScale } from './useMenuScale';

interface TitleStartOverlayProps {
  currentLang: Language;
  onSelectLang: (lang: Language) => void;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  coins: number;
  level: number;
  highScore: number;
  hasProgress: boolean;
  canClaimDaily: boolean;
  streakDay: number;
  nextDailyCoins: number;
  adPending?: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  musicMuted: boolean;
  onToggleMusicMuted: () => void;
  onStartPlay: () => void;
  onOpenDaily: () => void;
  onQuickClaimDaily2x: () => void;
  onOpenShop: () => void;
  onOpenSettings: () => void;
  onOpenCharacterLab?: () => void;
  onOpenHeroLab?: () => void;
}

const LANG_OPTIONS: { code: Language; label: string }[] = [
  { code: 'ru', label: 'RU' },
  { code: 'en', label: 'EN' },
  { code: 'zh', label: 'ZH' },
];

export const TitleStartOverlay: React.FC<TitleStartOverlayProps> = ({
  currentLang,
  onSelectLang,
  selectedMode,
  onSelectMode,
  coins,
  level,
  highScore,
  hasProgress,
  canClaimDaily,
  streakDay,
  nextDailyCoins,
  adPending = false,
  isMuted,
  onToggleMute,
  musicMuted,
  onToggleMusicMuted,
  onStartPlay,
  onOpenDaily,
  onQuickClaimDaily2x,
  onOpenShop,
  onOpenSettings,
  onOpenCharacterLab,
  onOpenHeroLab,
}) => {
  const t = translations[currentLang] || translations.ru;
  const { scale, isCompactMobile } = useMenuScale(460, 725, 20);

  const modeOptions: {
    id: GameMode;
    label: string;
    desc: string;
    Icon: React.FC<{ className?: string }>;
    activeCls: string;
  }[] = [
    {
      id: 'mission_ch0',
      label: t.modeMissionCh0,
      desc: t.modeMissionCh0Desc,
      Icon: Swords,
      activeCls: 'bg-cyan-500/20 border-cyan-400 text-cyan-200',
    },
    {
      id: 'free_modern',
      label: t.modeFreeModern,
      desc: t.modeFreeModernDesc,
      Icon: Building2,
      activeCls: 'bg-sky-500/20 border-sky-400 text-sky-200',
    },
    {
      id: 'free_ancient',
      label: t.modeFreeAncient,
      desc: t.modeFreeAncientDesc,
      Icon: Landmark,
      activeCls: 'bg-amber-500/20 border-amber-400 text-amber-200',
    },
  ];
  const activeModeMeta = modeOptions.find((m) => m.id === selectedMode) || modeOptions[0];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 bg-[#03050b]/60 backdrop-blur-[4px] select-none overflow-hidden">
      <div
        style={
          isCompactMobile
            ? undefined
            : {
                width: 450,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
              }
        }
        className={`p-[1px] shinobi-panel bg-gradient-to-br from-cyan-400/55 via-slate-700/35 to-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.94)] shrink-0 ${
          isCompactMobile ? 'w-full max-w-md max-h-[94dvh] overflow-y-auto shinobi-scroll' : ''
        }`}
      >
        <div className="shinobi-panel bg-[#070b16]/94 bg-shoji-grid px-6 py-5 sm:px-7 sm:py-6 text-center">
          {/* Top Utility Strip: Language & Audio */}
          <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-cyan-500/15">
            <div
              className="inline-flex items-center p-0.5 shinobi-bevel-sm bg-[#04070f] border border-cyan-500/20"
              role="group"
              aria-label={t.language}
            >
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onSelectLang(opt.code)}
                  className={`px-2.5 py-1 text-[11px] font-mono font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    currentLang === opt.code
                      ? 'bg-cyan-400 text-slate-950 shinobi-bevel-sm'
                      : 'text-slate-400 hover:text-cyan-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleMusicMuted}
                className={`p-2 shinobi-bevel-sm border transition-colors cursor-pointer ${
                  !musicMuted && !isMuted
                    ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/25'
                    : 'bg-slate-900/80 border-white/10 text-slate-500 hover:text-slate-300'
                }`}
                title={t.musicToggle}
                aria-label={t.musicToggle}
              >
                <Music className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="p-2 shinobi-bevel-sm bg-slate-900/80 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title={t.sound}
                aria-label={t.sound}
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                )}
              </button>
            </div>
          </div>

          {/* Cyber-Shinobi Crest & Title */}
          <div className="mt-4">
            <div className="flex justify-center mb-2.5">
              <ShinobiCrest size="lg" />
            </div>
            <h1 className="font-shinobi text-2xl sm:text-3xl tracking-wider text-white text-balance">
              {t.gameTitle}
            </h1>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              {t.titleSubtitle}
            </p>
          </div>

          {/* Unboxed Tabular Stats Line */}
          <div className="mt-3.5 py-2 px-3 border-y border-cyan-500/15 flex items-center justify-center gap-3 text-xs font-mono tabular-nums text-slate-200">
            <span className="text-amber-300 font-bold">
              <span data-pgf="coins">{t.coins}</span>: {coins.toLocaleString()}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-cyan-300 font-bold">
              <span data-pgf="level">{t.level}</span> {level}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-emerald-300 font-bold">
              <span data-pgf="record">{t.record}</span>: {highScore.toLocaleString()}
            </span>
          </div>

          {/* 3-Mode Selector Strip */}
          <div className="mt-3.5 text-left">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5 text-center">
              {t.modeSwitcherTitle}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {modeOptions.map(({ id, label, Icon, activeCls }) => {
                const isSelected = selectedMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectMode(id)}
                    className={`px-2 py-2 shinobi-bevel-sm border text-[11px] font-bold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isSelected
                        ? activeCls
                        : 'bg-[#0b1121] border-white/10 text-slate-300 hover:border-cyan-400/40'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-full leading-tight text-center">{label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-slate-300 leading-snug text-center min-h-[28px]">
              {activeModeMeta.desc}
            </p>
          </div>

          {/* Primary & Secondary Action Stack */}
          <div className="mt-3.5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onStartPlay}
              className="w-full min-h-[48px] py-3 px-5 shinobi-bevel bg-gradient-to-r from-cyan-400 via-sky-300 to-cyan-400 hover:brightness-110 text-slate-950 font-shinobi text-lg sm:text-xl font-extrabold tracking-wider shadow-[0_0_26px_rgba(6,182,212,0.35)] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-current" />
              <span data-pgf={hasProgress ? 'continue' : 'play'}>
                {hasProgress ? t.continueGame : t.play}
              </span>
            </button>

            {canClaimDaily ? (
              <div className="flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={onOpenDaily}
                  className="flex-1 min-w-0 min-h-[44px] py-2.5 px-3 shinobi-bevel bg-amber-500/15 border border-amber-400/60 text-amber-200 hover:bg-amber-500/25 text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="truncate">{t.dailyBtn}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-amber-300 shrink-0">
                    {streakDay}/30
                  </span>
                </button>

                <button
                  type="button"
                  disabled={adPending}
                  onClick={onQuickClaimDaily2x}
                  className="shrink-0 min-h-[44px] py-2.5 px-3.5 shinobi-bevel bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                >
                  <Tv className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t.dailyQuick2xBtn} (+{(nextDailyCoins * 2).toLocaleString()})
                  </span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenDaily}
                className="w-full min-h-[44px] py-2.5 px-4 shinobi-bevel border bg-[#0b1121] border-cyan-500/20 text-slate-200 hover:border-cyan-400/45 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t.dailyBtn}</span>
                </span>
                <span className="font-mono text-xs tabular-nums flex items-center gap-1.5">
                  <span className="text-emerald-400">{t.dailyDoneBadge}</span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span className="text-slate-300">{streakDay}/30</span>
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOpenShop}
                className="min-h-[44px] py-2.5 px-4 shinobi-bevel bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Gem className="w-4 h-4 shrink-0" />
                <span data-pgf="shop">{t.shop}</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="min-h-[44px] py-2.5 px-4 shinobi-bevel bg-[#0b1121] hover:bg-[#121b33] border border-cyan-500/25 text-cyan-100 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Settings className="w-4 h-4 text-cyan-400 shrink-0" />
                <span data-pgf="settings">{t.settings}</span>
              </button>
            </div>

            {(onOpenCharacterLab || onOpenHeroLab) && (
              <div className={`grid gap-2.5 ${onOpenCharacterLab && onOpenHeroLab ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {onOpenCharacterLab && (
                  <button
                    type="button"
                    onClick={onOpenCharacterLab}
                    className="min-h-[42px] py-2 px-3 shinobi-bevel bg-emerald-500/12 hover:bg-emerald-500/22 border border-emerald-400/45 text-emerald-200 font-bold text-[11px] sm:text-xs flex items-center justify-between gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Box className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span className="truncate">{t.characterLabBtn}</span>
                    </span>
                    <span className="font-mono text-[9px] tracking-wider px-1.5 py-0.5 shinobi-bevel-sm bg-emerald-400/20 text-emerald-300 shrink-0">
                      {t.characterLabBadge}
                    </span>
                  </button>
                )}

                {onOpenHeroLab && (
                  <button
                    type="button"
                    onClick={onOpenHeroLab}
                    className="min-h-[42px] py-2 px-3 shinobi-bevel bg-amber-500/14 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 font-bold text-[11px] sm:text-xs flex items-center justify-between gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Swords className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span className="truncate">{t.heroLabBtn}</span>
                    </span>
                    <span className="font-mono text-[9px] tracking-wider px-1.5 py-0.5 shinobi-bevel-sm bg-amber-400/20 text-amber-300 shrink-0">
                      {t.heroLabBadge}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Studio Attribution Footer */}
          <div className="mt-5 pt-3.5 border-t border-cyan-500/15 flex justify-center">
            <PlayGameFreeLogo size="sm" />
          </div>
        </div>
      </div>
    </div>
  );
};
