import React from 'react';

export function BrandMark({ size = 34, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Midula emblem"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#1B1613" stroke="#3E3129" strokeWidth="1.5" />
        <path
          d="M12 31L32 13L52 31"
          stroke="#E06B3E"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19 30V48C19 49.6569 20.3431 51 22 51H42C43.6569 51 45 49.6569 45 48V30"
          stroke="#F6EFE6"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M27 51V39C27 36.2386 29.2386 34 32 34C34.7614 34 37 36.2386 37 39V51"
          stroke="#E06B3E"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M32 20.5L33.4 24.6L37.5 26L33.4 27.4L32 31.5L30.6 27.4L26.5 26L30.6 24.6L32 20.5Z"
          fill="#E6A94C"
        />
      </svg>
      {showWordmark && (
        <span className="flex flex-col leading-none whitespace-nowrap">
          <span className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#F6EFE6]">Midula</span>
          <span className="text-[10px] tracking-wide text-[#968779] mt-0.5">Sri Lanka</span>
        </span>
      )}
    </span>
  );
}
