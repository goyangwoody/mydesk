/**
 * Photo Detail Component
 * Full-screen lightbox with metadata panel
 */

import { useEffect, useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

export function PhotoDetail() {
  const navigate = useNavigate();
  const { photoId } = useParams<{ photoId: string }>();
  const { getPhotoById, getAdjacentPhotoIds, selectPhoto } = usePhotosStore();
  
  const [isImageLoaded, setIsImageLoaded] = useState(false);
  const [direction, setDirection] = useState(0); // -1: prev, 1: next

  const photo = photoId ? getPhotoById(photoId) : undefined;
  const { prev, next } = photoId ? getAdjacentPhotoIds(photoId) : { prev: null, next: null };

  // Close handler
  const handleClose = useCallback(() => {
    selectPhoto(null);
    navigate('/archive');
  }, [navigate, selectPhoto]);

  // Navigate to previous
  const goToPrev = useCallback(() => {
    if (prev) {
      setDirection(-1);
      setIsImageLoaded(false);
      selectPhoto(prev);
      navigate(`/photo/${prev}`, { replace: true });
    }
  }, [prev, navigate, selectPhoto]);

  // Navigate to next
  const goToNext = useCallback(() => {
    if (next) {
      setDirection(1);
      setIsImageLoaded(false);
      selectPhoto(next);
      navigate(`/photo/${next}`, { replace: true });
    }
  }, [next, navigate, selectPhoto]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (e.key === 'ArrowLeft') {
        goToPrev();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleClose, goToPrev, goToNext]);

  // Set current photo on mount
  useEffect(() => {
    if (photoId) {
      selectPhoto(photoId);
    }
  }, [photoId, selectPhoto]);

  // Preload adjacent photos for smooth navigation
  useEffect(() => {
    const preloadImage = (id: string | null) => {
      if (!id) return;
      const photo = getPhotoById(id);
      if (photo?.assets.large) {
        const img = new Image();
        img.src = import.meta.env.DEV 
          ? `http://localhost:3001${photo.assets.large}`
          : photo.assets.large;
      }
    };
    
    preloadImage(prev);
    preloadImage(next);
  }, [prev, next, getPhotoById]);

  if (!photo) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
        <p className="text-gray-500">Photo not found</p>
      </div>
    );
  }

  // 개발 환경에서는 Admin 서버 사용
  const getImageUrl = (path: string) => {
    if (import.meta.env.DEV) {
      return `http://localhost:3001${path}`;
    }
    return path;
  };

  // srcset 구성: medium(1x), large(2x), xl(3x) - x-descriptor
  const imageSrcSet = [
    `${getImageUrl(photo.assets.medium)} 1x`,
    `${getImageUrl(photo.assets.large)} 2x`,
    photo.assets.xl ? `${getImageUrl(photo.assets.xl)} 3x` : null,
  ].filter(Boolean).join(', ');
  const imageSrc = getImageUrl(photo.assets.large || photo.assets.medium);

  // Animation variants
  const slideVariants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 300 : -300,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (direction: number) => ({
      x: direction > 0 ? -300 : 300,
      opacity: 0,
    }),
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-white"
    >
      {/* Close button */}
      <button
        onClick={handleClose}
        className="absolute top-4 right-4 z-10 p-2 text-gray-500 hover:text-gray-900 transition-colors"
        aria-label="Close"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </button>

      {/* Main content */}
      <div className="h-full flex">
        {/* Photo area */}
        <div className="flex-1 relative flex items-center justify-center p-8 bg-gray-50">
          {/* Navigation arrows */}
          {prev && (
            <button
              onClick={goToPrev}
              className="absolute left-4 top-1/2 -translate-y-1/2 p-3 text-gray-400 hover:text-gray-900 transition-colors"
              aria-label="Previous photo"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6"></polyline>
              </svg>
            </button>
          )}

          {next && (
            <button
              onClick={goToNext}
              className="absolute right-4 top-1/2 -translate-y-1/2 p-3 text-gray-400 hover:text-gray-900 transition-colors"
              aria-label="Next photo"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6"></polyline>
              </svg>
            </button>
          )}

          {/* Image with animation */}
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={photo.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="max-w-full max-h-full"
            >
              {!isImageLoaded && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
                </div>
              )}
              <img
                src={imageSrc}
                srcSet={imageSrcSet}
                sizes="100vw"
                alt={photo.id}
                onLoad={() => setIsImageLoaded(true)}
                className={`
                  max-w-full max-h-[calc(100vh-8rem)] object-contain
                  transition-opacity duration-300
                  ${isImageLoaded ? 'opacity-100' : 'opacity-0'}
                `}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Metadata panel */}
        <motion.div
          initial={{ x: 100, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="w-80 border-l border-gray-100 p-6 overflow-y-auto"
        >
          <MetadataPanel photo={photo} />
        </motion.div>
      </div>
    </motion.div>
  );
}

// ============================================
// Metadata Panel
// ============================================

function MetadataPanel({ photo }: { photo: Photo }) {
  // Format date
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      {/* Date */}
      <div>
        <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
          Date
        </h3>
        <p className="text-gray-900">
          {formatDate(photo.captureDate)}
        </p>
      </div>

      {/* Location */}
      {photo.location && (
        <div>
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
            Location
          </h3>
          <p className="text-gray-900">
            {photo.location.city.name}
            {photo.location.city.region && `, ${photo.location.city.region}`}
          </p>
          {photo.location.nearby && (
            <p className="text-sm text-gray-500 mt-1">
              near {photo.location.nearby.name}
            </p>
          )}
        </div>
      )}

      {/* EXIF */}
      {photo.exif && (
        <div>
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
            Camera
          </h3>
          <div className="space-y-2 text-sm">
            {photo.exif.camera && (
              <p className="text-gray-900">{photo.exif.camera}</p>
            )}
            {photo.exif.lens && (
              <p className="text-gray-500">{photo.exif.lens}</p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-gray-500">
              {photo.exif.aperture && <span>{photo.exif.aperture}</span>}
              {photo.exif.shutterSpeed && <span>{photo.exif.shutterSpeed}</span>}
              {photo.exif.iso && <span>ISO {photo.exif.iso}</span>}
              {photo.exif.focalLength && <span>{photo.exif.focalLength}</span>}
            </div>
          </div>
        </div>
      )}

      {/* Tags */}
      {photo.tags.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
            Tags
          </h3>
          <div className="flex flex-wrap gap-2">
            {photo.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-1 text-xs bg-gray-100 text-gray-600 rounded"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Keyboard hints */}
      <div className="pt-4 border-t border-gray-100">
        <p className="text-xs text-gray-400">
          <span className="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-gray-500 font-mono mr-1">←</span>
          <span className="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-gray-500 font-mono mr-2">→</span>
          Navigate
        </p>
        <p className="text-xs text-gray-400 mt-1">
          <span className="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-gray-500 font-mono mr-2">ESC</span>
          Close
        </p>
      </div>
    </div>
  );
}
