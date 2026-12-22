import { useState } from 'react';

interface AssetIconProps {
  src?: string;
  alt: string;
  size?: number;
  cost?: number;
  className?: string;
}

function getBorderColor(cost?: number): string {
  if (!cost) return 'rgba(200, 170, 110, 0.28)';
  const clamped = Math.max(1, Math.min(5, cost));
  return `var(--cost-${clamped})`;
}

/**
 * Displays a champion/item/trait icon with automatic fallback to a clean monogram
 * if offline or if an upstream CDN asset fails to load.
 */
export function AssetIcon({ src, alt, size = 32, cost, className = '' }: AssetIconProps) {
  const [failed, setFailed] = useState(false);
  const borderColor = getBorderColor(cost);
  const initials = alt
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase();

  if (!src || failed) {
    return (
      <span
        className={`asset-icon asset-fallback ${className}`}
        style={{
          width: size,
          height: size,
          borderColor,
          fontSize: Math.max(9, Math.round(size * 0.34)),
        }}
        title={alt}
        aria-label={alt}
      >
        {initials || '?'}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`asset-icon ${className}`}
      style={{
        width: size,
        height: size,
        borderColor,
      }}
    />
  );
}
