/**
 * Grid View Component
 * Justified gallery layout - 행 높이 고정, 원본 비율 유지
 */

import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { RowsPhotoAlbum } from 'react-photo-album';
import 'react-photo-album/rows.css';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

const PHOTOS_PER_PAGE = 30;
const TARGET_ROW_HEIGHT = 280; // 행 높이 (px)

export function GridView() {
  const navigate = useNavigate();
  const { isLoading, error, getFilteredPhotos, selectPhoto } = usePhotosStore();
  const [displayCount, setDisplayCount] = useState(PHOTOS_PER_PAGE);
  
  const filteredPhotos = getFilteredPhotos();
  const displayedPhotos = filteredPhotos.slice(0, displayCount);
  const hasMore = displayCount < filteredPhotos.length;

  // react-photo-album 형식으로 변환 (srcSet 포함)
  const photos = useMemo(() => {
    return displayedPhotos.map((photo) => {
      // 이미지 URL 생성 헬퍼
      const getUrl = (path: string) => 
        import.meta.env.DEV ? `http://localhost:3001${path}` : path;
      
      // 기본 src (small 사용 - thumb 삭제됨)
      const src = getUrl(photo.assets.small || photo.assets.medium);
      
      // 비율 정보가 없으면 기본값 사용 (3:2)
      const width = photo.width || 3;
      const height = photo.height || 2;
      const aspectRatio = width / height;
      
      // srcSet 구성: small(1x), medium(2x) - x-descriptor 개념
      const srcSet = [
        { src: getUrl(photo.assets.small), width: 512, height: Math.round(512 / aspectRatio) },
        { src: getUrl(photo.assets.medium), width: 1024, height: Math.round(1024 / aspectRatio) },
      ];
      
      return {
        src,
        width,
        height,
        srcSet,
        key: photo.id,
        photo, // 원본 데이터 보존
      };
    });
  }, [displayedPhotos]);

  const handlePhotoClick = useCallback(({ photo }: { photo: typeof photos[0] }) => {
    const originalPhoto = photo.photo as Photo;
    selectPhoto(originalPhoto.id);
    navigate(`/photo/${originalPhoto.id}`);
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

      {/* Photo Grid - Justified Layout */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        <RowsPhotoAlbum
          photos={photos}
          targetRowHeight={TARGET_ROW_HEIGHT}
          rowConstraints={{ minPhotos: 1, maxPhotos: 5 }}
          spacing={16}
          onClick={handlePhotoClick}
          componentsProps={{
            image: {
              loading: 'lazy',
              className: 'hover:opacity-90 transition-opacity cursor-pointer',
            },
          }}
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
