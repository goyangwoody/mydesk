/**
 * Mobile Grid View Component
 * Same Masonry layout as GridView, but with tighter spacing
 * and compact padding optimized for mobile screens.
 */

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { usePhotosStore } from '../store';
import Masonry from './Masonry';

const PHOTOS_PER_PAGE = 30;

export function MobileGridView() {
  const navigate = useNavigate();
  const { isLoading, error, getFilteredPhotos, selectPhoto } = usePhotosStore();
  const [displayCount, setDisplayCount] = useState(PHOTOS_PER_PAGE);

  const filteredPhotos = getFilteredPhotos();
  const displayedPhotos = filteredPhotos.slice(0, displayCount);
  const hasMore = displayCount < filteredPhotos.length;

  const masonryItems = useMemo(() => {
    return displayedPhotos.map((photo) => {
      const getUrl = (path: string) =>
        import.meta.env.DEV ? `http://localhost:3001${path}` : path;

      const src = getUrl(photo.assets.small || photo.assets.medium);

      const width = photo.width || 1;
      const height = photo.height || 1;

      return {
        id: photo.id,
        img: src,
        url: src,
        width,
        height,
      };
    });
  }, [displayedPhotos]);

  const handlePhotoClick = useCallback((id: string) => {
    selectPhoto(id);
    navigate(`/photo/${id}`);
  }, [navigate, selectPhoto]);

  const loadMore = useCallback(() => {
    setDisplayCount((prev) => prev + PHOTOS_PER_PAGE);
  }, []);

  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMore();
        }
      },
      { threshold: 0.1, rootMargin: '1200px' }
    );

    const target = loadMoreRef.current;
    if (target) {
      observer.observe(target);
    }

    return () => {
      if (target) {
        observer.unobserve(target);
      }
    };
  }, [hasMore, loadMore]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-500">
        <p className="mb-4">Failed to load photos</p>
        <p className="text-sm text-gray-400">{error}</p>
      </div>
    );
  }

  if (filteredPhotos.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500">
        No photos found
      </div>
    );
  }

  return (
    <div className="w-full mx-auto px-2 sm:px-3 pb-16">
      {/* Photo Count */}
      <div className="mb-3 text-sm text-gray-500">
        {filteredPhotos.length} photos
      </div>

      {/* Photo Grid - Masonry Layout (tighter gap for mobile) */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Masonry
          items={masonryItems}
          onItemClick={(id) => handlePhotoClick(id)}
          gap={6}
          animateFrom="bottom"
          blurToFocus={true}
          stagger={0.05}
        />
      </motion.div>

      {/* Infinite Scroll trigger */}
      {hasMore && (
        <div ref={loadMoreRef} className="mt-8 flex justify-center h-10 w-full mb-8">
          <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
          <span className="sr-only">Loading more...</span>
        </div>
      )}
    </div>
  );
}
