import { DesignTokens } from '../styles/tokens';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  isDark: boolean;
  ariaLabel: string;
  minWidth?: number;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  isDark,
  ariaLabel,
  minWidth,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="inline-flex items-center rounded-[10px] p-[3px]"
      style={{
        minWidth,
        backgroundColor: isDark
          ? 'rgba(255, 255, 255, 0.08)'
          : 'rgba(15, 23, 41, 0.07)',
      }}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className="flex-1 cursor-pointer rounded-[7px] px-3 py-[5px] text-[12px] font-medium whitespace-nowrap transition-colors"
            style={{
              backgroundColor: selected
                ? isDark
                  ? 'rgba(255, 255, 255, 0.16)'
                  : '#ffffff'
                : 'transparent',
              color: selected
                ? DesignTokens.primaryText(isDark)
                : DesignTokens.secondaryText(isDark),
              boxShadow: selected
                ? isDark
                  ? '0 1px 3px rgba(0, 0, 0, 0.35)'
                  : '0 1px 3px rgba(15, 23, 41, 0.12)'
                : 'none',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
