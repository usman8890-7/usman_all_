import { Link } from 'react-router-dom';

const footerLinks = ['Privacy Policy', 'Terms of Service', 'Contact Support', 'Unsubscribe'];

export default function EmailFooter() {
  return (
    <div
      className="mt-10 pt-6 text-center"
      style={{ borderTop: '1px solid oklch(var(--background-200) / 0.3)' }}
    >
      <div className="flex items-center justify-center gap-1.5 mb-4">
        <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: 'oklch(var(--primary-500))' }}>
          <span className="text-white font-black text-[10px] leading-none" style={{ fontFamily: 'var(--font-heading)' }}>S</span>
        </div>
        <span className="text-sm font-bold" style={{ color: 'oklch(var(--foreground-300))' }}>
          Solid <span style={{ color: 'oklch(var(--primary-500))' }}>Strategy</span>
        </span>
      </div>

      <div className="flex items-center justify-center gap-4 flex-wrap mb-4">
        {footerLinks.map((link) => (
          <a
            key={link}
            href="#"
            className="text-xs transition-colors duration-200 whitespace-nowrap"
            style={{ color: 'oklch(var(--foreground-500))' }}
          >
            {link}
          </a>
        ))}
      </div>

      <p className="text-xs" style={{ color: 'oklch(var(--foreground-600))' }}>
        &copy; {new Date().getFullYear()} Solid Strategy. All rights reserved.
      </p>
      <p className="text-xs mt-1.5" style={{ color: 'oklch(var(--foreground-600))' }}>
        You received this email because you have a Solid Strategy account.
        <br />
        123 Crypto Street, Singapore 048619
      </p>
    </div>
  );
}