import React from 'react';

interface CertifiedRibbonIconProps {
  className?: string;
  size?: number;
  color?: string;
}

export const CertifiedRibbonIcon: React.FC<CertifiedRibbonIconProps> = ({
  className = '',
  size = 22,
  color = '#2563EB',
}) => {
  return (
    <svg
      width={size}
      height={Math.round(size * 1.35)}
      viewBox="0 0 100 135"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 inline-block ${className}`}
    >
      {/* Left Ribbon Tail */}
      <path
        d="M28 62 L12 130 L35 110 L50 130 L42 62 Z"
        fill={color}
      />
      {/* Right Ribbon Tail */}
      <path
        d="M58 62 L72 130 L65 110 L88 130 L72 62 Z"
        fill={color}
      />
      {/* Scalloped Outer Rosette Seal */}
      <path
        d="M50 3 C53 3 55.5 5 58.5 5.5 C61.5 6 64.5 4.5 67.5 6 C70.5 7.5 72 10.5 74.5 12.5 C77 14.5 80.5 14.5 82.5 17 C84.5 19.5 84.5 23 86 25.5 C87.5 28 90 30 90.5 33 C91 36 90 39.5 90 43 C90 46.5 91 50 90.5 53 C90 56 87.5 58 86 60.5 C84.5 63 84.5 66.5 82.5 69 C80.5 71.5 77 71.5 74.5 73.5 C72 75.5 70.5 78.5 67.5 80 C64.5 81.5 61.5 80 58.5 80.5 C55.5 81 53 83 50 83 C47 83 44.5 81 41.5 80.5 C38.5 80 35.5 81.5 32.5 80 C29.5 78.5 28 75.5 25.5 73.5 C23 71.5 19.5 71.5 17.5 69 C15.5 66.5 15.5 63 14 60.5 C12.5 58 10 56 9.5 53 C9 50 10 46.5 10 43 C10 39.5 9 36 9.5 33 C10 30 12.5 28 14 25.5 C15.5 23 15.5 19.5 17.5 17 C19.5 14.5 23 14.5 25.5 12.5 C28 10.5 29.5 7.5 32.5 6 C35.5 4.5 38.5 6 41.5 5.5 C44.5 5 47 3 50 3 Z"
        fill={color}
      />
      {/* Inner White Circle */}
      <circle cx="50" cy="43" r="27" fill="#FFFFFF" />
      {/* Bold Checkmark */}
      <path
        d="M36 43 L46 54 L66 30"
        stroke={color}
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
};
