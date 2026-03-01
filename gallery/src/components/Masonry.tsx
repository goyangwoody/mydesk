import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { gsap } from 'gsap';

const useMedia = (queries: string[], values: number[], defaultValue: number): number => {
    const get = () => values[queries.findIndex(q => matchMedia(q).matches)] ?? defaultValue;

    const [value, setValue] = useState<number>(get);

    useEffect(() => {
        const handler = () => setValue(get);
        queries.forEach(q => matchMedia(q).addEventListener('change', handler));
        return () => queries.forEach(q => matchMedia(q).removeEventListener('change', handler));
    }, [queries]);

    return value;
};

const useMeasure = <T extends HTMLElement>() => {
    const ref = useRef<T | null>(null);
    const [size, setSize] = useState({ width: 0, height: 0 });

    useLayoutEffect(() => {
        if (!ref.current) return;
        const ro = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect;
            setSize({ width, height });
        });
        ro.observe(ref.current);
        return () => ro.disconnect();
    }, []);

    return [ref, size] as const;
};

export interface MasonryItem {
    id: string;
    img: string;
    url: string;
    width: number;
    height: number;
}

interface GridItem extends MasonryItem {
    x: number;
    y: number;
    w: number;
    h: number;
}

/**
 * Individual masonry image with lazy loading + fade-in.
 * Uses IntersectionObserver to defer loading off-screen images,
 * and fades in smoothly once loaded.
 */
const MasonryImage = React.memo(({ src }: { src: string }) => {
    const [loaded, setLoaded] = useState(false);
    const [shouldLoad, setShouldLoad] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Lazy: only start loading when close to viewport
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setShouldLoad(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '600px' } // start loading 600px before visible
        );
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={containerRef} className="relative w-full h-full rounded-[10px] overflow-hidden">
            {/* Placeholder background */}
            <div className="absolute inset-0 bg-gray-200 rounded-[10px]" />
            {shouldLoad && (
                <img
                    src={src}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setLoaded(true)}
                    className="absolute inset-0 w-full h-full object-cover rounded-[10px]"
                    style={{
                        opacity: loaded ? 1 : 0,
                        transition: 'opacity 0.35s ease',
                    }}
                />
            )}
        </div>
    );
});

interface MasonryProps {
    items: MasonryItem[];
    ease?: string;
    duration?: number;
    stagger?: number;
    gap?: number;
    columnOverride?: number;
    animateFrom?: 'bottom' | 'top' | 'left' | 'right' | 'center' | 'random';
    scaleOnHover?: boolean;
    hoverScale?: number;
    blurToFocus?: boolean;
    colorShiftOnHover?: boolean;
    onItemClick?: (id: string, url: string) => void;
}

const Masonry: React.FC<MasonryProps> = ({
    items,
    ease = 'power3.out',
    duration = 0.6,
    stagger = 0.05,
    gap: gapProp,
    columnOverride,
    animateFrom = 'bottom',
    scaleOnHover = true,
    hoverScale = 0.95,
    blurToFocus = true,
    colorShiftOnHover = false,
    onItemClick
}) => {
    const mediaColumns = useMedia(
        ['(min-width:2000px)', '(min-width:1500px)', '(min-width:1200px)', '(min-width:900px)', '(min-width:600px)', '(min-width:380px)'],
        [8, 7, 6, 5, 3, 3],
        2
    );
    const columns = columnOverride ?? mediaColumns;

    const [containerRef, { width }] = useMeasure<HTMLDivElement>();

    const getInitialPosition = (item: GridItem) => {
        const containerRect = containerRef.current?.getBoundingClientRect();
        if (!containerRect) return { x: item.x, y: item.y };

        let direction = animateFrom;
        if (animateFrom === 'random') {
            const dirs = ['top', 'bottom', 'left', 'right'];
            direction = dirs[Math.floor(Math.random() * dirs.length)] as typeof animateFrom;
        }

        switch (direction) {
            case 'top':
                return { x: item.x, y: item.y - window.innerHeight };
            case 'bottom':
                return { x: item.x, y: item.y + window.innerHeight };
            case 'left':
                return { x: item.x - window.innerWidth, y: item.y };
            case 'right':
                return { x: item.x + window.innerWidth, y: item.y };
            case 'center':
                return {
                    x: containerRect.width / 2 - item.w / 2,
                    y: item.y + (containerRect.height / 2 - item.h / 2)
                };
            default:
                return { x: item.x, y: item.y + 100 };
        }
    };

    const grid = useMemo<GridItem[]>(() => {
        if (!width) return [];
        const colHeights = new Array(columns).fill(0);
        const gap = gapProp ?? 16;
        const totalGaps = (columns - 1) * gap;
        const columnWidth = (width - totalGaps) / columns;

        return items.map(child => {
            const col = colHeights.indexOf(Math.min(...colHeights));
            const x = col * (columnWidth + gap);
            const height = (child.height / child.width) * columnWidth;
            const y = colHeights[col];

            colHeights[col] += height + gap;
            return { ...child, x, y, w: columnWidth, h: height };
        });
    }, [columns, items, width, gapProp]);

    const animatedIds = useRef(new Set<string>());
    const prevItemIdsRef = useRef<string>('');

    // Clear animatedIds when items change (sort, filter, etc.)
    // so re-appearing items get proper entrance animations
    const currentItemIds = items.map(i => i.id).join(',');
    if (currentItemIds !== prevItemIdsRef.current) {
        // Keep only IDs that are in the current items
        const currentIdSet = new Set(items.map(i => i.id));
        for (const id of animatedIds.current) {
            if (!currentIdSet.has(id)) {
                animatedIds.current.delete(id);
            }
        }
        prevItemIdsRef.current = currentItemIds;
    }

    useLayoutEffect(() => {
        // Animate items immediately — no preload gate.
        // New items get staggered relative to each other (not total index).
        let newCount = 0;

        grid.forEach((item) => {
            const selector = `[data-key="${item.id}"]`;
            const animProps = { x: item.x, y: item.y, width: item.w, height: item.h };

            if (!animatedIds.current.has(item.id)) {
                const start = getInitialPosition(item);
                gsap.fromTo(
                    selector,
                    {
                        opacity: 0,
                        x: start.x,
                        y: start.y,
                        width: item.w,
                        height: item.h,
                        ...(blurToFocus && { filter: 'blur(10px)' })
                    },
                    {
                        opacity: 1,
                        ...animProps,
                        ...(blurToFocus && { filter: 'blur(0px)' }),
                        duration: 0.8,
                        ease: 'power3.out',
                        delay: newCount * stagger
                    }
                );
                animatedIds.current.add(item.id);
                newCount++;
            } else {
                gsap.to(selector, {
                    opacity: 1,
                    ...animProps,
                    duration,
                    ease,
                    overwrite: 'auto'
                });
            }
        });
    }, [grid, stagger, animateFrom, blurToFocus, duration, ease]);

    const handleMouseEnter = (id: string, element: HTMLElement) => {
        if (scaleOnHover) {
            gsap.to(`[data-key="${id}"]`, {
                scale: hoverScale,
                duration: 0.3,
                ease: 'power2.out'
            });
        }
        if (colorShiftOnHover) {
            const overlay = element.querySelector('.color-overlay') as HTMLElement;
            if (overlay) gsap.to(overlay, { opacity: 0.3, duration: 0.3 });
        }
    };

    const handleMouseLeave = (id: string, element: HTMLElement) => {
        if (scaleOnHover) {
            gsap.to(`[data-key="${id}"]`, {
                scale: 1,
                duration: 0.3,
                ease: 'power2.out'
            });
        }
        if (colorShiftOnHover) {
            const overlay = element.querySelector('.color-overlay') as HTMLElement;
            if (overlay) gsap.to(overlay, { opacity: 0, duration: 0.3 });
        }
    };

    const containerHeight = useMemo(() => {
        if (grid.length === 0) return 0;
        // Max column bottom minus trailing gap
        const gap = gapProp ?? 16;
        return Math.max(...grid.map(item => item.y + item.h)) + gap;
    }, [grid, gapProp]);

    return (
        <div ref={containerRef} className="relative w-full" style={{ height: containerHeight > 0 ? containerHeight : '100vh' }}>
            {grid.map(item => (
                <div
                    key={item.id}
                    data-key={item.id}
                    className="absolute top-0 left-0 box-content cursor-pointer opacity-0"
                    style={{ willChange: 'transform, width, height, opacity' }}
                    onClick={() => {
                        if (onItemClick) {
                            onItemClick(item.id, item.url);
                        } else {
                            window.open(item.url, '_blank', 'noopener');
                        }
                    }}
                    onMouseEnter={e => handleMouseEnter(item.id, e.currentTarget)}
                    onMouseLeave={e => handleMouseLeave(item.id, e.currentTarget)}
                >
                    <div
                        className="relative w-full h-full shadow-[0px_10px_50px_-10px_rgba(0,0,0,0.2)]"
                    >
                        <MasonryImage src={item.img} />
                        {colorShiftOnHover && (
                            <div className="color-overlay absolute inset-0 rounded-[10px] bg-gradient-to-tr from-pink-500/50 to-sky-500/50 opacity-0 pointer-events-none" />
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
};

export default Masonry;
