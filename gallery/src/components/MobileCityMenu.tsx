/**
 * MobileCityMenu — City list with auto-carousel transition.
 *
 * Phase 1 (initial): Dark bg, stagger fade-in of city names as white text.
 * Phase 2 (after delay): Each item transitions to a scrolling marquee carousel
 *         with city name + representative photo pill (staggered per item).
 * Single tap → navigate directly to /m/city/:cityName.
 *
 * Uses GSAP for marquee scroll + phase transitions.
 */

import { useRef, useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap } from 'gsap';
import type { Photo } from '../types';

// ── Types ──────────────────────────────────────────────

export interface CityInfo {
  name: string;
  country: string;
  photoCount: number;
  representativePhoto: Photo;
}

interface MobileCityMenuProps {
  cities: CityInfo[];
}

// ── Constants ──────────────────────────────────────────

const BORDER_COLOR = 'rgba(255,255,255,0.12)';
const TEXT_COLOR = '#fff';
const MARQUEE_BG = '#fff';
const MARQUEE_TEXT = '#060010';
const MARQUEE_SPEED = 15;

/** Delay before first item starts transitioning to carousel */
const CAROUSEL_START_DELAY = 1.2; // seconds after mount
/** How many carousels are active at once */
const ACTIVE_CAROUSEL_COUNT = 4;
/** Interval (ms) between swapping one carousel on/off */
const SWAP_INTERVAL = 2000;

// ── Helpers ────────────────────────────────────────────

/** Pick `count` random unique indices from [0, total) */
function pickRandom(total: number, count: number): Set<number> {
  const set = new Set<number>();
  const n = Math.min(count, total);
  while (set.size < n) {
    set.add(Math.floor(Math.random() * total));
  }
  return set;
}

// ── Main Menu ──────────────────────────────────────────

export function MobileCityMenu({ cities }: MobileCityMenuProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const textEls = useRef<(HTMLButtonElement | null)[]>([]);
  const [activeSet, setActiveSet] = useState<Set<number>>(new Set());

  const handleItemTap = useCallback(
    (cityName: string) => {
      navigate(`/m/city/${encodeURIComponent(cityName)}`);
    },
    [navigate],
  );

  // ── Stagger fade-in on mount ──
  useEffect(() => {
    const els = textEls.current.filter(Boolean) as HTMLButtonElement[];
    if (!els.length) return;
    gsap.set(els, { autoAlpha: 0, y: 12 });
    gsap.to(els, {
      autoAlpha: 1,
      y: 0,
      duration: 0.5,
      ease: 'power2.out',
      stagger: 0.07,
    });
  }, [cities.length]);

  // ── Phase 1→2: initial stagger activation, then rotate ──
  useEffect(() => {
    const total = cities.length;
    if (total === 0) return;

    // After initial delay, stagger-activate first batch
    const initialTimer = setTimeout(() => {
      const initial = pickRandom(total, ACTIVE_CAROUSEL_COUNT);
      setActiveSet(initial);

      // Then start rotating: swap one out and one in periodically
      const interval = setInterval(() => {
        setActiveSet((prev) => {
          const activeArr = [...prev];
          const inactiveArr = Array.from({ length: total }, (_, i) => i).filter((i) => !prev.has(i));
          if (inactiveArr.length === 0) return prev;

          // Pick one to deactivate, one to activate
          const offIdx = activeArr[Math.floor(Math.random() * activeArr.length)];
          const onIdx = inactiveArr[Math.floor(Math.random() * inactiveArr.length)];
          const next = new Set(prev);
          next.delete(offIdx);
          next.add(onIdx);
          return next;
        });
      }, SWAP_INTERVAL);

      timerRefs.current.interval = interval;
    }, CAROUSEL_START_DELAY * 1000);

    const timerRefs = { current: { interval: null as ReturnType<typeof setInterval> | null } };
    return () => {
      clearTimeout(initialTimer);
      if (timerRefs.current.interval) clearInterval(timerRefs.current.interval);
    };
  }, [cities.length]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full overflow-y-auto"
      style={{ backgroundColor: '#060010' }}
    >
      <nav className="flex flex-col m-0 p-0">
        {cities.map((city, idx) => (
          <CityMenuItem
            key={city.name}
            city={city}
            index={idx}
            isFirst={idx === 0}
            carouselActive={activeSet.has(idx)}
            onTap={handleItemTap}
            textRef={(el) => { textEls.current[idx] = el; }}
          />
        ))}
      </nav>

      {/* Copyright */}
      <p className="py-4 text-center text-[10px] text-white/30">
        © {new Date().getFullYear()} Seungjae. All rights reserved.
      </p>
    </div>
  );
}

// ── Menu Item ──────────────────────────────────────────

interface CityMenuItemProps {
  city: CityInfo;
  index: number;
  isFirst: boolean;
  carouselActive: boolean;
  onTap: (cityName: string) => void;
  textRef: (el: HTMLButtonElement | null) => void;
}

function CityMenuItem({ city, isFirst, carouselActive, onTap, textRef }: CityMenuItemProps) {
  const marqueeRef = useRef<HTMLDivElement>(null);
  const marqueeInnerRef = useRef<HTMLDivElement>(null);
  const marqueeScrollTween = useRef<gsap.core.Tween | null>(null);
  const [repetitions, setRepetitions] = useState(4);
  const prevActiveRef = useRef(false);

  // ── Calculate marquee repetitions ──
  useEffect(() => {
    const calc = () => {
      if (!marqueeInnerRef.current) return;
      const part = marqueeInnerRef.current.querySelector('.marquee-part') as HTMLElement;
      if (!part) return;
      const needed = Math.ceil(window.innerWidth / part.offsetWidth) + 2;
      setRepetitions(Math.max(4, needed));
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, [city.name]);

  // ── Infinite horizontal scroll ──
  useEffect(() => {
    if (!carouselActive) return;
    const setup = () => {
      if (!marqueeInnerRef.current) return;
      const part = marqueeInnerRef.current.querySelector('.marquee-part') as HTMLElement;
      if (!part || part.offsetWidth === 0) return;
      marqueeScrollTween.current?.kill();
      marqueeScrollTween.current = gsap.to(marqueeInnerRef.current, {
        x: -part.offsetWidth,
        duration: MARQUEE_SPEED,
        ease: 'none',
        repeat: -1,
      });
    };
    const t = setTimeout(setup, 60);
    return () => { clearTimeout(t); marqueeScrollTween.current?.kill(); };
  }, [city.name, repetitions, carouselActive]);

  // ── Slide marquee in/out based on carouselActive prop ──
  useEffect(() => {
    if (!marqueeRef.current || !marqueeInnerRef.current) return;
    const duration = 0.55;
    const ease = 'expo.out';

    if (carouselActive && !prevActiveRef.current) {
      // Slide in
      gsap
        .timeline({ defaults: { duration, ease } })
        .set(marqueeRef.current, { y: '101%' }, 0)
        .set(marqueeInnerRef.current, { y: '-101%' }, 0)
        .to([marqueeRef.current, marqueeInnerRef.current], { y: '0%' }, 0);
    } else if (!carouselActive && prevActiveRef.current) {
      // Slide out
      gsap
        .timeline({ defaults: { duration, ease } })
        .to(marqueeRef.current, { y: '101%' }, 0)
        .to(marqueeInnerRef.current, { y: '-101%' }, 0);
    }
    prevActiveRef.current = carouselActive;
  }, [carouselActive]);

  return (
    <div
      className="relative overflow-hidden text-center"
      style={{
        height: '10vh',
        minHeight: '72px',
        borderTop: isFirst ? 'none' : `1px solid ${BORDER_COLOR}`,
      }}
      onClick={() => onTap(city.name)}
    >
      {/* City name (base text layer) */}
      <button
        ref={textRef}
        className="flex items-center justify-center w-full h-full uppercase font-semibold tracking-wider"
        style={{
          color: TEXT_COLOR,
          fontSize: 'clamp(16px, 4vh, 32px)',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          visibility: 'inherit',
          opacity: 'inherit',
        }}
      >
        {city.name}
      </button>

      {/* Marquee carousel overlay */}
      <div
        ref={marqueeRef}
        className="absolute top-0 left-0 w-full h-full overflow-hidden cursor-pointer"
        style={{ backgroundColor: MARQUEE_BG, transform: 'translateY(101%)' }}
      >
        <div ref={marqueeInnerRef} className="h-full w-fit flex items-center">
          {[...Array(repetitions)].map((_, idx) => (
            <div
              className="marquee-part flex items-center flex-shrink-0"
              key={idx}
              style={{ color: MARQUEE_TEXT }}
            >
              <span
                className="whitespace-nowrap uppercase font-normal leading-none px-[1vw]"
                style={{ fontSize: 'clamp(16px, 4vh, 32px)' }}
              >
                {city.name}
              </span>
              <div
                className="h-[6vh] min-h-[40px] aspect-[2.5/1] mx-[2vw] rounded-full bg-cover bg-center"
                style={{
                  backgroundImage: `url(${city.representativePhoto.assets.small})`,
                }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
