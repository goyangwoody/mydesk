/**
 * PageControl — iOS UIPageControl-style indicator with scrubbing.
 *
 * Features:
 *  - Dot indicators with the active dot highlighted
 *  - When total > maxDots, uses a "fisheye" window: dots near current are
 *    full-size, edge dots shrink, and the window scrolls with the page
 *  - Tap a dot → jump to that page
 *  - Long-press + horizontal drag (scrubbing) → pages update in real time
 *  - Release → snaps to current page
 */

import { useRef, useCallback, useState, useEffect } from 'react';

interface PageControlProps {
  /** Total number of pages */
  total: number;
  /** Currently active page index (0-based) */
  current: number;
  /** Called when user changes to a new page */
  onChange: (index: number) => void;
  /** Max dots visible at once before fisheye kicks in (default 7) */
  maxDots?: number;
}

// ── Constants ──────────────────────────────────────────

const DOT_SIZE = 7;          // px — normal dot diameter
const DOT_GAP = 6;           // px — gap between dots
const ACTIVE_SIZE = 8;       // px — active dot diameter
const SMALL_SIZE = 4.5;      // px — edge dots in fisheye mode
const TINY_SIZE = 3;         // px — outermost dots
const SCRUB_THRESHOLD = 150; // ms — hold before scrubbing activates

export function PageControl({
  total,
  current,
  onChange,
  maxDots = 9,
}: PageControlProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const scrubTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubStartX = useRef(0);
  const scrubStartIndex = useRef(0);

  // ── Fisheye window calculation ──────────────────────
  const useFisheye = total > maxDots;
  const halfWindow = Math.floor(maxDots / 2);

  let windowStart: number;
  let windowEnd: number;

  if (!useFisheye) {
    windowStart = 0;
    windowEnd = total - 1;
  } else {
    windowStart = Math.min(
      Math.max(current - halfWindow, 0),
      total - maxDots,
    );
    windowEnd = windowStart + maxDots - 1;
  }

  const getDotSize = (index: number): number => {
    if (index === current) return ACTIVE_SIZE;
    if (!useFisheye) return DOT_SIZE;
    const distFromEdge = Math.min(index - windowStart, windowEnd - index);
    if (distFromEdge <= 0) return TINY_SIZE;
    if (distFromEdge <= 1) return SMALL_SIZE;
    return DOT_SIZE;
  };

  // ── Resolve page index from touch X position ───────
  const resolveIndexFromX = useCallback(
    (clientX: number) => {
      if (!containerRef.current) return current;
      const rect = containerRef.current.getBoundingClientRect();
      // Fraction across the container width → map to page range
      const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return Math.round(fraction * (total - 1));
    },
    [current, total],
  );

  // ── Touch handlers for scrubbing ───────────────────

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      const touch = e.touches[0];
      scrubStartX.current = touch.clientX;
      scrubStartIndex.current = current;

      // Start timer for long-press → scrub mode
      scrubTimer.current = setTimeout(() => {
        setIsScrubbing(true);
      }, SCRUB_THRESHOLD);
    },
    [current],
  );

  const handleTouchMove = useCallback(
    (e: TouchEvent) => {
      if (!isScrubbing && scrubTimer.current) {
        // If moved enough before timer, start scrubbing immediately
        const dx = Math.abs(e.touches[0].clientX - scrubStartX.current);
        if (dx > 8) {
          if (scrubTimer.current) clearTimeout(scrubTimer.current);
          setIsScrubbing(true);
        }
      }

      if (isScrubbing || Math.abs(e.touches[0].clientX - scrubStartX.current) > 8) {
        e.preventDefault(); // prevent scroll
        const newIndex = resolveIndexFromX(e.touches[0].clientX);
        if (newIndex !== current) {
          onChange(newIndex);
        }
      }
    },
    [isScrubbing, current, onChange, resolveIndexFromX],
  );

  const handleTouchEnd = useCallback(() => {
    if (scrubTimer.current) {
      clearTimeout(scrubTimer.current);
      scrubTimer.current = null;
    }
    setIsScrubbing(false);
  }, []);

  // Register touch listeners with { passive: false } so preventDefault works
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    return () => {
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleTouchMove, handleTouchEnd]);

  // ── Tap handler (for non-scrub taps) ───────────────
  const handleDotTap = useCallback(
    (index: number) => {
      if (!isScrubbing && index !== current) {
        onChange(index);
      }
    },
    [isScrubbing, current, onChange],
  );

  // ── Mouse handlers (desktop fallback) ──────────────

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      scrubStartX.current = e.clientX;
      scrubStartIndex.current = current;
      scrubTimer.current = setTimeout(() => {
        setIsScrubbing(true);
      }, SCRUB_THRESHOLD);

      const handleMouseMove = (ev: MouseEvent) => {
        if (!isScrubbing) {
          const dx = Math.abs(ev.clientX - scrubStartX.current);
          if (dx > 8) {
            if (scrubTimer.current) clearTimeout(scrubTimer.current);
            setIsScrubbing(true);
          }
        }
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const fraction = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
        const newIndex = Math.round(fraction * (total - 1));
        if (newIndex !== current) {
          onChange(newIndex);
        }
      };

      const handleMouseUp = () => {
        if (scrubTimer.current) clearTimeout(scrubTimer.current);
        setIsScrubbing(false);
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };

      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    },
    [current, total, onChange, isScrubbing],
  );

  // ── Render ─────────────────────────────────────────

  const dots: React.ReactElement[] = [];
  for (let i = windowStart; i <= windowEnd; i++) {
    const size = getDotSize(i);
    const isActive = i === current;
    dots.push(
      <button
        key={i}
        onClick={() => handleDotTap(i)}
        className="flex-shrink-0 rounded-full transition-all duration-200 ease-out"
        style={{
          width: size,
          height: size,
          backgroundColor: isActive ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.3)',
          margin: `0 ${DOT_GAP / 2}px`,
        }}
        aria-label={`Page ${i + 1}`}
      />,
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex items-center justify-center py-2 touch-none"
      onTouchStart={handleTouchStart}
      onMouseDown={handleMouseDown}
      role="tablist"
      aria-label="Page control"
      style={{ minHeight: 24 }}
    >
      {dots}
    </div>
  );
}
