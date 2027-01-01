import { useState } from 'react';
import { Shield } from 'lucide-react';

interface DistrictEmblemProps {
  logoUrl?: string;
  alt?: string;
  sizeClass?: string;
}

const DEFAULT_EMBLEM = '/src/assets/images/emblem_sumedang_utara_1798724194006.jpg';

export function DistrictEmblem({
  logoUrl,
  alt = 'Lambang Kecamatan',
  sizeClass = 'h-9 w-9',
}: DistrictEmblemProps) {
  const [failed, setFailed] = useState(false);
  const src = logoUrl && logoUrl.trim() ? logoUrl : DEFAULT_EMBLEM;

  if (failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 flex items-center justify-center rounded-md bg-[#0F294A] text-white`}
        aria-label={alt}
      >
        <Shield className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-md object-contain bg-white`}
    />
  );
}
