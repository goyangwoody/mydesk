/**
 * MobileBubbleMenu — Adapted from BubbleMenu for mobile gallery navigation.
 *
 * Floating pill menu button (top-right) + GSAP-animated pill overlay.
 * Uses react-router navigate (SPA) instead of <a href>.
 * Glass effect via GlassSurface component.
 * 4 items: Main, Map, Grid, About
 */

import type { CSSProperties } from 'react';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { gsap } from 'gsap';
import GlassSurface from './GlassSurface';

interface MenuItem {
  label: string;
  path: string;
  rotation?: number;
}

const MENU_ITEMS: MenuItem[] = [
  { label: 'main', path: '/m', rotation: -6 },
  { label: 'map', path: '/m/map', rotation: 5 },
  { label: 'grid', path: '/m/grid', rotation: -4 },
  { label: 'about', path: '/m/about', rotation: 6 },
];

const MENU_COLOR = '#fff';
const EASE = 'back.out(1.5)';
const DURATION = 0.5;
const STAGGER = 0.12;

export function MobileBubbleMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const [showOverlay, setShowOverlay] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const overlayRef = useRef<HTMLDivElement>(null);
  const pillsRef = useRef<HTMLButtonElement[]>([]);
  const labelsRef = useRef<HTMLSpanElement[]>([]);

  const handleToggle = useCallback(() => {
    const next = !isOpen;
    if (next) setShowOverlay(true);
    setIsOpen(next);
  }, [isOpen]);

  const handleNavigate = useCallback(
    (path: string) => {
      setIsOpen(false);
      // Small delay so the close animation starts before navigating
      setTimeout(() => navigate(path), 60);
    },
    [navigate],
  );

  // ── GSAP open / close ──
  useEffect(() => {
    const overlay = overlayRef.current;
    const pills = pillsRef.current.filter(Boolean);
    const labels = labelsRef.current.filter(Boolean);
    if (!overlay || !pills.length) return;

    if (isOpen) {
      gsap.set(overlay, { display: 'flex' });
      gsap.killTweensOf([...pills, ...labels]);
      gsap.set(pills, { scale: 0, transformOrigin: '50% 50%' });
      gsap.set(labels, { y: 24, autoAlpha: 0 });

      pills.forEach((pill, i) => {
        const delay = i * STAGGER + gsap.utils.random(-0.05, 0.05);
        const tl = gsap.timeline({ delay });
        tl.to(pill, { scale: 1, duration: DURATION, ease: EASE });
        if (labels[i]) {
          tl.to(
            labels[i],
            { y: 0, autoAlpha: 1, duration: DURATION, ease: 'power3.out' },
            '-=' + DURATION * 0.9,
          );
        }
      });
    } else if (showOverlay) {
      gsap.killTweensOf([...pills, ...labels]);
      gsap.to(labels, { y: 24, autoAlpha: 0, duration: 0.2, ease: 'power3.in' });
      gsap.to(pills, {
        scale: 0,
        duration: 0.2,
        ease: 'power3.in',
        onComplete: () => {
          gsap.set(overlay, { display: 'none' });
          setShowOverlay(false);
        },
      });
    }
  }, [isOpen, showOverlay]);

  return (
    <>
      {/* Inline styles for pill hover */}
      <style>{`
        .mobile-bubble-pills .pill-item {
          transition: background 0.3s ease, color 0.3s ease, transform 0.15s ease;
        }
        .mobile-bubble-pills .pill-item:active {
          transform: scale(0.94) !important;
        }
        @media (min-width: 900px) {
          .mobile-bubble-pills .pill-item {
            transform: rotate(var(--rot));
          }
          .mobile-bubble-pills .pill-item:hover {
            transform: rotate(var(--rot)) scale(1.06);
            background: var(--hover-bg) !important;
            color: var(--hover-color) !important;
          }
        }
        @media (max-width: 899px) {
          .mobile-bubble-pills .pill-item:hover,
          .mobile-bubble-pills .pill-item:active {
            background: var(--hover-bg) !important;
            color: var(--hover-color) !important;
          }
        }
      `}</style>

      {/* ── Toggle button (top-right, aligned with header) ── */}
      <div
        className="fixed right-4 z-[1001] pointer-events-auto"
        style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
        onClick={handleToggle}
      >
        <GlassSurface
          width={48}
          height={48}
          borderRadius={24}
          tint={0.08}
          blur={20}
          saturation={1.9}
          specular={0.45}
          chromatic={0.6}
          className="cursor-pointer"
        >
          <div className="flex flex-col items-center justify-center w-full h-full">
            <span
              className="block rounded-[2px] transition-transform duration-300"
              style={{
                width: 22,
                height: 1.5,
                background: MENU_COLOR,
                transform: isOpen ? 'translateY(3.75px) rotate(45deg)' : 'none',
              }}
            />
            <span
              className="block rounded-[2px] transition-transform duration-300"
              style={{
                marginTop: 6,
                width: 22,
                height: 1.5,
                background: MENU_COLOR,
                transform: isOpen ? 'translateY(-3.75px) rotate(-45deg)' : 'none',
              }}
            />
          </div>
        </GlassSurface>
      </div>

      {/* ── Overlay ── */}
      {showOverlay && (
        <div
          ref={overlayRef}
          className="fixed inset-0 z-[1000] flex items-center justify-center pointer-events-none"
          style={{ display: 'none', background: 'rgba(0,0,0,0.35)' }}
          aria-hidden={!isOpen}
        >
          <div className="mobile-bubble-pills w-full px-6 flex flex-col items-stretch gap-4 pointer-events-auto max-w-md mx-auto">
            {MENU_ITEMS.map((item, idx) => {
              const isActive = location.pathname === item.path;
              return (
                <div
                  key={item.path}
                  ref={(el) => {
                    if (el) pillsRef.current[idx] = el as unknown as HTMLButtonElement;
                  }}
                  className="pill-item"
                  style={
                    {
                      '--rot': `${item.rotation ?? 0}deg`,
                      willChange: 'transform',
                    } as CSSProperties
                  }
                >
                  <GlassSurface
                    width="100%"
                    height="auto"
                    borderRadius={9999}
                    tint={isActive ? 0.14 : 0.08}
                    blur={24}
                    saturation={2.0}
                    specular={isActive ? 0.55 : 0.35}
                    chromatic={isActive ? 0.7 : 0.5}
                    className="cursor-pointer"
                    style={{ padding: 0 }}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className="w-full border-0 bg-transparent cursor-pointer whitespace-nowrap"
                      style={{
                        color: MENU_COLOR,
                        padding: 'clamp(1.2rem, 3vw, 2.5rem) 0',
                        fontSize: 'clamp(1.2rem, 5vw, 2rem)',
                        fontWeight: isActive ? 700 : 400,
                        lineHeight: 1.2,
                      }}
                      onClick={() => handleNavigate(item.path)}
                    >
                      <span
                        className="inline-block"
                        style={{ willChange: 'transform, opacity' }}
                        ref={(el) => {
                          if (el) labelsRef.current[idx] = el;
                        }}
                      >
                        {item.label}
                      </span>
                    </button>
                  </GlassSurface>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
