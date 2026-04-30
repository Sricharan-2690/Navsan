import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/shared/utils/cn';

type ThemePreferenceControlProps = {
  className?: string;
  /** Extra classes for the icon button (layout chrome). */
  buttonClassName?: string;
  /** Reserved for layout tweaks; behavior matches the default control. */
  variant?: 'default' | 'minimal';
};

export function ThemePreferenceControl({
  className,
  buttonClassName,
}: ThemePreferenceControlProps) {
  const { theme, setTheme } = useTheme();

  const isLight = theme === 'light';
  const Icon = isLight ? Sun : Moon;

  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <button
        type="button"
        onClick={() => setTheme(isLight ? 'dark' : 'light')}
        className={cn(
          'rounded-full p-2 text-muted transition-colors hover:bg-muted-surface hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          buttonClassName,
        )}
        title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
        aria-label={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
      >
        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
      </button>
    </div>
  );
}
