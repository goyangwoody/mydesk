/**
 * Grid View Component
 * Masonry layout using custom GSAP component
 * Supports date-based, color spectrum, and location-based sorting
 */

import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { usePhotosStore } from '../store';
import Masonry from './Masonry';
import type { Photo } from '../types';

// ==========================================
// Pinch-to-zoom column control hook
// ==========================================
function usePinchColumns({
  minCols = 2,
  maxCols = 10,
}: { minCols?: number; maxCols?: number } = {}) {
  const [colOverride, setColOverride] = useState<number | null>(null);
  const baseDistRef = useRef<number | null>(null);
  const baseColsRef = useRef<number>(4);

  // Get current media-based default
  const getMediaCols = useCallback(() => {
    const w = window.innerWidth;
    if (w >= 2000) return 8;
    if (w >= 1500) return 7;
    if (w >= 1200) return 6;
    if (w >= 900) return 5;
    if (w >= 600) return 3;
    if (w >= 380) return 3;
    return 2;
  }, []);

  useEffect(() => {
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        baseDistRef.current = Math.hypot(dx, dy);
        baseColsRef.current = colOverride ?? getMediaCols();
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && baseDistRef.current !== null) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const ratio = dist / baseDistRef.current;

        // Zoom in (spread) → fewer cols, zoom out (pinch) → more cols
        const newCols = Math.round(baseColsRef.current / ratio);
        const clamped = Math.max(minCols, Math.min(maxCols, newCols));
        setColOverride(clamped);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        baseDistRef.current = null;
      }
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [colOverride, getMediaCols, minCols, maxCols]);

  // Reset override on window resize (orientation change etc.)
  useEffect(() => {
    const handler = () => setColOverride(null);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, []);

  // Ctrl + wheel on desktop
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const current = colOverride ?? getMediaCols();
      const next = e.deltaY > 0
        ? Math.min(maxCols, current + 1)  // scroll down / pinch-out → more cols
        : Math.max(minCols, current - 1); // scroll up / pinch-in → fewer cols
      setColOverride(next);
    };
    document.addEventListener('wheel', handleWheel, { passive: false });
    return () => document.removeEventListener('wheel', handleWheel);
  }, [colOverride, getMediaCols, minCols, maxCols]);

  return colOverride;
}

const PHOTOS_PER_PAGE = 30;

// Rainbow spectrum order for color sorting
const COLOR_SPECTRUM_ORDER: Record<string, number> = {
  Red: 0,
  Orange: 1,
  Yellow: 2,
  Green: 3,
  Teal: 4,
  Blue: 5,
  Purple: 6,
  Pink: 7,
  Brown: 8,
  White: 9,
  Gray: 10,
  Black: 11,
};

type SortMode = 'date' | 'color' | 'place';

function sortByColor(photos: Photo[]): Photo[] {
  return [...photos].sort((a, b) => {
    const aOrder = COLOR_SPECTRUM_ORDER[a.colorTheme ?? ''] ?? 99;
    const bOrder = COLOR_SPECTRUM_ORDER[b.colorTheme ?? ''] ?? 99;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return new Date(b.captureDate).getTime() - new Date(a.captureDate).getTime();
  });
}

/** Group photos by city, sorted by photo count descending */
interface CityGroup {
  city: string;
  country: string;
  dateRange: string; // e.g. "2024.6 – 2025.1"
  photos: Photo[];
}

function groupByCity(photos: Photo[]): CityGroup[] {
  const map = new Map<string, Photo[]>();
  for (const p of photos) {
    const cityName = p.location?.city?.name || 'Unknown';
    if (!map.has(cityName)) map.set(cityName, []);
    map.get(cityName)!.push(p);
  }

  const groups: CityGroup[] = [];
  for (const [city, cityPhotos] of map) {
    // Sort within group by date (newest first)
    cityPhotos.sort((a, b) => new Date(b.captureDate).getTime() - new Date(a.captureDate).getTime());
    const country = cityPhotos[0]?.location?.city?.country || '';

    // Compute date range
    const dates = cityPhotos.map(p => new Date(p.captureDate)).filter(d => !isNaN(d.getTime()));
    let dateRange = '';
    if (dates.length > 0) {
      const oldest = new Date(Math.min(...dates.map(d => d.getTime())));
      const newest = new Date(Math.max(...dates.map(d => d.getTime())));
      const fmt = (d: Date) => `${d.getFullYear()}.${d.getMonth() + 1}`;
      dateRange = fmt(oldest) === fmt(newest) ? fmt(newest) : `${fmt(oldest)} – ${fmt(newest)}`;
    }

    groups.push({ city, country, dateRange, photos: cityPhotos });
  }

  // Sort groups by photo count (most photos first)
  groups.sort((a, b) => b.photos.length - a.photos.length);
  return groups;
}

function photoToMasonryItem(photo: Photo) {
  const getUrl = (path: string) =>
    import.meta.env.DEV ? `http://localhost:3001${path}` : path;
  const src = getUrl(photo.assets.small || photo.assets.medium);
  return {
    id: photo.id,
    img: src,
    url: src,
    width: photo.width || 1,
    height: photo.height || 1,
  };
}

// Country code → flag emoji
function countryFlag(code: string): string {
  if (!code || code.length !== 2) return '';
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map(c => 0x1f1e6 + c.charCodeAt(0) - 65),
  );
}

export function GridView() {
  const navigate = useNavigate();
  const { isLoading, error, getFilteredPhotos, selectPhoto } = usePhotosStore();
  const [displayCount, setDisplayCount] = useState(PHOTOS_PER_PAGE);
  const [sortMode, setSortMode] = useState<SortMode>('date');
  const pinchColumns = usePinchColumns({ minCols: 2, maxCols: 10 });

  const filteredPhotos = getFilteredPhotos();

  const sortedPhotos = useMemo(() => {
    if (sortMode === 'color') return sortByColor(filteredPhotos);
    return filteredPhotos;
  }, [filteredPhotos, sortMode]);

  // City groups (only computed when place mode)
  const cityGroups = useMemo(() => {
    if (sortMode !== 'place') return [];
    return groupByCity(filteredPhotos);
  }, [filteredPhotos, sortMode]);

  const displayedPhotos = sortedPhotos.slice(0, displayCount);
  const hasMore = displayCount < sortedPhotos.length;

  const masonryItems = useMemo(() => {
    return displayedPhotos.map(photoToMasonryItem);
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
    <div className="max-w-7xl mx-auto px-6 pb-16">
      {/* Pretendard font */}
      <style>{`
        @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.8/dist/web/variable/pretendardvariable.css");
        .font-editorial {
          font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
        }
      `}</style>

      {/* Header: Photo Count + Sort Toggle */}
      <div className="mb-6 flex items-center justify-between">
        <span className="text-sm text-gray-500">
          {filteredPhotos.length} photos
        </span>

        {/* Sort Toggle */}
        <div className="flex items-center bg-gray-100 rounded-full p-0.5">
          <button
            onClick={() => setSortMode('date')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
              sortMode === 'date'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            Date
          </button>
          <button
            onClick={() => setSortMode('color')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
              sortMode === 'color'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <span className="inline-block w-2 h-2 rounded-full bg-gradient-to-r from-red-500 via-green-500 to-blue-500" />
            Color
          </button>
          <button
            onClick={() => setSortMode('place')}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-all flex items-center gap-1 ${
              sortMode === 'place'
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" />
              <circle cx="12" cy="9" r="2.5" />
            </svg>
            Place
          </button>
        </div>
      </div>

      {/* === PLACE MODE: City-sectioned view === */}
      {sortMode === 'place' ? (
        <div className="space-y-16">
          {cityGroups.map((group) => (
            <section key={group.city}>
              {/* City Section Header */}
              <motion.div
                className="mb-6 font-editorial"
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
              >
                <div className="flex items-baseline gap-3">
                  <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight">
                    {group.city}
                  </h2>
                  <span className="text-lg">{countryFlag(group.country)}</span>
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-sm text-gray-400 font-light tracking-wide">
                    {group.dateRange}
                  </span>
                  <span className="text-gray-200">·</span>
                  <span className="text-sm text-gray-400 font-light">
                    {group.photos.length} photos
                  </span>
                </div>
              </motion.div>

              {/* City Masonry Grid */}
              <Masonry
                items={group.photos.map(photoToMasonryItem)}
                onItemClick={(id) => handlePhotoClick(id)}
                columnOverride={pinchColumns ?? undefined}
                animateFrom="bottom"
                blurToFocus={true}
                stagger={0.04}
              />
            </section>
          ))}
        </div>
      ) : (
        /* === DATE / COLOR MODE: Flat masonry === */
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <Masonry
              items={masonryItems}
              onItemClick={(id) => handlePhotoClick(id)}
              columnOverride={pinchColumns ?? undefined}
              animateFrom="bottom"
              blurToFocus={true}
              stagger={0.05}
            />
          </motion.div>

          {/* Infinite Scroll trigger */}
          {hasMore && (
            <div ref={loadMoreRef} className="mt-12 flex justify-center h-10 w-full mb-10">
              <div className="w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
              <span className="sr-only">Loading more...</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
