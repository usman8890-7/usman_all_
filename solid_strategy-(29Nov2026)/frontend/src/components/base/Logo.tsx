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
    sm: { box: 'w-8 h-8', text: 'text-base' },
    md: { box: 'w-9 h-9', text: 'text-xl' },
    lg: { box: 'w-10 h-10', text: 'text-2xl' },
  };

  const currentSize = sizeMap[size];

  const content = (
    <div className={`flex items-center gap-1.5 group shrink-0 ${className}`}>
      <div
        className={`${currentSize.box} bg-gradient-to-br from-primary-400 via-primary-500 to-accent-400 transition-transform duration-300 group-hover:scale-105 drop-shadow-[0_0_12px_rgba(59,130,246,0.5)]`}
        style={{
          WebkitMaskImage: 'url(/logo.png)',
          WebkitMaskSize: 'contain',
          WebkitMaskRepeat: 'no-repeat',
          WebkitMaskPosition: 'center',
          maskImage: 'url(/logo.png)',
          maskSize: 'contain',
          maskRepeat: 'no-repeat',
          maskPosition: 'center',
        }}
      />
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

  const handleClick = (e: React.MouseEvent) => {
    if (onClick) onClick();
    if (to === '/') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (to) {
    return (
      <Link to={to} onClick={handleClick} className="inline-flex cursor-pointer">
        {content}
      </Link>
    );
  }

  return content;
}
