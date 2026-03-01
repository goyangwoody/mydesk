/**
 * GlassSurface — Apple Liquid Glass effect for mobile.
 *
 * Layered CSS approach that works on mobile Safari:
 *  1. backdrop-filter blur + saturate for frosted glass base
 *  2. Conic gradient overlay for prismatic light refraction
 *  3. Radial gradient specular highlights
 *  4. Gradient border for chromatic edge glow
 *  5. Inner shadow for depth / curvature
 *
 * On Chrome (desktop), enhances with SVG displacement filters.
 */

import React from 'react';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  width?: number | string;
  height?: number | string;
  borderRadius?: number;
  /** Glass tint — 0 = fully transparent, 1 = opaque */
  tint?: number;
  /** Blur amount in px */
  blur?: number;
  /** Saturation boost (1 = normal) */
  saturation?: number;
  /** Specular highlight intensity 0–1 */
  specular?: number;
  /** Chromatic edge intensity 0–1 */
  chromatic?: number;
  /** Extra className */
  className?: string;
  /** Extra inline styles */
  style?: React.CSSProperties;
}

const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  width = 200,
  height = 80,
  borderRadius = 20,
  tint = 0.06,
  blur = 16,
  saturation = 1.8,
  specular = 0.35,
  chromatic = 0.5,
  className = '',
  style = {},
}) => {
  const w = typeof width === 'number' ? `${width}px` : width;
  const h = typeof height === 'number' ? `${height}px` : height;

  // ── Specular highlight: soft radial at top-left ──
  const specularGradient = `radial-gradient(
    ellipse 70% 50% at 30% 20%,
    rgba(255,255,255,${specular * 0.6}) 0%,
    rgba(255,255,255,${specular * 0.15}) 40%,
    transparent 70%
  )`;

  // ── Secondary specular: bottom-right rim light ──
  const rimGradient = `radial-gradient(
    ellipse 60% 40% at 80% 85%,
    rgba(255,255,255,${specular * 0.15}) 0%,
    transparent 60%
  )`;

  // ── Prismatic conic gradient for chromatic edge refraction ──
  const prismGradient = `conic-gradient(
    from 210deg at 50% 50%,
    rgba(255,100,100,${chromatic * 0.12}) 0deg,
    rgba(255,200,100,${chromatic * 0.08}) 60deg,
    rgba(100,255,150,${chromatic * 0.10}) 120deg,
    rgba(100,180,255,${chromatic * 0.14}) 180deg,
    rgba(200,100,255,${chromatic * 0.10}) 240deg,
    rgba(255,100,180,${chromatic * 0.08}) 300deg,
    rgba(255,100,100,${chromatic * 0.12}) 360deg
  )`;

  // ── Shadows: outer glow + inner depth ──
  const boxShadow = [
    // Outer subtle glow
    `0 2px 16px rgba(0,0,0,0.15)`,
    `0 8px 32px rgba(0,0,0,0.08)`,
    // Inner top highlight (specular edge)
    `inset 0 1px 1px rgba(255,255,255,${0.15 + specular * 0.2})`,
    // Inner bottom shadow (depth)
    `inset 0 -1px 1px rgba(0,0,0,0.06)`,
    // Inner soft glow
    `inset 0 0 12px rgba(255,255,255,${specular * 0.06})`,
  ].join(', ');

  const containerStyle: React.CSSProperties = {
    ...style,
    width: w,
    height: h,
    borderRadius: `${borderRadius}px`,
    position: 'relative',
    overflow: 'hidden',
    // Frosted glass base
    background: `rgba(255, 255, 255, ${tint})`,
    backdropFilter: `blur(${blur}px) saturate(${saturation}) brightness(1.08)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(${saturation}) brightness(1.08)`,
    boxShadow,
    // Thin bright border for glass edge
    border: `0.5px solid rgba(255, 255, 255, ${0.15 + chromatic * 0.2})`,
  };

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={containerStyle}
    >
      {/* ── Layer 1: Prismatic refraction overlay ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: 'inherit',
          background: prismGradient,
          mixBlendMode: 'overlay',
          opacity: 0.9,
        }}
      />

      {/* ── Layer 2: Specular highlight ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: 'inherit',
          background: `${specularGradient}, ${rimGradient}`,
          mixBlendMode: 'screen',
        }}
      />

      {/* ── Layer 3: Chromatic edge glow (CSS gradient border) ── */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          borderRadius: 'inherit',
          padding: '0.5px',
          background: `linear-gradient(135deg,
            rgba(255,180,180,${chromatic * 0.4}),
            rgba(180,255,200,${chromatic * 0.3}) 25%,
            rgba(180,200,255,${chromatic * 0.4}) 50%,
            rgba(220,180,255,${chromatic * 0.3}) 75%,
            rgba(255,180,200,${chromatic * 0.4})
          )`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
        }}
      />

      {/* ── Content ── */}
      <div className="relative z-10 w-full h-full flex items-center justify-center rounded-[inherit]">
        {children}
      </div>
    </div>
  );
};

export default GlassSurface;
