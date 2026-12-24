import { useState } from 'react';
import { PRODUCT_BRAND } from '@/constants/config';
import { cn } from '@/utils/formatters';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, className }: BrandLogoProps) {
  const [stage, setStage] = useState<'local' | 'remote' | 'fallback'>('local');

  const handleError = () => {
    setStage((prev) => (prev === 'local' ? 'remote' : 'fallback'));
  };

  if (stage === 'fallback') {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-lg bg-magenta-500 font-display font-bold text-white shadow-sm',
          compact ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-sm',
          className
        )}
        aria-label={PRODUCT_BRAND.company}
      >
        LO
      </div>
    );
  }

  return (
    <img
      src={stage === 'local' ? PRODUCT_BRAND.logoLocal : PRODUCT_BRAND.logoRemote}
      alt={PRODUCT_BRAND.company}
      onError={handleError}
      className={cn(
        'object-contain shrink-0 rounded-md bg-white/95 p-0.5',
        compact ? 'h-8 w-8' : 'h-9 w-9',
        className
      )}
    />
  );
}
