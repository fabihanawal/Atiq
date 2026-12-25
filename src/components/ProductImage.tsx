import { useState } from 'react';
import { Flame, Fuel } from 'lucide-react';
import type { ProductCategory } from '../types';

interface ProductImageProps {
  src: string;
  alt: string;
  category: ProductCategory;
  className?: string;
}

export function ProductImage({ src, alt, category, className = '' }: ProductImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-[#0B1F5B]/70 p-4 text-center ${className}`}
      >
        {category === 'fuel' ? (
          <Fuel className="w-10 h-10 mb-2 text-[#C81E1E]" />
        ) : (
          <Flame className="w-10 h-10 mb-2 text-[#0B1F5B]" />
        )}
        <span className="text-xs font-medium text-slate-600 line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
      loading="lazy"
    />
  );
}
