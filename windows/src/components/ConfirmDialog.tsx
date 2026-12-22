import { useEffect, useId } from 'react';
import { DesignTokens } from '../styles/tokens';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  isDark: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  isDark,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onCancel]);

  if (!open) return null;

  // High-contrast destructive fill (#c92a35) passes AA contrast with white text in both Light & Dark themes.
  const confirmBg = destructive ? '#c92a35' : DesignTokens.accent;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onCancel}
    >
      <div
        className="glass-modal w-full max-w-[400px] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id={titleId}
          className="text-[16px] font-semibold"
          style={{ color: DesignTokens.primaryText(isDark) }}
        >
          {title}
        </h3>
        <p
          className="mt-2 text-[13px] leading-relaxed"
          style={{ color: DesignTokens.secondaryText(isDark) }}
        >
          {message}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          {cancelLabel && (
            <button
              type="button"
              onClick={onCancel}
              className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-medium transition-colors"
              style={{
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.08)'
                  : 'rgba(15, 23, 41, 0.07)',
                color: DesignTokens.primaryText(isDark),
              }}
            >
              {cancelLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: confirmBg }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
