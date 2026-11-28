import React from 'react';
import { Calendar, Check, Coins, Tv, X } from 'lucide-react';
import { Language, translations } from '../game/localization';
import {
  DAILY_REWARD_SCHEDULE,
  DailyMilestoneType,
  canClaimDailyToday,
  getEffectiveDailyRewards,
  getNextClaimDay,
} from '../game/dailyRewards';
import type { DailyRewardsSave } from '../types/pgf';
import { useMenuScale } from './useMenuScale';

interface DailyRewardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLang: Language;
  coins: number;
  dailyRewards: DailyRewardsSave;
  adPending?: boolean;
  onClaim: (multiplier: 1 | 2) => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  isOpen,
  onClose,
  currentLang,
  coins,
  dailyRewards,
  adPending = false,
  onClaim,
}) => {
  const { scale, isCompactMobile } = useMenuScale(800, 680, 20);
  if (!isOpen) return null;

  const t = translations[currentLang] || translations.ru;
  const canClaimToday = canClaimDailyToday(dailyRewards);
  const { effective: effectiveDaily, wasReset } = getEffectiveDailyRewards(dailyRewards);
  const nextDay = getNextClaimDay(dailyRewards);
  const isFreshCycleReady = effectiveDaily.streakDay >= 30 && canClaimToday;
  const todayEntry = DAILY_REWARD_SCHEDULE[nextDay - 1] || DAILY_REWARD_SCHEDULE[0];

  const getMilestoneLabel = (m?: DailyMilestoneType): string | null => {
    if (!m) return null;
    switch (m) {
      case 'arsenal':
        return t.dailyMilestoneArsenal;
      case 'skill':
        return t.dailyMilestoneSkill;
      case 'suit_ghost':
        return t.dailyMilestoneGhost;
      case 'suit_oni':
        return t.dailyMilestoneOni;
    }
  };

  const formatDayLabel = (day: number) =>
    currentLang === 'zh' ? `${t.dailyDayPrefix} ${day} 天` : `${t.dailyDayPrefix} ${day}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-[#03050b]/85 backdrop-blur-md select-none overflow-hidden">
      <div
        style={
          isCompactMobile
            ? undefined
            : {
                width: 800,
                maxHeight: 675,
                transform: `scale(${scale})`,
                transformOrigin: 'center center',
              }
        }
        className={`p-[1px] shinobi-panel bg-gradient-to-br from-cyan-400/50 via-slate-700/35 to-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.95)] flex flex-col shrink-0 ${
          isCompactMobile ? 'w-full max-h-[92dvh]' : ''
        }`}
      >
        <div className="shinobi-panel bg-[#070b16]/96 bg-shoji-grid p-4 sm:p-5 flex flex-col flex-1 min-h-0 text-white">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-cyan-500/15">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <Calendar className="w-5 h-5 text-cyan-400 shrink-0" />
                <h2 className="font-shinobi text-xl sm:text-2xl tracking-wider text-white truncate">
                  {t.dailyTitle}
                </h2>
              </div>
              <p className="text-xs text-slate-400 mt-1">{t.dailySubtitle}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mt-2 font-mono tabular-nums">
                <span className="font-semibold text-cyan-300">
                  {t.dailyCycleLabel} {effectiveDaily.cycleCount + 1}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span>
                  {effectiveDaily.streakDay}/30 {t.dailyClaimedLabel}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-amber-300 font-bold flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  {coins.toLocaleString()}
                </span>
              </div>
              {wasReset && canClaimToday && (
                <p className="text-xs font-medium text-amber-300 mt-1.5">
                  {t.dailyResetNotice}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 shinobi-bevel-sm bg-slate-900/80 hover:bg-slate-800 border border-cyan-500/20 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
              aria-label={t.close}
              title={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 30-Day Streak Grid */}
          <div className="flex-1 overflow-y-auto shinobi-scroll pr-1 my-3">
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 gap-2">
              {DAILY_REWARD_SCHEDULE.map((entry) => {
                const isClaimed =
                  !isFreshCycleReady && effectiveDaily.claimedDays.includes(entry.day);
                const isTodayReady = canClaimToday && entry.day === nextDay;
                const isMilestone = Boolean(entry.milestone);
                const milestoneLabel = getMilestoneLabel(entry.milestone);

                return (
                  <div
                    key={entry.day}
                    className={`shinobi-bevel-sm border p-2.5 flex flex-col justify-between min-h-[94px] transition-colors ${
                      isTodayReady
                        ? 'bg-cyan-500/15 border-cyan-400 text-white shadow-[0_0_20px_rgba(6,182,212,0.28)]'
                        : isClaimed
                        ? 'bg-[#090e1a] border-emerald-500/35 text-slate-400'
                        : isMilestone
                        ? 'bg-[#0d1426] border-amber-400/50 text-slate-100'
                        : 'bg-[#090f1d] border-white/10 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-[11px] font-mono font-bold tabular-nums whitespace-nowrap ${
                          isTodayReady
                            ? 'text-cyan-300'
                            : isMilestone
                            ? 'text-amber-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {formatDayLabel(entry.day)}
                      </span>
                      {isClaimed && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                      {!isClaimed && isTodayReady && (
                        <span className="text-[9px] font-bold text-cyan-300 whitespace-nowrap">
                          {t.dailyReadyLabel}
                        </span>
                      )}
                    </div>

                    <div className="my-1.5 text-center">
                      <div className="text-xl leading-none" aria-hidden="true">
                        {entry.icon}
                      </div>
                      <div className="text-xs font-mono font-extrabold text-amber-300 tabular-nums mt-1.5 whitespace-nowrap">
                        +{entry.coins.toLocaleString()}
                      </div>
                    </div>

                    {milestoneLabel ? (
                      <div
                        className="text-[10px] text-amber-200/90 text-center leading-tight truncate"
                        title={milestoneLabel}
                      >
                        {milestoneLabel}
                      </div>
                    ) : (
                      <div className="h-[13px]" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer Claim Actions */}
          <div className="pt-4 border-t border-cyan-500/15">
            {canClaimToday ? (
              <div className="space-y-2.5">
                {todayEntry.milestone && (
                  <div className="text-xs font-semibold text-amber-200 text-center">
                    {formatDayLabel(todayEntry.day)}: +{todayEntry.coins.toLocaleString()} {t.coins} ·{' '}
                    {getMilestoneLabel(todayEntry.milestone)}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={adPending}
                    onClick={() => onClaim(1)}
                    className="flex-1 min-h-[44px] py-2.5 px-4 shinobi-bevel bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap tabular-nums flex items-center justify-center gap-2"
                  >
                    <Check className="w-4 h-4 shrink-0" />
                    <span>
                      {t.dailyClaimBtn} (+{todayEntry.coins.toLocaleString()})
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={adPending}
                    onClick={() => onClaim(2)}
                    className="flex-1 min-h-[44px] py-2.5 px-4 shinobi-bevel bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap tabular-nums flex items-center justify-center gap-2"
                  >
                    <Tv className="w-4 h-4 shrink-0" />
                    <span>
                      {t.dailyClaim2xBtn} (+{(todayEntry.coins * 2).toLocaleString()})
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="min-h-[44px] flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-emerald-400">
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.dailyComeBackTomorrow}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
