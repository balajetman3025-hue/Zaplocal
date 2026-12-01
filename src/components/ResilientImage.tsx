import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { resolveAssetUrl } from '../lib/api.ts';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({ src, alt, className = '', fallbackLabel }: ResilientImageProps) {
  const resolvedSrc = resolveAssetUrl(src);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-violet-50 to-purple-100/70 text-violet-700 p-3 text-center ${className}`}
        aria-label={alt}
      >
        <Package className="w-6 h-6 mb-1 opacity-70" />
        <span className="text-[11px] font-medium text-violet-900/70 line-clamp-2">{fallbackLabel || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
