/**
 * MobileCardStack — Stacked photo cards with drag/swipe on mobile.
 *
 * Only renders the top `maxVisible` cards for performance and a clean look.
 * The full ordered list lives in state; swiping/tapping rotates it.
 * Supports external navigation via `targetIndex` prop.
 */

import { motion, useMotionValue, useTransform, type PanInfo } from 'framer-motion';
import { useState, useEffect, useCallback, useRef } from 'react';

// ── CardRotate (internal) ──────────────────────────────

interface CardRotateProps {
  children: React.ReactNode;
  onSendToBack: () => void;
  sensitivity: number;
}

function CardRotate({ children, onSendToBack, sensitivity }: CardRotateProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useTransform(y, [-100, 100], [30, -30]);
  const rotateY = useTransform(x, [-100, 100], [-30, 30]);

  function handleDragEnd(_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (Math.abs(info.offset.x) > sensitivity || Math.abs(info.offset.y) > sensitivity) {
      onSendToBack();
    } else {
      x.set(0);
      y.set(0);
    }
  }

  return (
    <motion.div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      style={{ x, y, rotateX, rotateY }}
      drag
      dragConstraints={{ top: 0, right: 0, bottom: 0, left: 0 }}
      dragElastic={0.6}
      onDragEnd={handleDragEnd}
    >
      {children}
    </motion.div>
  );
}

// ── MobileCardStack (exported) ─────────────────────────

interface MobileCardStackProps {
  /** Card content nodes (typically <img> elements) */
  cards: React.ReactNode[];
  /** Called when the top-most card changes — receives the new top index */
  onCardChange?: (topIndex: number) => void;
  /** Externally request a specific card to be on top */
  targetIndex?: number;
  /** Drag distance threshold before sending card to back (px). Lower = easier swipe. */
  sensitivity?: number;
  /** Max cards rendered simultaneously (default 3) */
  maxVisible?: number;
  /** Spring animation config */
  animationConfig?: { stiffness: number; damping: number };
}

export function MobileCardStack({
  cards,
  onCardChange,
  targetIndex,
  sensitivity = 120,
  maxVisible = 3,
  animationConfig = { stiffness: 260, damping: 24 },
}: MobileCardStackProps) {
  // Full ordering — only top `maxVisible` are rendered
  const [order, setOrder] = useState<number[]>([]);
  // Stable per-card rotation offsets (avoids re-random on every render)
  const rotationMap = useRef<Map<number, number>>(new Map());
  // Track last reported top to avoid duplicate callbacks
  const lastReportedTop = useRef<number>(-1);

  // Sync order when cards length changes
  // Order array: last element = top of stack (rendered on top).
  // We want card 0 to be the initial top, so place it at the end.
  useEffect(() => {
    if (cards.length) {
      // [1, 2, ..., N-1, 0] → card 0 is on top
      const indices = cards.map((_, i) => i);
      const first = indices.shift()!;
      indices.push(first);
      setOrder(indices);
      // Pre-generate small random rotations
      const map = new Map<number, number>();
      cards.forEach((_, i) => map.set(i, Math.random() * 4 - 2));
      rotationMap.current = map;
      lastReportedTop.current = 0;
    }
  }, [cards.length]);

  // External navigation: when targetIndex changes, reorder so it's on top
  useEffect(() => {
    if (targetIndex == null || targetIndex < 0 || targetIndex >= cards.length) return;
    setOrder((prev) => {
      const currentTop = prev[prev.length - 1];
      if (currentTop === targetIndex) return prev; // already on top
      // Remove targetIndex from current position and move to end (top)
      const idx = prev.indexOf(targetIndex);
      if (idx === -1) return prev;
      const next = [...prev];
      const [card] = next.splice(idx, 1);
      next.push(card);
      lastReportedTop.current = targetIndex;
      return next;
    });
  }, [targetIndex, cards.length]);

  const sendToBack = useCallback(
    (id: number) => {
      setOrder((prev) => {
        const idx = prev.indexOf(id);
        if (idx === -1) return prev;
        const next = [...prev];
        const [card] = next.splice(idx, 1);
        next.unshift(card);

        // Report new top card
        const newTop = next[next.length - 1];
        if (lastReportedTop.current !== newTop) {
          lastReportedTop.current = newTop;
          onCardChange?.(newTop);
        }
        return next;
      });
    },
    [onCardChange],
  );

  if (order.length === 0) return null;

  // Only render the top N cards (end of the array = top of stack)
  const visibleSlice = order.slice(-maxVisible);

  return (
    <div className="relative w-full h-full" style={{ perspective: 600 }}>
      {visibleSlice.map((cardId, sliceIdx) => {
        // sliceIdx 0 = furthest back among visible, last = top
        const depth = maxVisible - 1 - sliceIdx; // 0 = top
        const rot = rotationMap.current.get(cardId) ?? 0;
        return (
          <CardRotate
            key={cardId}
            onSendToBack={() => sendToBack(cardId)}
            sensitivity={sensitivity}
          >
            <motion.div
              className="w-full h-full"
              style={{ filter: depth === 0 ? 'drop-shadow(0 8px 20px rgba(0,0,0,0.35))' : 'drop-shadow(0 2px 6px rgba(0,0,0,0.2))' }}
              onClick={() => sendToBack(cardId)}
              animate={{
                rotateZ: depth === 0 ? 0 : depth * 2.5 + rot,
                scale: 1 - depth * 0.04,
                y: depth * -6,
                transformOrigin: '90% 90%',
              }}
              initial={false}
              transition={{
                type: 'spring',
                stiffness: animationConfig.stiffness,
                damping: animationConfig.damping,
              }}
            >
              {cards[cardId]}
            </motion.div>
          </CardRotate>
        );
      })}
    </div>
  );
}
