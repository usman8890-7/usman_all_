import { Link } from 'react-router-dom';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
  to?: string;
  onClick?: () => void;
  className?: string;
}

export default function Logo({
  size = 'md',
  showText = true,
  to = '/',
  onClick,
  className = '',
}: LogoProps) {
  const sizeMap = {
    sm: { box: 'w-8 h-8 rounded-xl text-sm', text: 'text-base' },
    md: { box: 'w-9 h-9 rounded-2xl text-lg', text: 'text-xl' },
    lg: { box: 'w-10 h-10 rounded-2xl text-xl', text: 'text-2xl' },
  };

  const currentSize = sizeMap[size];

  const content = (
    <div className={`flex items-center gap-2.5 group shrink-0 ${className}`}>
      <div
        className={`${currentSize.box} flex items-center justify-center relative overflow-hidden bg-primary-500 transition-all duration-300 group-hover:scale-105 shadow-[0_0_15px_rgba(59,130,246,0.25)]`}
      >
        <span className="absolute inset-0 bg-gradient-to-br from-white/25 via-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <span
          className="relative z-10 text-white font-black leading-none"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          S
        </span>
      </div>
      {showText && (
        <span
          className={`${currentSize.text} font-bold tracking-tight whitespace-nowrap text-foreground-50`}
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          Solid <span className="text-primary-400">Strategy</span>
        </span>
      )}
    </div>
  );

  if (to) {
    return (
      <Link to={to} onClick={onClick} className="inline-flex">
        {content}
      </Link>
    );
  }

  return content;
}
