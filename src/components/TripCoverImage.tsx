import { Compass } from 'lucide-react';
import { useState } from 'react';
import { isSafeAssetPath } from '../lib/format.ts';

interface TripCoverImageProps {
  src: string | null | undefined;
  title: string;
  destination: string;
  className?: string;
}

export function TripCoverImage({ src, title, destination, className = '' }: TripCoverImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = isSafeAssetPath(src) && !failed ? src! : null;

  if (!validSrc) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-slate-800 via-slate-700 to-teal-900 flex items-end p-4 ${className}`}
        role="img"
        aria-label={`${title} — ${destination}`}
      >
        <Compass className="absolute right-4 top-4 w-8 h-8 text-white/20" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-300 truncate">{destination}</p>
          <p className="font-display text-sm font-semibold text-white truncate">{title}</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
      <img
        src={validSrc}
        alt={`${title} in ${destination}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}
