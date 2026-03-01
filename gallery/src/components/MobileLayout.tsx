/**
 * Mobile Layout
 * Minimal shell — BubbleMenu navigation + content outlet.
 */

import { Outlet } from 'react-router-dom';
import { useEffect } from 'react';
import { usePhotosStore } from '../store';
import { MobileBubbleMenu } from './MobileBubbleMenu';

export function MobileLayout() {
  const fetchPhotos = usePhotosStore((state) => state.fetchPhotos);
  const isLoading = usePhotosStore((state) => state.isLoading);

  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  if (isLoading) {
    return (
      <div className="h-dvh flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-white">
      {/* BubbleMenu — floating toggle + pill overlay */}
      <MobileBubbleMenu />

      {/* Content */}
      <Outlet />
    </div>
  );
}
