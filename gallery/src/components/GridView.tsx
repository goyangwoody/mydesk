/**
 * Grid View Component
 * Masonry layout using custom GSAP component
 */

import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { usePhotosStore } from '../store';
import Masonry from './Masonry';

const PHOTOS_PER_PAGE = 30;

export function GridView() {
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

      const width = photo.width || 3;
      const height = photo.height || 2;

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
    <div className="max-w-7xl mx-auto px-6 pb-16">
      {/* Photo Count */}
      <div className="mb-6 text-sm text-gray-500">
        {filteredPhotos.length} photos
      </div>

      {/* Photo Grid - Masonry Layout */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <Masonry
          items={masonryItems}
          onItemClick={(id) => handlePhotoClick(id)}
          animateFrom="bottom"
          blurToFocus={true}
          stagger={0.05}
        />
      </motion.div>

      {/* Load More Button */}
      {hasMore && (
        <div className="mt-12 text-center">
          <button
            onClick={loadMore}
            className="btn btn-secondary"
          >
            Load more ({filteredPhotos.length - displayCount} remaining)
          </button>
        </div>
      )}
    </div>
  );
}
