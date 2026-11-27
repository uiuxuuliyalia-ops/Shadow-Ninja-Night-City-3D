import React from 'react';

interface PlayGameFreeLogoProps {
  size?: 'sm' | 'md';
  className?: string;
}

export const PlayGameFreeLogo: React.FC<PlayGameFreeLogoProps> = ({
  size = 'sm',
  className = '',
}) => {
  const iconDim = size === 'md' ? 'w-7 h-7' : 'w-5 h-5';
  const textClass = size === 'md' ? 'text-xs sm:text-sm' : 'text-[11px]';

  return (
    <div className={`inline-flex items-center justify-center gap-2 select-none ${className}`}>
      <svg
        viewBox="0 0 36 36"
        className={`${iconDim} shrink-0`}
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pgfShieldGrad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <polygon
          points="8,2 34,2 34,28 28,34 2,34 2,8"
          fill="#060913"
          stroke="url(#pgfShieldGrad)"
          strokeWidth="2"
        />
        <path
          d="M14 11.5L25 18L14 24.5V11.5Z"
          fill="url(#pgfShieldGrad)"
        />
        <path
          d="M10.5 13L12.5 18L10.5 23"
          stroke="#fde68a"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span className={`${textClass} font-medium tracking-wide text-slate-300 whitespace-nowrap`}>
        by <span className="font-bold text-cyan-200">PlayGameFreeStudio</span>
      </span>
    </div>
  );
};
