import { type ButtonHTMLAttributes, type AnchorHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';
import SolidSpinner from '@/components/common/SolidSpinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

interface ButtonBaseProps {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: string;
  iconPosition?: 'left' | 'right';
  fullWidth?: boolean;
}

type ButtonAsButton = ButtonBaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { as?: 'button'; to?: never; href?: never };
type ButtonAsLink = ButtonBaseProps & { as: 'link'; to: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>;
type ButtonAsAnchor = ButtonBaseProps & { as?: 'a'; href: string } & AnchorHTMLAttributes<HTMLAnchorElement>;

type ButtonProps = ButtonAsButton | ButtonAsLink | ButtonAsAnchor;

const variantClasses: Record<Variant, string> = {
  primary: 'bg-primary-500 text-background-50 hover:bg-primary-600 active:bg-primary-700',
  secondary: 'bg-background-200 text-foreground-100 hover:bg-background-300 active:bg-background-400 border border-background-300',
  ghost: 'bg-transparent text-foreground-300 hover:text-foreground-50 hover:bg-background-200',
  danger: 'bg-danger-500 text-background-50 hover:bg-danger-600 active:bg-danger-700',
  outline: 'bg-transparent text-foreground-200 border border-background-300 hover:border-primary-500 hover:text-primary-400',
};

const sizeClasses: Record<Size, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-base rounded-2xl gap-2.5',
};

const iconSizeOnly: Record<Size, string> = {
  sm: 'p-1.5',
  md: 'p-2.5',
  lg: 'p-3',
};

export default function Button(props: ButtonProps) {
  const {
    variant = 'primary',
    size = 'md',
    loading = false,
    icon,
    iconPosition = 'left',
    fullWidth = false,
    className = '',
    children,
    ...rest
  } = props;

  const baseClasses = `
    inline-flex items-center justify-center
    font-medium whitespace-nowrap
    transition-all duration-200 ease-out
    cursor-pointer
    disabled:opacity-50 disabled:cursor-not-allowed
    focus:outline-none focus:ring-2 focus:ring-primary-500/40 focus:ring-offset-2 focus:ring-offset-background-950
    ${variantClasses[variant]}
    ${icon && !children ? iconSizeOnly[size] : sizeClasses[size]}
    ${fullWidth ? 'w-full' : ''}
    ${className}
  `.trim().replace(/\s+/g, ' ');

  const iconEl = icon ? (
    <i className={`${icon} ${size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-lg' : 'text-base'} ${loading ? 'opacity-0' : ''}`} />
  ) : null;

  const content = (
    <>
      {loading && <SolidSpinner size="xs" />}
      {!loading && iconPosition === 'left' && iconEl}
      {children && <span className={loading ? 'opacity-0' : ''}>{children}</span>}
      {!loading && iconPosition === 'right' && iconEl}
    </>
  );

  if (props.as === 'link' && props.to) {
    const { as: _as, to, variant: _v, size: _s, loading: _l, icon: _i, iconPosition: _ip, fullWidth: _fw, ...linkRest } = props as ButtonAsLink;
    return (
      <Link to={to} className={baseClasses} {...linkRest}>
        {content}
      </Link>
    );
  }

  if ((props as ButtonAsAnchor).href) {
    const { variant: _v, size: _s, loading: _l, icon: _i, iconPosition: _ip, fullWidth: _fw, ...anchorRest } = props as ButtonAsAnchor;
    return (
      <a className={baseClasses} {...anchorRest}>
        {content}
      </a>
    );
  }

  const { variant: _v, size: _s, loading: _l, icon: _i, iconPosition: _ip, fullWidth: _fw, ...buttonRest } = props as ButtonAsButton;
  return (
    <button className={baseClasses} disabled={loading || (buttonRest as ButtonHTMLAttributes<HTMLButtonElement>).disabled} {...buttonRest}>
      {content}
    </button>
  );
}