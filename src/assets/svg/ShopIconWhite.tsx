import { useId } from 'react';
import type { SVGProps } from 'react';

export default function ShopIconWhite(props: SVGProps<SVGSVGElement>) {
  const gradientId = useId().replaceAll(':', '');
  const paint0 = `${gradientId}-paint0-linear`;
  const paint1 = `${gradientId}-paint1-linear`;
  const paint2 = `${gradientId}-paint2-radial`;
  const paint3 = `${gradientId}-paint3-radial`;
  const paint4 = `${gradientId}-paint4-radial`;
  const paint5 = `${gradientId}-paint5-radial`;
  const paint6 = `${gradientId}-paint6-radial`;
  const paint7 = `${gradientId}-paint7-radial`;
  const paint8 = `${gradientId}-paint8-radial`;
  const paint9 = `${gradientId}-paint9-radial`;

  return (
    <svg width="21" height="20" viewBox="0 0 21 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M16.86 15.12C16.86 16.2246 15.9646 17.12 14.86 17.12L6.13998 17.12C5.03541 17.12 4.13998 16.2246 4.13998 15.12L4.13998 8.72L16.86 8.72L16.86 15.12Z"
        fill={`url(#${paint0})`}
      />
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M6.27327 2C5.13317 2 4.15042 2.80208 3.92195 3.91905L3.11396 7.86926C3.00197 8.13033 2.93995 8.41793 2.93994 8.72C2.93994 8.72002 2.93994 8.72004 2.93994 8.72006C2.93994 9.91299 3.90701 10.8801 5.09994 10.8801C5.85128 10.8801 6.51303 10.4964 6.89999 9.91439C7.28696 10.4964 7.9487 10.8801 8.70004 10.8801C9.45134 10.8801 10.1131 10.4965 10.5 9.91448C10.887 10.4965 11.5487 10.8801 12.3 10.8801C13.0513 10.8801 13.713 10.4965 14.1 9.91448C14.487 10.4965 15.1487 10.8801 15.9 10.8801C17.0929 10.8801 18.06 9.91299 18.06 8.72006C18.06 8.41788 17.9979 8.13019 17.8859 7.86905L17.0779 3.91905C16.8495 2.80208 15.8667 2 14.7266 2H6.27327Z"
        fill={`url(#${paint1})`}
      />
      <circle cx="5.09994" cy="8.72" r="2.04" fill={`url(#${paint2})`} stroke={`url(#${paint3})`} strokeWidth="0.24" />
      <circle cx="8.70004" cy="8.72" r="2.04" fill={`url(#${paint4})`} stroke={`url(#${paint5})`} strokeWidth="0.24" />
      <circle cx="12.3" cy="8.72" r="2.04" fill={`url(#${paint6})`} stroke={`url(#${paint7})`} strokeWidth="0.24" />
      <circle cx="15.9" cy="8.72" r="2.04" fill={`url(#${paint8})`} stroke={`url(#${paint9})`} strokeWidth="0.24" />
      <defs>
        <linearGradient id={paint0} x1="12.5" y1="17.32" x2="12.5" y2="7.82001" gradientUnits="userSpaceOnUse">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={paint1} x1="13" y1="9.32001" x2="13" y2="1.82001" gradientUnits="userSpaceOnUse">
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id={paint2} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(2.93994 8.84) scale(4.32)">
          <stop stopColor="white" stopOpacity="0.8" />
          <stop offset="1" stopColor="white" stopOpacity="0.4" />
        </radialGradient>
        <radialGradient
          id={paint3}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(3.68552 6.78802) rotate(65.678) scale(2.87176 4.34418)"
        >
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id={paint4} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(6.54004 8.84) scale(4.32)">
          <stop stopColor="white" stopOpacity="0.8" />
          <stop offset="1" stopColor="white" stopOpacity="0.4" />
        </radialGradient>
        <radialGradient
          id={paint5}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(7.28562 6.78802) rotate(65.678) scale(2.87176 4.34418)"
        >
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id={paint6} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(10.14 8.84) scale(4.32)">
          <stop stopColor="white" stopOpacity="0.8" />
          <stop offset="1" stopColor="white" stopOpacity="0.4" />
        </radialGradient>
        <radialGradient
          id={paint7}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(10.8856 6.78802) rotate(65.678) scale(2.87176 4.34418)"
        >
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.6" />
        </radialGradient>
        <radialGradient id={paint8} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(13.74 8.84) scale(4.32)">
          <stop stopColor="white" stopOpacity="0.8" />
          <stop offset="1" stopColor="white" stopOpacity="0.4" />
        </radialGradient>
        <radialGradient
          id={paint9}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(14.4856 6.78802) rotate(65.678) scale(2.87176 4.34418)"
        >
          <stop stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0.6" />
        </radialGradient>
      </defs>
    </svg>
  );
}
