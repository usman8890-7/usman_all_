import { useTheme, type ThemeMode } from '@/hooks/useTheme';

const themeOrder: Record<ThemeMode, ThemeMode> = {
  light: 'dark',
  dark: 'amoled',
  amoled: 'light',
};

const themeDetails: Record<ThemeMode, { icon: string; title: string }> = {
  light: { icon: 'ri-sun-line', title: 'Light Mode (Click to switch to Dark)' },
  dark: { icon: 'ri-moon-line', title: 'Dark Mode (Click to switch to AMOLED)' },
  amoled: { icon: 'ri-contrast-drop-2-line', title: 'AMOLED Mode (Click to switch to Light)' },
};

export default function AuthThemeToggle({ className = '' }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const current = themeDetails[theme] || themeDetails.amoled;

  const handleCycleTheme = () => {
    const nextTheme = themeOrder[theme] || 'amoled';
    setTheme(nextTheme);
  };

  return (
    <button
      type="button"
      onClick={handleCycleTheme}
      title={current.title}
      className={`absolute top-4 right-4 sm:top-6 sm:right-6 z-50 flex items-center justify-center w-9 h-9 rounded-full transition-all duration-200 cursor-pointer shadow-md backdrop-blur-md hover:scale-105 active:scale-95 ${className}`}
      style={{
        background: 'oklch(var(--background-100)/0.85)',
        border: '1px solid oklch(var(--background-200)/0.6)',
        color: 'oklch(var(--primary-400))',
      }}
    >
      <i className={`${current.icon} text-base transition-transform duration-300`} />
    </button>
  );
}
