import React from 'react';
import { Language, translations } from '../game/localization';
import { PlayGameFreeLogo } from './PlayGameFreeLogo';
import { ShinobiCrest } from './ShinobiCrest';

interface GameLoadingScreenProps {
  currentLang: Language;
  progress: number;
  stage?: string;
  isFadingOut: boolean;
}

export const GameLoadingScreen: React.FC<GameLoadingScreenProps> = ({
  currentLang,
  progress,
  stage,
  isFadingOut,
}) => {
  const t = translations[currentLang] || translations.ru;
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`${t.gameTitle} ${clamped}%`}
      className={`fixed inset-0 z-[100] flex items-center justify-center px-6 bg-[#04060d] bg-shoji-grid transition-opacity duration-300 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="relative w-full max-w-md p-[1px] shinobi-panel bg-gradient-to-br from-cyan-400/50 via-slate-700/40 to-amber-400/45 shadow-[0_28px_80px_rgba(0,0,0,0.95)]">
        <div className="shinobi-panel bg-[#070b16]/95 bg-shoji-grid px-7 py-7 sm:px-9 sm:py-8 text-center">
          <div className="mx-auto mb-3.5 flex justify-center">
            <ShinobiCrest size="lg" />
          </div>

          <h1 className="font-shinobi text-2xl sm:text-3xl tracking-wider text-white text-balance">
            {t.gameTitle}
          </h1>
          <p className="mt-1.5 text-xs text-cyan-200/75 tracking-wide">
            {t.gameSubtitle}
          </p>

          {/* Cyber-Shinobi Progress Ribbon */}
          <div className="mt-6 h-2.5 w-full shinobi-bevel-sm bg-slate-950/90 border border-cyan-500/25 overflow-hidden p-0.5">
            <div
              className="h-full transition-[width] duration-200 ease-out bg-gradient-to-r from-cyan-400 via-sky-300 to-amber-400"
              style={{ width: `${clamped}%` }}
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
            <span className="truncate pr-2 font-sans text-slate-400">
              {stage || t.loadingStageDefault}
            </span>
            <span className="font-bold text-cyan-300">{clamped}%</span>
          </div>

          <div className="mt-6 pt-4 border-t border-cyan-500/15 flex justify-center">
            <PlayGameFreeLogo size="md" />
          </div>
        </div>
      </div>
    </div>
  );
};
