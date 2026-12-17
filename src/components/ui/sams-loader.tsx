import React from 'react';
import Image from 'next/image';

export type SamsLoaderVariant = 'overlay' | 'fullpage' | 'inline';

export interface SamsLoaderProps {
  /**
   * - `overlay`: Fixed full-viewport frosted backdrop (`rgba(255,255,255,0.85)`, `blur(4px)`).
   * - `fullpage`: Centered vertically & horizontally inside page workspace with frosted backdrop.
   * - `inline`: Compact loader (`36px` emblem + orbital ring) for tables, cards, and refresh states.
   */
  variant?: SamsLoaderVariant;
  /** Primary Arabic status text (default: "جاري تحميل البيانات..."). */
  label?: string;
  /** Optional secondary sub-label (default: "بوابة الشكاوى الأكاديمية"). Pass `null` to hide. */
  subLabel?: string | null;
  /** Optional custom emblem diameter in pixels (defaults to 56 for overlay/fullpage, 36 for inline). */
  logoSize?: number;
  className?: string;
}

export function SamsLoader({
  variant = 'inline',
  label = 'جاري تحميل البيانات...',
  subLabel = 'بوابة الشكاوى الأكاديمية',
  logoSize,
  className = '',
}: SamsLoaderProps) {
  const isInline = variant === 'inline';
  const resolvedLogoSize = logoSize ?? (isInline ? 36 : 56);

  // Geometry: 8px clean radial padding between stationary logo and 2.5px primary orbital track
  const primaryRadius = resolvedLogoSize / 2 + 8;
  const accentRadius = primaryRadius + (isInline ? 4.5 : 5);
  const svgSize = Math.ceil((accentRadius + 3) * 2);
  const center = svgSize / 2;

  const primaryCircumference = 2 * Math.PI * primaryRadius;
  const primaryArcLength = primaryCircumference * 0.28;
  const primaryGapLength = primaryCircumference - primaryArcLength;

  const accentCircumference = 2 * Math.PI * accentRadius;
  const accentArcLength = accentCircumference * 0.22;
  const accentGapLength = accentCircumference - accentArcLength;

  const spinnerCore = (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="flex flex-col items-center justify-center text-center select-none"
    >
      {/* Stationary Emblem + Orbital Rings */}
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: svgSize, height: svgSize }}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox={`0 0 ${svgSize} ${svgSize}`}
          fill="none"
          aria-hidden="true"
          className="absolute inset-0"
        >
          {/* Subtle light slate base track */}
          <circle
            cx={center}
            cy={center}
            r={primaryRadius}
            stroke="#E2E8F0"
            className="dark:stroke-slate-700/80"
            strokeWidth={2.5}
          />

          {/* Primary rotating institutional navy arc */}
          <circle
            cx={center}
            cy={center}
            r={primaryRadius}
            stroke="#0F2942"
            className="dark:stroke-slate-100 sams-orbit-primary"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray={`${primaryArcLength.toFixed(2)} ${primaryGapLength.toFixed(2)}`}
          />

          {/* Faint secondary muted-gold accent ring rotating gently in opposite direction */}
          <circle
            cx={center}
            cy={center}
            r={accentRadius}
            stroke="#B4975A"
            strokeOpacity={0.55}
            strokeWidth={1}
            strokeLinecap="round"
            strokeDasharray={`${accentArcLength.toFixed(2)} ${accentGapLength.toFixed(2)}`}
            className="sams-orbit-accent"
          />
        </svg>

        {/* Stationary, upright Sadat Academy official emblem (never rotated) */}
        <div
          className="relative rounded-full overflow-hidden bg-white flex items-center justify-center border border-[#E2E8F0] dark:border-slate-700"
          style={{ width: resolvedLogoSize, height: resolvedLogoSize }}
        >
          <Image
            src="/images/SAMS شعار الاكاديمية.jpeg"
            alt="شعار أكاديمية السادات للعلوم الإدارية"
            width={resolvedLogoSize}
            height={resolvedLogoSize}
            className="w-full h-full object-contain p-0.5"
            priority
          />
        </div>
      </div>

      {/* Arabic RTL Status Typography (16px gap below spinner) */}
      {(label || subLabel) && (
        <div className="mt-4 flex flex-col items-center">
          {label && (
            <p className="text-[14px] font-medium text-[#0F172A] dark:text-slate-100 leading-snug">
              {label}
            </p>
          )}
          {subLabel && (
            <p className="text-[12px] font-normal text-[#64748B] dark:text-slate-400 mt-1 leading-snug">
              {subLabel}
            </p>
          )}
        </div>
      )}
    </div>
  );

  if (variant === 'overlay') {
    return (
      <div
        className={`fixed inset-0 z-50 flex items-center justify-center bg-white/85 dark:bg-[#06111f]/85 backdrop-blur-[4px] ${className}`}
      >
        {spinnerCore}
      </div>
    );
  }

  if (variant === 'fullpage') {
    return (
      <div
        className={`min-h-[60vh] w-full flex items-center justify-center px-4 py-16 bg-white/85 dark:bg-[#06111f]/85 backdrop-blur-[4px] ${className}`}
      >
        {spinnerCore}
      </div>
    );
  }

  return (
    <div
      className={`w-full flex items-center justify-center py-12 px-4 ${className}`}
    >
      {spinnerCore}
    </div>
  );
}
