/**
 * MobileMainView — Hero photo + City menu (snap scroll)
 *
 * Section 1 (hero):  Full-viewport cover photo from rating=5 pool (portrait preferred).
 *                    Bottom-left: city + country, bottom-right: capture date.
 *                    Metadata fades out to the sides on scroll (framer-motion).
 *
 * Section 2 (cities): Dark-bg FlowingMenu listing all cities.
 *                     Internally scrollable (14 items > viewport).
 */

import { useRef, useMemo, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import { usePhotosStore } from '../store';
import { MobileCityMenu } from './MobileCityMenu';
import type { Photo } from '../types';

// ── Helpers ────────────────────────────────────────────

/** Pick a hero photo: rating=5, prefer portrait, session-stable random. */
function pickHeroPhoto(photos: Photo[]): Photo | null {
  const rating5 = photos.filter((p) => p.rating === 5);
  if (rating5.length === 0) return null;

  const portraits = rating5.filter((p) => (p.height || 0) > (p.width || 0));
  const pool = portraits.length > 0 ? portraits : rating5;

  // Session-stable: reuse the same photo within a browser session
  const KEY = 'mobile_hero_photo_id';
  const storedId = sessionStorage.getItem(KEY);
  if (storedId) {
    const found = pool.find((p) => p.id === storedId);
    if (found) return found;
  }

  const selected = pool[Math.floor(Math.random() * pool.length)];
  sessionStorage.setItem(KEY, selected.id);
  return selected;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}.${m}.${day}`;
}

// ── Component ──────────────────────────────────────────

export function MobileMainView() {
  const photos = usePhotosStore((s) => s.photos);
  const getCitiesWithRepresentative = usePhotosStore((s) => s.getCitiesWithRepresentative);

  const containerRef = useRef<HTMLDivElement>(null);
  const citySectionRef = useRef<HTMLElement>(null);
  const location = useLocation();

  // Hero photo (session-stable)
  const heroPhoto = useMemo(() => pickHeroPhoto(photos), [photos]);

  // Scroll to city menu when returning from city detail
  useEffect(() => {
    const state = location.state as { scrollToCities?: boolean } | null;
    if (state?.scrollToCities && citySectionRef.current) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        citySectionRef.current?.scrollIntoView({ behavior: 'instant' });
      });
      // Clear the state so refreshing doesn't re-scroll
      window.history.replaceState({}, '');
    }
  }, [location.state]);

  // City data for menu
  const HIDDEN_CITIES = ['seattle', 'ann-arbor', 'chuncheon-si', 'paju-si', 'ann arbor', 'goyang-si'];
  const CITY_DISPLAY_NAMES: Record<string, string> = { 'Washington': 'Washington D.C.' };
  const cities = useMemo(() => {
    return getCitiesWithRepresentative()
      .filter((c) => !HIDDEN_CITIES.includes(c.name.toLowerCase()))
      .map((c) => ({
        ...c,
        name: CITY_DISPLAY_NAMES[c.name] ?? c.name,
      }));
  }, [photos, getCitiesWithRepresentative]);

  // Scroll-based metadata fade
  const { scrollYProgress } = useScroll({ container: containerRef });
  const leftX = useTransform(scrollYProgress, [0, 0.35], [0, -120]);
  const rightX = useTransform(scrollYProgress, [0, 0.35], [0, 120]);
  const metaOpacity = useTransform(scrollYProgress, [0, 0.25], [1, 0]);

  // Hero image loaded state for fade-in
  const [heroLoaded, setHeroLoaded] = useState(false);

  if (!heroPhoto) return null;

  return (
    <div
      ref={containerRef}
      className="h-dvh overflow-y-auto overflow-x-hidden"
      style={{ scrollSnapType: 'y mandatory' }}
    >
      {/* ── Section 1: Hero ── */}
      <section
        className="relative h-dvh flex-shrink-0 overflow-hidden"
        style={{ scrollSnapAlign: 'start' }}
      >
        {/* Blurred placeholder (instant) */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${heroPhoto.assets.placeholder})`,
            filter: 'blur(20px)',
            transform: 'scale(1.1)',
          }}
        />

        {/* High-res cover image */}
        <img
          src={heroPhoto.assets.large}
          alt=""
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
          style={{ opacity: heroLoaded ? 1 : 0 }}
          onLoad={() => setHeroLoaded(true)}
          loading="eager"
          decoding="async"
        />

        {/* Bottom gradient for text contrast */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />

        {/* Metadata overlay */}
        <div className="absolute inset-x-0 bottom-0 px-6 pb-12 flex justify-between items-end pointer-events-none">
          {/* Left — Location */}
          <motion.div style={{ x: leftX, opacity: metaOpacity }}>
            <p
              className="text-white font-bold text-lg tracking-wide"
              style={{ textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}
            >
              {CITY_DISPLAY_NAMES[heroPhoto.location?.city.name ?? ''] ?? heroPhoto.location?.city.name}
            </p>
            <p
              className="text-white/60 text-sm mt-0.5"
              style={{ textShadow: '0 1px 4px rgba(0,0,0,0.5)' }}
            >
              {heroPhoto.location?.city.country}
            </p>
          </motion.div>

          {/* Right — Date */}
          <motion.div style={{ x: rightX, opacity: metaOpacity }}>
            <p
              className="text-white font-bold text-lg tracking-wide text-right"
              style={{ textShadow: '0 1px 8px rgba(0,0,0,0.6)' }}
            >
              {formatDate(heroPhoto.captureDate)}
            </p>
          </motion.div>
        </div>

        {/* Scroll-down hint */}
        <motion.div
          className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none"
          animate={{ y: [0, 6, 0] }}
          transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
        >
          <svg width="20" height="10" viewBox="0 0 20 10" fill="none">
            <path d="M1 1L10 9L19 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </motion.div>
      </section>

      {/* ── Section 2: City Menu ── */}
      <section
        ref={citySectionRef}
        className="h-dvh flex-shrink-0"
        style={{ scrollSnapAlign: 'start' }}
      >
        <MobileCityMenu cities={cities} />
      </section>
    </div>
  );
}
