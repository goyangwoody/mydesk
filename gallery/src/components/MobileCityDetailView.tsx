/**
 * MobileCityDetailView — Detail view for a single city on mobile.
 *
 * Shows city photos in a draggable/tappable card stack at the center,
 * with a blurred background derived from the current photo's placeholder,
 * and metadata below:
 *   - Date & Location (prominent, white)
 *   - EXIF & Tags (subdued, gray-400)
 *
 * Header: ← back + city name + page indicator (e.g. "3 / 12")
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { usePhotosStore } from '../store';
import { MobileCardStack } from './MobileCardStack';
import { PageControl } from './PageControl';
import type { Photo } from '../types';

// ── Helpers ────────────────────────────────────────────

const getImageUrl = (path: string) =>
  import.meta.env.DEV ? `http://localhost:3001${path}` : path;

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

// ── Component ──────────────────────────────────────────

export function MobileCityDetailView() {
  const { cityName: rawCityName } = useParams<{ cityName: string }>();
  const navigate = useNavigate();
  const photos = usePhotosStore((s) => s.photos);

  const cityName = rawCityName ? decodeURIComponent(rawCityName) : '';

  // Reverse display-name mapping (display name → data name)
  const CITY_DATA_NAMES: Record<string, string> = { 'Washington D.C.': 'Washington' };
  const dataCityName = CITY_DATA_NAMES[cityName] ?? cityName;

  // Filter photos for this city, rating >= 3, sorted by date (newest first)
  const cityPhotos = useMemo(() => {
    return photos
      .filter(
        (p) =>
          p.location?.city.name === dataCityName && (p.rating ?? 0) >= 3,
      )
      .sort(
        (a, b) =>
          new Date(a.captureDate).getTime() - new Date(b.captureDate).getTime(),
      );
  }, [photos, cityName]);

  // Current top card index (photo index)
  const [currentIndex, setCurrentIndex] = useState(0);
  // Target for external navigation (page control → card stack)
  const [targetIndex, setTargetIndex] = useState<number | undefined>(undefined);

  // Reset index when city changes
  useEffect(() => {
    setCurrentIndex(0);
  }, [cityName]);

  const currentPhoto: Photo | undefined = cityPhotos[currentIndex];
  const country = cityPhotos[0]?.location?.city.country ?? '';

  // Build card nodes — only load images near the current index for performance
  const PRELOAD_RADIUS = 2; // load current ± 2 cards
  const cardNodes = useMemo(() => {
    return cityPhotos.map((photo, i) => {
      const aspectRatio =
        photo.width && photo.height ? photo.width / photo.height : 3 / 2;
      const shouldLoad =
        Math.abs(i - currentIndex) <= PRELOAD_RADIUS ||
        Math.abs(i - currentIndex + cityPhotos.length) <= PRELOAD_RADIUS ||
        Math.abs(i - currentIndex - cityPhotos.length) <= PRELOAD_RADIUS;

      return (
        <div
          key={photo.id}
          className="w-full h-full flex items-center justify-center"
        >
          {shouldLoad ? (
            <img
              src={getImageUrl(photo.assets.large || photo.assets.medium)}
              alt={photo.id}
              className="max-w-full max-h-full object-contain rounded-2xl pointer-events-none"
              style={{ aspectRatio }}
              draggable={false}
            />
          ) : (
            <div
              className="w-full h-full rounded-2xl"
              style={{
                aspectRatio,
                backgroundColor: 'rgba(255,255,255,0.05)',
              }}
            />
          )}
        </div>
      );
    });
  }, [cityPhotos, currentIndex]);

  const handleCardChange = useCallback((topIndex: number) => {
    setCurrentIndex(topIndex);
  }, []);

  const handlePageControlChange = useCallback((index: number) => {
    setCurrentIndex(index);
    setTargetIndex(index);
  }, []);

  const handleBack = useCallback(() => {
    navigate('/m', { state: { scrollToCities: true } });
  }, [navigate]);

  // ── Empty state ──────────────────────────────────────
  if (cityPhotos.length === 0) {
    return (
      <div className="h-dvh flex flex-col items-center justify-center bg-black text-white">
        <p className="text-lg mb-4">No photos in {cityName}</p>
        <button
          onClick={handleBack}
          className="text-sm text-white/60 underline"
        >
          Go back
        </button>
      </div>
    );
  }

  // ── Current photo's placeholder for blur background ──
  const placeholderSrc = currentPhoto?.assets.placeholder ?? '';

  return (
    <div className="relative h-dvh overflow-hidden select-none bg-black flex flex-col">
      {/* ── Blurred background (crossfade — no mode="wait" to avoid white flash) ── */}
      <AnimatePresence>
        <motion.div
          key={currentPhoto?.id ?? 'bg'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="absolute inset-0 z-0"
        >
          {placeholderSrc && (
            <img
              src={placeholderSrc}
              alt=""
              className="absolute inset-0 w-full h-full object-cover scale-110"
              style={{ filter: 'blur(50px) saturate(1.4) brightness(0.5)' }}
              draggable={false}
            />
          )}
          {/* Dark overlay for readability */}
          <div className="absolute inset-0 bg-black/40" />
        </motion.div>
      </AnimatePresence>

      {/* ── Header ── */}
      <header
        className="relative z-20 flex items-center px-4 shrink-0"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)', height: 'calc(env(safe-area-inset-top, 0px) + 48px + 0.75rem)' }}
      >
        <button
          onClick={handleBack}
          className="flex items-center gap-1 text-white/80 active:text-white h-12"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
          <span className="text-sm font-medium">Back</span>
        </button>

        <div className="flex-1 flex flex-col items-center">
          <span className="text-white text-sm font-semibold tracking-wide uppercase">
            {cityName}
          </span>
          {country && (
            <span className="text-white/50 text-[10px] tracking-wider">
              {country}
            </span>
          )}
        </div>

        {/* Spacer to balance the back button width and keep city name centered (menu button occupies this space) */}
        <div className="w-12" />
      </header>

      {/* ── Card Stack (fills available space) ── */}
      <div className="relative z-10 flex-1 px-6 pt-2 pb-4 min-h-0">
        <MobileCardStack
          cards={cardNodes}
          onCardChange={handleCardChange}
          targetIndex={targetIndex}
          sensitivity={100}
          maxVisible={5}
        />
      </div>

      {/* ── Metadata + Page Control (bottom section) ── */}
      <div className="relative z-10 shrink-0 px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="overflow-y-auto scrollbar-hide" style={{ maxHeight: '22vh', scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' }}>
          {currentPhoto && <MetadataSection photo={currentPhoto} />}
        </div>
        {cityPhotos.length > 1 && (
          <div className="mt-3">
            <PageControl
              total={cityPhotos.length}
              current={currentIndex}
              onChange={handlePageControlChange}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Metadata Section ───────────────────────────────────

function MetadataSection({ photo }: { photo: Photo }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={photo.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.3 }}
        className="space-y-4"
      >
        {/* ── Primary: Date & Location (prominent white) ── */}
        <div className="space-y-1">
          <p className="text-white text-base font-medium">
            {formatDate(photo.captureDate)}
          </p>

          {photo.location && (
            <div>
              <p className="text-white text-sm">
                {photo.location.city.name}
                {photo.location.city.region
                  ? `, ${photo.location.city.region}`
                  : ''}
                {' · '}
                {photo.location.city.country}
              </p>
              {photo.location.nearby && (
                <p className="text-white/70 text-xs mt-0.5">
                  near {photo.location.nearby.name}
                </p>
              )}
            </div>
          )}
        </div>

        {/* ── Divider ── */}
        <div className="h-px bg-white/10" />

        {/* ── Secondary: EXIF (subdued gray) ── */}
        {photo.exif && (
          <div className="space-y-1.5">
            {photo.exif.camera && (
              <p className="text-white/40 text-xs">{photo.exif.camera}</p>
            )}
            {photo.exif.lens && (
              <p className="text-white/35 text-xs">{photo.exif.lens}</p>
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-white/30 text-xs">
              {photo.exif.focalLength && <span>{photo.exif.focalLength}</span>}
              {photo.exif.aperture && <span>{photo.exif.aperture}</span>}
              {photo.exif.shutterSpeed && <span>{photo.exif.shutterSpeed}</span>}
              {photo.exif.iso && <span>ISO {photo.exif.iso}</span>}
            </div>
          </div>
        )}

        {/* ── Tags (subdued) ── */}
        {photo.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {photo.tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 text-[10px] rounded-full bg-white/8 text-white/35 border border-white/8"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* ── Color Theme (subtle dot) ── */}
        {photo.colorTheme && (
          <div className="flex items-center gap-2 pt-1">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: colorThemeToCss(photo.colorTheme) }}
            />
            <span className="text-white/25 text-[10px] tracking-wider uppercase">
              {photo.colorTheme}
            </span>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

// ── Color theme name → CSS color ───────────────────────

function colorThemeToCss(theme: string): string {
  const map: Record<string, string> = {
    Red: '#ef4444',
    Orange: '#f97316',
    Yellow: '#eab308',
    Green: '#22c55e',
    Teal: '#14b8a6',
    Blue: '#3b82f6',
    Purple: '#a855f7',
    Pink: '#ec4899',
    Brown: '#a3724e',
    Gray: '#9ca3af',
    Black: '#6b7280',
    White: '#e5e7eb',
  };
  return map[theme] ?? '#9ca3af';
}
