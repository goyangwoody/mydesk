import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useMotionValue, useTransform } from 'framer-motion';
// @ts-ignore
import Globe from 'react-globe.gl';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

export function JourneyLightView() {
    const navigate = useNavigate();
    const { getFilteredPhotos, isLoading, error } = usePhotosStore();
    const [photosWithLocation, setPhotosWithLocation] = useState<Photo[]>([]);

    // Carousel State
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerWidth, setContainerWidth] = useState(0);

    // Globe State
    const globeRef = useRef<any>();

    // Extract photos with valid coordinates and sort by date descending
    useEffect(() => {
        const rawPhotos = getFilteredPhotos();
        const valid = rawPhotos
            .filter(p => p.location?.publicPoint?.lat && p.location?.publicPoint?.lon)
            .sort((a, b) => new Date(b.captureDate || 0).getTime() - new Date(a.captureDate || 0).getTime());

        setPhotosWithLocation(valid);
    }, [getFilteredPhotos]);

    // Update container width for swiper calculations
    useEffect(() => {
        if (containerRef.current) {
            setContainerWidth(containerRef.current.offsetWidth);
        }
        const handleResize = () => {
            if (containerRef.current) setContainerWidth(containerRef.current.offsetWidth);
        };
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    // Sync Globe Point of View
    useEffect(() => {
        if (!globeRef.current || photosWithLocation.length === 0) return;

        const activePhoto = photosWithLocation[activeIndex];
        if (activePhoto?.location?.publicPoint) {
            globeRef.current.pointOfView({
                lat: activePhoto.location.publicPoint.lat,
                lng: activePhoto.location.publicPoint.lon,
                altitude: 1.5, // Slightly zoomed out
            }, 800); // 800ms transition
        }
    }, [activeIndex, photosWithLocation]);

    // Framer Motion Drag Handling
    const x = useMotionValue(0);
    // Optional: Add drag limits based on index
    const handleDragEnd = (e: any, { offset, velocity }: any) => {
        const swipeThreshold = 50;
        if (offset.x < -swipeThreshold && activeIndex < photosWithLocation.length - 1) {
            setActiveIndex(prev => prev + 1);
        } else if (offset.x > swipeThreshold && activeIndex > 0) {
            setActiveIndex(prev => prev - 1);
        }
    };


    if (isLoading) {
        return (
            <div className="h-[100dvh] w-full bg-white flex items-center justify-center">
                <div className="w-8 h-8 border-2 border-gray-200 border-t-blue-500 rounded-full animate-spin" />
            </div>
        );
    }

    if (error || photosWithLocation.length === 0) {
        return (
            <div className="h-[100dvh] w-full bg-white flex items-center justify-center">
                <p className="text-gray-500">지정된 위치 정보가 있는 사진이 없습니다.</p>
            </div>
        );
    }

    const activePhoto = photosWithLocation[activeIndex];

    // Globe Data Preparation
    const gData = photosWithLocation.map((p, idx) => ({
        lat: p.location!.publicPoint.lat,
        lng: p.location!.publicPoint.lon,
        size: idx === activeIndex ? 1.5 : 0.5,
        color: idx === activeIndex ? '#FF4A00' : '#d1d5db' // Active: Orange, Inactive: Light Gray
    }));

    return (
        <div className="relative h-[100dvh] w-full bg-white overflow-hidden flex flex-col pt-16">

            {/* ========================================== */}
            {/* TOP HALF: 3D GLOBE MAP (~50% height)       */}
            {/* ========================================== */}
            <div className="relative h-[48%] w-full flex-shrink-0 z-0">
                <Globe
                    ref={globeRef}
                    width={window.innerWidth}
                    height={window.innerHeight * 0.48}
                    globeImageUrl="//unpkg.com/three-globe/example/img/earth-water.png" // Very subtle base
                    bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
                    showAtmosphere={true}
                    atmosphereColor="white"
                    atmosphereAltitude={0.1}
                    backgroundColor="rgba(255,255,255,0)" // Transparent to show white behind

                    pointsData={gData}
                    pointLat="lat"
                    pointLng="lng"
                    pointColor="color"
                    pointRadius="size"
                    pointAltitude={0.01}
                    pointsMerge={false}

                    // Disable manual zoom to keep map clean as a backdrop
                    enableZoom={false}
                    enablePan={false}
                />

                {/* The "Atmospheric Fade" - Blends globe into white photo area */}
                <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-b from-white/0 via-white/80 to-white pointer-events-none" />
            </div>


            {/* ========================================== */}
            {/* BOTTOM HALF: PHOTO SWIPER (~52% height)    */}
            {/* ========================================== */}
            <div
                ref={containerRef}
                className="relative flex-1 w-full flex items-center justify-center overflow-hidden z-10 touch-pan-y"
            >
                <div className="relative w-full h-[85%] flex items-center justify-center">
                    <AnimatePresence initial={false}>
                        {photosWithLocation.map((photo, idx) => {
                            // Only render +/- 2 photos for performance
                            if (Math.abs(idx - activeIndex) > 2) return null;

                            const isCurrent = idx === activeIndex;
                            const offset = idx - activeIndex;

                            return (
                                <motion.div
                                    key={photo.id}
                                    className="absolute w-[85%] h-full flex items-center justify-center"
                                    initial={{ x: `${offset > 0 ? 100 : -100}%`, scale: 0.8, opacity: 0 }}
                                    animate={{
                                        x: `${offset * 100}%`,
                                        scale: isCurrent ? 1 : 0.9,
                                        opacity: isCurrent ? 1 : 0.4,
                                        zIndex: isCurrent ? 10 : 5
                                    }}
                                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                                    drag="x"
                                    dragConstraints={{ left: 0, right: 0 }}
                                    dragElastic={1}
                                    onDragEnd={handleDragEnd}
                                    style={{ x: isCurrent ? x : 0 }}
                                >
                                    <div
                                        className="relative w-full h-full cursor-pointer flex items-center justify-center"
                                        onClick={() => {
                                            if (isCurrent) window.open(`/photo/${photo.id}`, '_blank');
                                        }}
                                    >
                                        <img
                                            src={import.meta.env.DEV ? `http://localhost:3001${photo.assets.large}` : photo.assets.large}
                                            alt="Gallery"
                                            className="max-w-full max-h-full object-contain pointer-events-none"
                                        />
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                </div>

                {/* ========================================== */}
                {/* METADATA OVERLAY (Bottom of screen)        */}
                {/* ========================================== */}
                <div className="absolute bottom-6 left-0 right-0 px-8 pointer-events-none flex flex-col items-center justify-center text-center">
                    <motion.div
                        key={`meta-${activeIndex}`}
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.3, ease: 'easeOut' }}
                    >
                        <h2 className="text-gray-900 font-bold text-lg leading-tight tracking-tight">
                            {activePhoto?.location?.city?.name || 'Unknown Location'}
                            {activePhoto?.location?.nearby?.name && `, ${activePhoto.location.nearby.name}`}
                        </h2>
                        <p className="text-gray-500 text-sm mt-1">
                            {activePhoto?.captureDate
                                ? new Date(activePhoto.captureDate).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })
                                : 'Unknown Date'}
                        </p>
                    </motion.div>
                </div>

            </div>

        </div>
    );
}
