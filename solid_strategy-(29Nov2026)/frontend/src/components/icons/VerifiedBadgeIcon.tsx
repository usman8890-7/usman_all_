import React from 'react';

interface VerifiedBadgeIconProps {
  className?: string;
  size?: number;
  color?: string;
}

export const VerifiedBadgeIcon: React.FC<VerifiedBadgeIconProps> = ({
  className = '',
  size = 18,
  color = '#2563EB',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 inline-block ${className}`}
    >
      {/* Twitter/Meta 12-point verified rosette badge */}
      <path
        d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.9-.81-3.91s-2.52-1.27-3.91-.81c-.67-1.31-1.91-2.19-3.34-2.19s-2.67.88-3.34 2.19c-1.39-.46-2.9-.2-3.91.81s-1.27 2.52-.81 3.91c-1.31.67-2.19 1.91-2.19 3.34s.88 2.67 2.19 3.34c-.46 1.39-.2 2.9.81 3.91s2.52 1.27 3.91.81c.67 1.31 1.91 2.19 3.34 2.19s2.67-.88 3.34-2.19c1.39.46 2.9.2 3.91-.81s1.27-2.52.81-3.91c1.31-.67 2.19-1.91 2.19-3.34zm-11.72 4.25l-4.25-4.25 1.5-1.5 2.75 2.75 6.25-6.25 1.5 1.5-7.75 7.75z"
        fill={color}
      />
    </svg>
  );
};
