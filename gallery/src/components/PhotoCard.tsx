/**
 * Photo Card Component
 * Individual photo thumbnail in the grid
 */

import { useState, useCallback } from 'react';
import type { Photo } from '../types';

interface PhotoCardProps {
  photo: Photo;
  onClick: () => void;
}

export function PhotoCard({ photo, onClick }: PhotoCardProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState(false);

  // 개발 환경에서는 Admin 서버 사용
  const getImageUrl = (path: string) => {
    if (import.meta.env.DEV) {
      return `http://localhost:3001${path}`;
    }
    // 프로덕션에서는 R2 URL로 변환 (나중에 설정)
    return path;
  };

  const handleLoad = useCallback(() => {
    setIsLoaded(true);
  }, []);

  const handleError = useCallback(() => {
    setError(true);
    setIsLoaded(true);
  }, []);

  const thumbUrl = getImageUrl(photo.assets.thumb || photo.assets.small);

  return (
    <div
      onClick={onClick}
      className="photo-card aspect-square bg-gray-100 rounded-lg"
    >
      {/* Placeholder */}
      {!isLoaded && (
        <div className="absolute inset-0 img-placeholder rounded-lg" />
      )}

      {/* Image */}
      {!error ? (
        <img
          src={thumbUrl}
          alt={photo.id}
          loading="lazy"
          onLoad={handleLoad}
          onError={handleError}
          className={`
            w-full h-full object-cover rounded-lg
            transition-opacity duration-300
            ${isLoaded ? 'opacity-100' : 'opacity-0'}
          `}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-xs">
          {photo.id}
        </div>
      )}
    </div>
  );
}
