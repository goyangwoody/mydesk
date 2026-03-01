import { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePhotosStore } from '../store';
import { ColorFilterBar } from './ColorFilterBar';
import type { Photo } from '../types';

// ==========================================
// 1. LazyImage Component (Performance Optimization)
// Only loads the actual image when visible
// ==========================================
const LazyImage = ({
    photo,
    onClick,
    layoutId
}: {
    photo: Photo;
    onClick: () => void;
    layoutId: string;
}) => {
    const [isVisible, setIsVisible] = useState(false);
    const imgRef = useRef<HTMLImageElement>(null);

    // High performance IntersectionObserver
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsVisible(true);
                    observer.disconnect(); // Only need to load once
                }
            },
            { rootMargin: '600px' } // Pre-load well before it enters screen
        );

        if (imgRef.current) {
            observer.observe(imgRef.current);
        }

        return () => observer.disconnect();
    }, []);

    // Accurately calculate aspect ratio to prevent cropping and layout shifts
    // photo.width and photo.height are populated from database backend
    let aspectRatio = 1; // Default 1:1 fallback
    if (photo.width && photo.height) {
        aspectRatio = photo.width / photo.height;
    }

    const src = import.meta.env.DEV ? `http://localhost:3001${photo.assets.small}` : photo.assets.small;

    return (
        <motion.div
            layoutId={layoutId} // Framer Motion Magic Transition Key
            className="w-full relative cursor-pointer overflow-hidden bg-gray-100 rounded-md block"
            onClick={onClick}
            style={{ aspectRatio: `${aspectRatio}` }}
            whileTap={{ scale: 0.97 }} // Tactile feedback
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "50px" }}
            transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        >
            <img
                ref={imgRef}
                src={isVisible ? src : ''}
                alt={photo.location?.city?.name || 'Photo'}
                className={`w-full h-full object-cover transition-opacity duration-300 ${isVisible ? 'opacity-100' : 'opacity-0'}`}
                loading="lazy"
            />
        </motion.div>
    );
};

// ==========================================
// 2. ExpandedPhoto Modal (The Hero View)
// ==========================================
const ExpandedPhoto = ({
    photo,
    onClose
}: {
    photo: Photo;
    onClose: () => void;
}) => {
    const [isHighResLoaded, setIsHighResLoaded] = useState(false);

    // Smooth transition URLs (Small -> Large)
    const smallSrc = import.meta.env.DEV ? `http://localhost:3001${photo.assets.small}` : photo.assets.small;
    const largeSrc = import.meta.env.DEV ? `http://localhost:3001${photo.assets.large}` : photo.assets.large;

    // Pull-to-close gesture logic
    const handleDragEnd = (_event: any, info: any) => {
        if (info.offset.y > 100 || info.velocity.y > 500) {
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center">
            {/* Backdrop Blur overlay - Light Theme variant */}
            <motion.div
                className="absolute inset-0 bg-white/90 backdrop-blur-xl"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4 }}
                onClick={onClose}
            />

            {/* The Image Container */}
            <motion.div
                layoutId={`photo-${photo.id}`}
                className="relative w-full h-full flex items-center justify-center touch-none"
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={0.8}
                onDragEnd={handleDragEnd}
            >
                {/* 1. Low Res Placeholder (Instantly visible) */}
                <img
                    src={smallSrc}
                    alt="placeholder"
                    className="absolute max-w-full max-h-[100dvh] object-contain pointer-events-none drop-shadow-2xl"
                />

                {/* 2. High Res Actual (Fades in over placeholder) */}
                <img
                    src={largeSrc}
                    alt="High Res"
                    onLoad={() => setIsHighResLoaded(true)}
                    className={`absolute max-w-full max-h-[100dvh] object-contain pointer-events-none transition-opacity duration-500 drop-shadow-2xl ${isHighResLoaded ? 'opacity-100' : 'opacity-0'}`}
                />
            </motion.div>

            {/* Editorial Metadata Overlay - Light Theme variant */}
            <motion.div
                className="absolute bottom-0 left-0 right-0 p-8 pb-12 bg-gradient-to-t from-white/95 via-white/50 to-transparent pointer-events-none flex justify-between items-end"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={{ delay: 0.1, duration: 0.4 }} // Staggered entrance
            >
                <div className="flex flex-col">
                    <span className="text-gray-900 text-3xl font-pretendard font-bold tracking-tight">
                        {photo.location?.city?.name || 'Unknown'}
                    </span>
                    <span className="text-gray-500 text-sm font-pretendard tracking-wide mt-1">
                        {photo.captureDate ? new Date(photo.captureDate).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' }) : ''}
                    </span>
                </div>
            </motion.div>

            {/* Close Button Hint (Top right) */}
            <motion.button
                className="absolute top-6 right-6 w-10 h-10 bg-black/5 backdrop-blur-md rounded-full flex items-center justify-center text-gray-800 z-[110]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={onClose}
            >
                ✕
            </motion.button>
        </div>
    );
};

// ==========================================
// 3. Main SmartGridView Component
// ==========================================
const SMART_GRID_PAGE_SIZE = 40;

export function SmartGridView() {
    const { getFilteredPhotos, isLoading } = usePhotosStore();
    const allPhotos = getFilteredPhotos();

    // Selected photo state for the Hero Expansion
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [displayCount, setDisplayCount] = useState(SMART_GRID_PAGE_SIZE);

    // Reset display count when photos change (e.g. filter)
    useEffect(() => {
        setDisplayCount(SMART_GRID_PAGE_SIZE);
    }, [allPhotos.length]);

    const photos = useMemo(() => allPhotos.slice(0, displayCount), [allPhotos, displayCount]);
    const hasMore = displayCount < allPhotos.length;

    // Infinite scroll trigger
    const loadMoreRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const target = loadMoreRef.current;
        if (!target) return;
        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting && hasMore) {
                    setDisplayCount(prev => prev + SMART_GRID_PAGE_SIZE);
                }
            },
            { threshold: 0.1, rootMargin: '1200px' }
        );
        observer.observe(target);
        return () => observer.disconnect();
    }, [hasMore]);

    // Prevent body scroll when modal is open
    useEffect(() => {
        if (selectedId) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => { document.body.style.overflow = 'unset'; };
    }, [selectedId]);

    if (isLoading) {
        return <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="w-6 h-6 border-2 border-gray-200 border-t-gray-800 rounded-full animate-spin" />
        </div>;
    }

    const selectedPhoto = allPhotos.find(p => p.id === selectedId);

    return (
        <div className="min-h-[100dvh] bg-white pt-[5rem] px-4 font-pretendard">
            {/* Add Web Font for Pretendard */}
            <style>{`
                @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.8/dist/web/variable/pretendardvariable.css");
                .font-pretendard {
                    font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui, Roboto, "Helvetica Neue", "Segoe UI", "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", sans-serif;
                }
                
                /* Native CSS Masonry Column approach */
                .masonry-grid {
                    column-count: 2;
                    column-gap: 8px;
                    width: 100%;
                }
                @media (min-width: 768px) {
                    .masonry-grid {
                        column-count: 3;
                        column-gap: 16px;
                    }
                }
                @media (min-width: 1024px) {
                    .masonry-grid {
                        column-count: 4;
                    }
                }
                .masonry-item {
                    break-inside: avoid;
                    margin-bottom: 8px;
                }
                @media (min-width: 768px) {
                    .masonry-item {
                        margin-bottom: 16px;
                    }
                }
            `}</style>

            {/* HEADER */}
            <div className="mb-4 px-1">
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Gallery</h1>
                <p className="text-gray-500 mt-1">Moments captured around the world</p>
            </div>

            {/* COLOR FILTER BAR */}
            <div className="mb-6 z-10 sticky top-[5rem] bg-white/90 backdrop-blur-sm -mx-4 px-4 sm:mx-0 sm:px-0">
                <ColorFilterBar />
            </div>

            {/* MASONRY GRID */}
            <div className="masonry-grid pb-20">
                {photos.map((photo) => (
                    <div key={photo.id} className="masonry-item">
                        <LazyImage
                            photo={photo}
                            layoutId={`photo-${photo.id}`}
                            onClick={() => setSelectedId(photo.id)}
                        />
                    </div>
                ))}
            </div>

            {/* Infinite scroll trigger */}
            {hasMore && (
                <div ref={loadMoreRef} className="flex justify-center py-8">
                    <div className="w-6 h-6 border-2 border-gray-200 border-t-gray-800 rounded-full animate-spin" />
                </div>
            )}

            {/* SHARED LAYOUT MODAL */}
            <AnimatePresence>
                {selectedId && selectedPhoto && (
                    <ExpandedPhoto
                        photo={selectedPhoto}
                        onClose={() => setSelectedId(null)}
                    />
                )}
            </AnimatePresence>
        </div>
    );
}
