import React from 'react';

interface ShinobiCrestProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const ShinobiCrest: React.FC<ShinobiCrestProps> = ({
  size = 'md',
  className = '',
}) => {
  const dim =
    size === 'xs'
      ? 'w-5 h-5'
      : size === 'sm'
      ? 'w-7 h-7'
      : size === 'lg'
      ? 'w-12 h-12'
      : 'w-9 h-9';

  return (
    <svg
      viewBox="0 0 48 48"
      className={`${dim} shrink-0 ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="shadowOrderBladeGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="55%" stopColor="#06b6d4" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
      {/* Outer octagonal Shadow Order diamond seal */}
      <polygon
        points="24,3 45,24 24,45 3,24"
        fill="#070b16"
        stroke="url(#shadowOrderBladeGrad)"
        strokeWidth="2"
      />
      {/* Four-point cyber shuriken */}
      <path
        d="M24 9L27.6 20.4L39 24L27.6 27.6L24 39L20.4 27.6L9 24L20.4 20.4L24 9Z"
        fill="url(#shadowOrderBladeGrad)"
        fillOpacity="0.92"
      />
      {/* Inner core eye */}
      <polygon points="24,19.5 28.5,24 24,28.5 19.5,24" fill="#050811" />
      <circle cx="24" cy="24" r="1.9" fill="#fde68a" />
    </svg>
  );
};
