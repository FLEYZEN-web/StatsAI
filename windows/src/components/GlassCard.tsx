import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

export interface GlassCardProps {
  children: ReactNode;
  className?: string;
  padding?: number;
  cornerRadius?: number;
  enableHoverLift?: boolean;
  style?: CSSProperties;
}

export function GlassCard({
  children,
  className = '',
  padding = 20,
  cornerRadius = 16,
  enableHoverLift = false,
  style,
}: GlassCardProps) {
  const reduceMotion = useReducedMotion();
  const shouldLift = enableHoverLift && !reduceMotion;

  return (
    <div
      className={`glass-card ${shouldLift ? 'glass-card-hover-lift' : ''} ${className}`}
      style={{
        padding,
        borderRadius: cornerRadius,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
