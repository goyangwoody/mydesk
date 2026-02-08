/**
 * Destinations View Component
 * Split-Flap Airport Departure Board Style
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
// import { geoNaturalEarth1, geoPath } from 'd3-geo';
// import * as topojson from 'topojson-client';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

// 세계 지도 데이터 URL
// const WORLD_MAP_URL = '/world-110m.json';

// 도시별 사진 그룹
interface CityGroup {
  city: string;
  country: string;
  lat: number;
  lon: number;
  photos: Photo[];
  lastVisitDate: string;
}

// Split-Flap 문자 세트 (공항 보드 스타일)
const FLAP_CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-/';

// ============================================
// SplitFlapChar Component - 개별 플립 문자
// ============================================
interface SplitFlapCharProps {
  char: string;
  delay?: number;
}

function SplitFlapChar({ char, delay = 0 }: SplitFlapCharProps) {
  const [displayChar, setDisplayChar] = useState(' ');
  const [isFlipping, setIsFlipping] = useState(false);
  const targetChar = char.toUpperCase();

  useEffect(() => {
    if (displayChar === targetChar) return;

    const startIndex = FLAP_CHARS.indexOf(displayChar);
    const endIndex = FLAP_CHARS.indexOf(targetChar);
    
    if (endIndex === -1) {
      setDisplayChar(targetChar);
      return;
    }

    // 순차적 플립 애니메이션
    const flipSequence = async () => {
      await new Promise(resolve => setTimeout(resolve, delay));
      
      let current = startIndex === -1 ? 0 : startIndex;
      const stepsToEnd = endIndex >= current 
        ? endIndex - current 
        : (FLAP_CHARS.length - current) + endIndex;
      
      for (let i = 0; i <= stepsToEnd; i++) {
        const charIndex = (current + i) % FLAP_CHARS.length;
        setIsFlipping(true);
        await new Promise(resolve => setTimeout(resolve, 30));
        setDisplayChar(FLAP_CHARS[charIndex]);
        setIsFlipping(false);
        await new Promise(resolve => setTimeout(resolve, 20));
      }
    };

    flipSequence();
  }, [targetChar, delay]);

  return (
    <div className="relative w-[1.1em] h-[1.6em] mx-[1px]">
      {/* 플랩 배경 */}
      <div className="absolute inset-0 bg-gray-300 rounded-sm shadow-inner" />
      
      {/* 상단 플랩 */}
      <div 
        className={`absolute inset-x-0 top-0 h-1/2 bg-gray-200 rounded-t-sm overflow-hidden border-b border-gray-400
          ${isFlipping ? 'origin-bottom' : ''}`}
        style={{
          transform: isFlipping ? 'rotateX(-30deg)' : 'rotateX(0deg)',
          transition: 'transform 0.03s ease-out',
        }}
      >
        <div className="absolute inset-0 flex items-end justify-center pb-0">
          <span className="text-gray-900 font-mono font-bold leading-none" style={{ transform: 'translateY(50%)' }}>
            {displayChar}
          </span>
        </div>
      </div>
      
      {/* 하단 플랩 */}
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gray-200 rounded-b-sm overflow-hidden">
        <div className="absolute inset-0 flex items-start justify-center pt-0">
          <span className="text-gray-900 font-mono font-bold leading-none" style={{ transform: 'translateY(-50%)' }}>
            {displayChar}
          </span>
        </div>
      </div>
      
      {/* 중앙 힌지 라인 */}
      <div className="absolute inset-x-0 top-1/2 h-[1px] bg-gray-400 z-10" />
    </div>
  );
}

// ============================================
// SplitFlapText Component - 문자열 플립
// ============================================
interface SplitFlapTextProps {
  text: string;
  length: number;
  baseDelay?: number;
  staggerDelay?: number;
}

function SplitFlapText({ text, length, baseDelay = 0, staggerDelay = 50 }: SplitFlapTextProps) {
  const paddedText = text.toUpperCase().padEnd(length, ' ').slice(0, length);
  
  return (
    <div className="flex">
      {paddedText.split('').map((char, i) => (
        <SplitFlapChar 
          key={i} 
          char={char} 
          delay={baseDelay + (i * staggerDelay)} 
        />
      ))}
    </div>
  );
}

// ============================================
// SplitFlapRow Component - 행선기 한 행
// ============================================
interface SplitFlapRowProps {
  city: CityGroup;
  index: number;
  isSelected: boolean;
  isCompact: boolean;
  onClick: () => void;
}

function SplitFlapRow({ city, index, isSelected, isCompact, onClick }: SplitFlapRowProps) {
  const date = new Date(city.lastVisitDate);
  const dateStr = `${(date.getMonth() + 1).toString().padStart(2, '0')}.${date.getDate().toString().padStart(2, '0')}`;
  const photoCount = city.photos.length.toString().padStart(3, ' ');
  const baseDelay = index * 150;

  if (isCompact) {
    // 축소된 사이드바 - 도시명만
    return (
      <motion.button
        onClick={onClick}
        className={`flex items-center px-2 py-1 w-full transition-colors ${
          isSelected 
            ? 'bg-gray-200' 
            : 'hover:bg-gray-100'
        }`}
        whileHover={{ x: 4 }}
      >
        <span className={`text-xs font-mono truncate ${isSelected ? 'text-gray-900 font-bold' : 'text-gray-600'}`}>
          {isSelected && '▶ '}{city.city.toUpperCase()}
        </span>
      </motion.button>
    );
  }

  // 풀스크린 보드 - 전체 정보
  return (
    <motion.button
      onClick={onClick}
      className={`flex items-center justify-center gap-4 px-6 py-3 transition-all ${
        isSelected 
          ? 'bg-gray-100' 
          : 'hover:bg-gray-50'
      }`}
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      whileHover={{ scale: 1.01 }}
    >
      {/* 도시명 */}
      <div className="flex-shrink-0">
        <SplitFlapText text={city.city} length={12} baseDelay={baseDelay} staggerDelay={30} />
      </div>
      
      {/* 국가 */}
      <div className="flex-shrink-0">
        <SplitFlapText text={city.country} length={8} baseDelay={baseDelay + 100} staggerDelay={30} />
      </div>
      
      {/* 날짜 */}
      <div className="flex-shrink-0">
        <SplitFlapText text={dateStr} length={5} baseDelay={baseDelay + 200} staggerDelay={30} />
      </div>
      
      {/* 사진 수 */}
      <div className="flex-shrink-0">
        <SplitFlapText text={photoCount} length={3} baseDelay={baseDelay + 300} staggerDelay={30} />
      </div>
      
      {/* 화살표 */}
      <motion.span 
        className="text-gray-400 ml-2"
        animate={{ x: [0, 4, 0] }}
        transition={{ repeat: Infinity, duration: 1.5 }}
      >
        →
      </motion.span>
    </motion.button>
  );
}

/* MiniMap 컴포넌트 - 주석처리
// ============================================
// MiniMap Component - 축소 지도
// ============================================
interface MiniMapProps {
  cityGroups: CityGroup[];
  selectedCity: CityGroup | null;
  onCityClick: (city: CityGroup) => void;
}

function MiniMap({ cityGroups, selectedCity, onCityClick }: MiniMapProps) {
  const [worldData, setWorldData] = useState<any>(null);
  
  useEffect(() => {
    fetch(WORLD_MAP_URL)
      .then(res => res.json())
      .then(setWorldData)
      .catch(console.error);
  }, []);

  const projection = useMemo(() => {
    return geoNaturalEarth1()
      .scale(150)
      .translate([400, 250]);
  }, []);

  const pathGenerator = useMemo(() => geoPath().projection(projection), [projection]);

  if (!worldData) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100">
        <div className="w-6 h-6 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const countries = topojson.feature(worldData, worldData.objects.countries) as any;

  return (
    <svg viewBox="0 0 800 500" className="w-full h-full">
      <rect width="800" height="500" fill="#f9fafb" />
      
      <g>
        {countries.features.map((feature: any, i: number) => (
          <path
            key={i}
            d={pathGenerator(feature) || ''}
            fill="#e5e7eb"
            stroke="#d1d5db"
            strokeWidth="0.5"
          />
        ))}
      </g>
      
      <g>
        {cityGroups.map((city, i) => {
          const [x, y] = projection([city.lon, city.lat]) || [0, 0];
          const isSelected = selectedCity?.city === city.city;
          
          return (
            <g key={i} onClick={() => onCityClick(city)} style={{ cursor: 'pointer' }}>
              <circle
                cx={x}
                cy={y}
                r={isSelected ? 8 : 5}
                fill={isSelected ? '#374151' : '#6b7280'}
                opacity={isSelected ? 1 : 0.7}
              />
              {isSelected && (
                <circle
                  cx={x}
                  cy={y}
                  r={12}
                  fill="none"
                  stroke="#374151"
                  strokeWidth="2"
                  opacity="0.5"
                >
                  <animate
                    attributeName="r"
                    values="8;16;8"
                    dur="2s"
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="0.5;0;0.5"
                    dur="2s"
                    repeatCount="indefinite"
                  />
                </circle>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
*/

// ============================================
// HorizontalCarousel Component - 가로 캐러셀 슬라이드쇼
// ============================================
interface HorizontalCarouselProps {
  city: CityGroup;
  onPhotoClick: (photo: Photo) => void;
}

function HorizontalCarousel({ city, onPhotoClick }: HorizontalCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 });
  const containerRef = React.useRef<HTMLDivElement>(null);
  const photos = city.photos;
  const totalPhotos = photos.length;

  // 컨테이너 크기 감지
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setContainerSize({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % totalPhotos);
  }, [totalPhotos]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + totalPhotos) % totalPhotos);
  }, [totalPhotos]);

  // 키보드 네비게이션
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [goNext, goPrev]);

  // 사진 크기 계산 - 컨테이너 기반
  const maxPhotoWidth = containerSize.width > 0 ? Math.min(containerSize.width * 0.6, 800) : 600;
  const maxPhotoHeight = containerSize.height > 0 ? containerSize.height * 0.8 : 400;
  
  // 3:2 비율 기준으로 최대 크기 계산
  const photoWidth = Math.min(maxPhotoWidth, maxPhotoHeight * 1.5);
  const photoHeight = photoWidth / 1.5;

  // 좌우 클릭 핸들러
  const handleContainerClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const centerZone = rect.width * 0.3; // 중앙 30%는 사진 클릭 영역
    
    if (clickX < (rect.width - centerZone) / 2) {
      // 왼쪽 클릭
      goPrev();
    } else if (clickX > (rect.width + centerZone) / 2) {
      // 오른쪽 클릭
      goNext();
    }
    // 중앙은 사진 클릭으로 처리
  }, [goNext, goPrev]);

  // 각 사진의 위치/스타일 계산
  const getPhotoStyle = (index: number) => {
    let diff = index - currentIndex;
    
    // 순환 처리
    if (diff > totalPhotos / 2) diff -= totalPhotos;
    if (diff < -totalPhotos / 2) diff += totalPhotos;
    
    const isCurrent = diff === 0;
    const isVisible = Math.abs(diff) <= 2;
    
    // 위치: 중앙에서 좌우로 이동 - 사진 크기에 비례
    const offsetX = diff * (photoWidth * 0.6);
    
    // 크기: 현재 = 1, 가까울수록 작게
    const scale = isCurrent ? 1 : Math.max(0.5, 1 - Math.abs(diff) * 0.25);
    
    // 투명도
    const opacity = isCurrent ? 1 : Math.max(0.3, 1 - Math.abs(diff) * 0.35);
    
    // z-index
    const zIndex = 100 - Math.abs(diff) * 10;
    
    return {
      offsetX,
      scale,
      opacity,
      zIndex,
      isCurrent,
      isVisible,
    };
  };

  return (
    <div 
      ref={containerRef} 
      className="relative w-full h-full flex items-center justify-center overflow-hidden cursor-pointer"
      onClick={handleContainerClick}
    >
      {/* 좌우 클릭 힌트 영역 */}
      <div className="absolute left-0 top-0 bottom-0 w-1/3 z-40 hover:bg-black/5 transition-colors" />
      <div className="absolute right-0 top-0 bottom-0 w-1/3 z-40 hover:bg-black/5 transition-colors" />
      
      {/* 캐러셀 컨테이너 */}
      <div className="relative w-full h-full flex items-center justify-center">
        {photos.map((photo, index) => {
            const style = getPhotoStyle(index);
            
            if (!style.isVisible) return null;
            
            const src = import.meta.env.DEV
              ? `http://localhost:3001${photo.assets.large}`
              : photo.assets.large;
            
            // 실제 사진 크기 (스케일 적용)
            const actualWidth = photoWidth * style.scale;
            const actualHeight = photoHeight * style.scale;
            
            return (
              <motion.div
                key={photo.id}
                className="absolute cursor-pointer"
                style={{
                  zIndex: style.zIndex,
                }}
                animate={{
                  x: style.offsetX,
                  opacity: style.opacity,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 300,
                  damping: 30,
                }}
                onClick={() => style.isCurrent && onPhotoClick(photo)}
              >
                <div 
                  className={`relative overflow-hidden shadow-2xl ${
                    style.isCurrent ? 'ring-4 ring-gray-900/10' : ''
                  }`}
                  style={{
                    width: actualWidth,
                    height: actualHeight,
                  }}
                >
                  <img
                    src={src}
                    alt=""
                    className="w-full h-full object-cover"
                    style={{
                      filter: style.isCurrent ? 'none' : 'grayscale(40%) brightness(0.85)',
                    }}
                  />
                </div>
              </motion.div>
            );
          })}
        </div>

      {/* 인디케이터 */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 z-50">
        <span className="text-sm text-gray-500 font-mono">
          {currentIndex + 1} / {totalPhotos}
        </span>
      </div>
    </div>
  );
}

// ============================================
// Main DestinationsView Component
// ============================================
export function DestinationsView() {
  const navigate = useNavigate();
  const { getFilteredPhotos, selectPhoto, isLoading, error } = usePhotosStore();
  const [selectedCity, setSelectedCity] = useState<CityGroup | null>(null);

  const photos = getFilteredPhotos();

  // 도시별로 사진 그룹화 + 최근 방문순 정렬
  const cityGroups = useMemo(() => {
    const groups: Map<string, CityGroup> = new Map();
    
    photos.forEach((photo) => {
      if (photo.location?.city && photo.location.publicPoint) {
        const key = `${photo.location.city.name}-${photo.location.city.country}`;
        
        if (!groups.has(key)) {
          groups.set(key, {
            city: photo.location.city.name,
            country: photo.location.city.country,
            lat: photo.location.publicPoint.lat,
            lon: photo.location.publicPoint.lon,
            photos: [],
            lastVisitDate: photo.captureDate,
          });
        }
        
        const group = groups.get(key)!;
        group.photos.push(photo);
        
        // 가장 최근 방문일 업데이트
        if (photo.captureDate > group.lastVisitDate) {
          group.lastVisitDate = photo.captureDate;
        }
      }
    });
    
    // 최근 방문순 정렬
    return Array.from(groups.values()).sort((a, b) => 
      new Date(b.lastVisitDate).getTime() - new Date(a.lastVisitDate).getTime()
    );
  }, [photos]);

  const handleCityClick = useCallback((city: CityGroup) => {
    setSelectedCity(city);
  }, []);

  const handleBackToBoard = useCallback(() => {
    setSelectedCity(null);
  }, []);

  const handlePhotoClick = useCallback((photo: Photo) => {
    selectPhoto(photo.id);
    navigate(`/photo/${photo.id}`);
  }, [navigate, selectPhoto]);

  // 로딩 상태
  if (isLoading) {
    return (
      <div className="h-[calc(100vh-4rem)] bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-500 font-mono">LOADING DESTINATIONS...</p>
        </div>
      </div>
    );
  }

  // 에러 상태
  if (error) {
    return (
      <div className="h-[calc(100vh-4rem)] bg-white flex items-center justify-center">
        <div className="text-center text-red-500">
          <p className="font-mono">ERROR: {error}</p>
        </div>
      </div>
    );
  }

  // 사진 없음
  if (cityGroups.length === 0) {
    return (
      <div className="h-[calc(100vh-4rem)] bg-white flex items-center justify-center">
        <p className="text-gray-500 font-mono">NO DESTINATIONS FOUND</p>
      </div>
    );
  }

  const isExpanded = selectedCity === null;

  return (
    <div className="h-[calc(100vh-4rem)] bg-white flex flex-col overflow-hidden">
      {/* 행선기 보드 - 상단 배치 */}
      <motion.div
        className="flex flex-col bg-white border-b border-gray-200 overflow-hidden"
        animate={{
          height: isExpanded ? '100%' : 'auto',
        }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      >
        {/* 보드 헤더 */}
        <div className="flex items-center justify-center gap-3 px-6 py-4 border-b border-gray-200">
          {selectedCity && (
            <button
              onClick={handleBackToBoard}
              className="absolute left-6 flex items-center gap-2 text-gray-500 hover:text-gray-900 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              <span className="text-sm font-medium">Back</span>
            </button>
          )}
          <span className="text-gray-400 text-xl">✈</span>
          <motion.h1 
            className="text-xl font-bold text-gray-900 font-mono tracking-wider"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            DESTINATIONS
          </motion.h1>
        </div>

        {isExpanded ? (
          <>
            {/* 컬럼 헤더 (확장 시만) */}
            <div className="flex items-center justify-center gap-4 px-6 py-2 bg-gray-50 border-b border-gray-200 text-xs text-gray-500 font-mono">
              <span className="w-[13.2em]">CITY</span>
              <span className="w-[8.8em]">COUNTRY</span>
              <span className="w-[5.5em]">DATE</span>
              <span className="w-[3.3em]">QTY</span>
            </div>

            {/* 도시 목록 - 풀 리스트 */}
            <div className="flex-1 overflow-y-auto flex flex-col items-center">
              {cityGroups.map((city, index) => (
                <SplitFlapRow
                  key={`${city.city}-${city.country}`}
                  city={city}
                  index={index}
                  isSelected={false}
                  isCompact={false}
                  onClick={() => handleCityClick(city)}
                />
              ))}
            </div>

            {/* 보드 푸터 */}
            <div className="px-6 py-3 border-t border-gray-200 text-center">
              <p className="text-gray-400 font-mono text-xs">
                {cityGroups.length} DESTINATIONS
              </p>
            </div>
          </>
        ) : (
          /* 선택된 도시 - 스플릿 플랩으로 표시 */
          <div className="flex items-center justify-center gap-4 px-6 py-3 bg-gray-50">
            <SplitFlapText text={selectedCity.city} length={12} baseDelay={0} staggerDelay={30} />
            <SplitFlapText text={selectedCity.country} length={8} baseDelay={100} staggerDelay={30} />
            <span className="text-gray-400 font-mono text-sm">
              {selectedCity.photos.length} photos
            </span>
          </div>
        )}
      </motion.div>

      {/* 사진 캐러셀 영역 */}
      <AnimatePresence>
        {selectedCity && (
          <motion.div
            className="flex-1 overflow-hidden"
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          >
            {/* 지도 주석처리
            <div className="h-48 border-b border-gray-200">
              <MiniMap 
                cityGroups={cityGroups} 
                selectedCity={selectedCity}
                onCityClick={handleCityClick}
              />
            </div>
            */}

            {/* 가로 캐러셀 */}
            <HorizontalCarousel
              city={selectedCity}
              onPhotoClick={handlePhotoClick}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
