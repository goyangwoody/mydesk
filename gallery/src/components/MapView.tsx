/**
 * Map View Component
 * 도트 월드맵 + 도시별 원형 슬라이드 영사기 프리뷰
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import * as d3 from 'd3';
import { geoNaturalEarth1, geoPath } from 'd3-geo';
import * as topojson from 'topojson-client';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

// 세계 지도 데이터 URL (로컬)
const WORLD_MAP_URL = '/world-110m.json';

// 도시별 사진 그룹
interface CityGroup {
  city: string;
  country: string;
  lat: number;
  lon: number;
  photos: Photo[];
}

export function MapView() {
  const navigate = useNavigate();
  const { getFilteredPhotos, selectPhoto } = usePhotosStore();
  const svgRef = useRef<SVGSVGElement>(null);
  
  const [worldData, setWorldData] = useState<any>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<CityGroup | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight - 64 });

  const photos = getFilteredPhotos();

  // 도시별로 사진 그룹화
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
          });
        }
        
        groups.get(key)!.photos.push(photo);
      }
    });
    
    return Array.from(groups.values());
  }, [photos]);

  // 세계 지도 데이터 로드
  useEffect(() => {
    fetch(WORLD_MAP_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        console.log('World map loaded:', data);
        setWorldData(data);
      })
      .catch((err) => {
        console.error('Failed to load world map:', err);
        setLoadError(err.message);
      });
  }, []);

  // 화면 크기 감지
  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight - 64, // 헤더 높이 제외
      });
    };
    
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // 도시 선택
  const handleCityClick = useCallback((city: CityGroup) => {
    setSelectedCity(city);
    setCurrentPhotoIndex(0);
  }, []);

  // 지도로 돌아가기
  const handleBackToMap = useCallback(() => {
    setSelectedCity(null);
  }, []);

  // 사진 클릭 → 상세 페이지
  const handlePhotoClick = useCallback((photo: Photo) => {
    selectPhoto(photo.id);
    navigate(`/photo/${photo.id}`);
  }, [navigate, selectPhoto]);

  // 슬라이드 회전
  const rotateSlide = useCallback((direction: 'next' | 'prev') => {
    if (!selectedCity) return;
    
    setCurrentPhotoIndex((prev) => {
      const total = selectedCity.photos.length;
      if (direction === 'next') {
        return (prev + 1) % total;
      } else {
        return (prev - 1 + total) % total;
      }
    });
  }, [selectedCity]);

  // 키보드 네비게이션
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedCity) return;
      
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        rotateSlide('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        rotateSlide('prev');
      } else if (e.key === 'Escape') {
        handleBackToMap();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCity, rotateSlide, handleBackToMap]);

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <p className="text-red-500">Failed to load map: {loadError}</p>
        <button 
          onClick={() => window.location.reload()}
          className="px-4 py-2 bg-gray-900 text-white rounded"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!worldData) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-2">
        <div className="w-8 h-8 border-2 border-gray-300 border-t-gray-900 rounded-full animate-spin" />
        <p className="text-sm text-gray-500">Loading world map...</p>
      </div>
    );
  }

  return (
    <div className="relative w-full overflow-hidden" style={{ height: dimensions.height }}>
      <AnimatePresence mode="wait">
        {!selectedCity ? (
          // 지도 뷰
          <motion.div
            key="map"
            initial={{ x: 0, opacity: 1 }}
            exit={{ x: -dimensions.width, opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <DotWorldMap
              svgRef={svgRef}
              worldData={worldData}
              cityGroups={cityGroups}
              dimensions={dimensions}
              onCityClick={handleCityClick}
            />
          </motion.div>
        ) : (
          // 슬라이드 영사기 뷰
          <motion.div
            key="slideshow"
            initial={{ x: dimensions.width, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dimensions.width, opacity: 0 }}
            transition={{ duration: 0.5, ease: 'easeInOut' }}
            className="absolute inset-0"
          >
            <CircularSlideshow
              city={selectedCity}
              currentIndex={currentPhotoIndex}
              dimensions={dimensions}
              onBack={handleBackToMap}
              onRotate={rotateSlide}
              onPhotoClick={handlePhotoClick}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * 도트 월드맵 컴포넌트
 */
interface DotWorldMapProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  worldData: any;
  cityGroups: CityGroup[];
  dimensions: { width: number; height: number };
  onCityClick: (city: CityGroup) => void;
}

function DotWorldMap({ svgRef, worldData, cityGroups, dimensions, onCityClick }: DotWorldMapProps) {
  const [hoveredCity, setHoveredCity] = useState<string | null>(null);
  const [transform, setTransform] = useState(d3.zoomIdentity);
  const [isMoving, setIsMoving] = useState(false);
  const moveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 지도 투영 설정
  const projection = useMemo(() => {
    return geoNaturalEarth1()
      .scale(dimensions.width / 5.5)
      .translate([dimensions.width / 2, dimensions.height / 2]);
  }, [dimensions]);

  // path generator
  const pathGenerator = useMemo(() => geoPath().projection(projection), [projection]);

  // 국가 경계선
  const countries = useMemo(() => {
    if (!worldData) return null;
    return topojson.feature(worldData, worldData.objects.countries) as any;
  }, [worldData]);

  // 도시 좌표 계산
  const cityPoints = useMemo(() => {
    return cityGroups.map((city) => {
      const [x, y] = projection([city.lon, city.lat]) || [0, 0];
      return { ...city, x, y };
    });
  }, [cityGroups, projection]);

  // 줌 핸들러
  useEffect(() => {
    if (!svgRef.current) return;
    
    const svg = d3.select(svgRef.current);
    
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .on('start', () => {
        setIsMoving(true);
        if (moveTimeoutRef.current) {
          clearTimeout(moveTimeoutRef.current);
        }
      })
      .on('zoom', (event) => {
        setTransform(event.transform);
      })
      .on('end', () => {
        // 움직임이 끝나면 0.5초 후에 정지 상태로
        moveTimeoutRef.current = setTimeout(() => {
          setIsMoving(false);
        }, 500);
      });
    
    svg.call(zoom);
    
    // 지도 영역에서 브라우저 확대 방지
    svg.on('wheel', (event: WheelEvent) => {
      event.preventDefault();
    }, { passive: false });
    
    return () => {
      svg.on('.zoom', null);
      svg.on('wheel', null);
      if (moveTimeoutRef.current) {
        clearTimeout(moveTimeoutRef.current);
      }
    };
  }, []);

  return (
    <svg
      ref={svgRef}
      width={dimensions.width}
      height={dimensions.height}
      className="bg-white cursor-grab active:cursor-grabbing"
    >
      {/* 도트 패턴 정의 - 줌에 따라 크기 조절 */}
      <defs>
        <pattern 
          id="dotPattern" 
          width={6 / transform.k} 
          height={6 / transform.k} 
          patternUnits="userSpaceOnUse"
          patternTransform={`translate(${transform.x},${transform.y})`}
        >
          <circle cx={3 / transform.k} cy={3 / transform.k} r={1 / transform.k} fill="#d1d5db" />
        </pattern>
      </defs>

      <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
        {/* 국가들 (도트 패턴으로 채움) */}
        {countries?.features.map((feature: any, i: number) => (
          <path
            key={i}
            d={pathGenerator(feature) || ''}
            fill="url(#dotPattern)"
            stroke="#e5e7eb"
            strokeWidth={0.5 / transform.k}
          />
        ))}

        {/* 도시 마커 (사진이 있는 곳) */}
        {cityPoints.map((city, index) => {
          const isHovered = hoveredCity === `${city.city}-${city.country}`;
          const markerSize = 6; // 고정 크기
          
          // 레이블 위치 오프셋 (겹침 방지를 위해 방향 분산)
          const angle = (index * 137.5) % 360; // 황금각도로 분산
          const labelDistance = 40 / transform.k;
          const labelOffsetX = Math.cos((angle * Math.PI) / 180) * labelDistance;
          const labelOffsetY = Math.sin((angle * Math.PI) / 180) * labelDistance;
          
          // 둥둥 떠다니는 효과를 위한 고유 딜레이
          const floatDelay = index * 0.3;
          
          return (
            <g key={`${city.city}-${city.country}`}>
              {/* 도트와 레이블을 연결하는 선 */}
              <motion.line
                x1={city.x}
                y1={city.y}
                x2={city.x + labelOffsetX}
                y2={city.y + labelOffsetY}
                stroke="#999"
                strokeWidth={0.5 / transform.k}
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                transition={{ delay: floatDelay * 0.1 }}
              />
              
              {/* 도시 마커 */}
              <motion.circle
                cx={city.x}
                cy={city.y}
                r={markerSize / transform.k}
                fill={isHovered ? '#111' : '#333'}
                className="cursor-pointer"
                initial={{ scale: 1 }}
                whileHover={{ scale: 1.3 }}
                onMouseEnter={() => setHoveredCity(`${city.city}-${city.country}`)}
                onMouseLeave={() => setHoveredCity(null)}
                onClick={() => onCityClick(city)}
              />
              
              {/* 도시 레이블 (움직일 때만 둥둥 떠다니는 모션) */}
              <motion.g
                className="cursor-pointer"
                onClick={() => onCityClick(city)}
                onMouseEnter={() => setHoveredCity(`${city.city}-${city.country}`)}
                onMouseLeave={() => setHoveredCity(null)}
                animate={{
                  x: labelOffsetX,
                  y: isMoving 
                    ? labelOffsetY + Math.sin((index * 0.5) + Date.now() / 500) * (4 / transform.k)
                    : labelOffsetY,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 120,
                  damping: 20,
                  mass: 0.8,
                }}
              >
                {/* 레이블 배경 */}
                <rect
                  x={city.x - 2 / transform.k}
                  y={city.y - 8 / transform.k}
                  width={(city.city.length * 6 + 30) / transform.k}
                  height={16 / transform.k}
                  rx={3 / transform.k}
                  fill="white"
                  fillOpacity={0.9}
                  stroke={isHovered ? '#999' : '#ddd'}
                  strokeWidth={0.5 / transform.k}
                />
                <text
                  x={city.x}
                  y={city.y + 3 / transform.k}
                  fontSize={10 / transform.k}
                  fill={isHovered ? '#111' : '#555'}
                  fontWeight={isHovered ? 600 : 400}
                  className="select-none"
                >
                  {city.city} ({city.photos.length})
                </text>
              </motion.g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/**
 * 원형 슬라이드 영사기 컴포넌트
 */
interface CircularSlideshowProps {
  city: CityGroup;
  currentIndex: number;
  dimensions: { width: number; height: number };
  onBack: () => void;
  onRotate: (direction: 'next' | 'prev') => void;
  onPhotoClick: (photo: Photo) => void;
}

function CircularSlideshow({
  city,
  currentIndex,
  dimensions,
  onBack,
  onRotate,
  onPhotoClick,
}: CircularSlideshowProps) {
  const photos = city.photos;
  const totalPhotos = photos.length;
  
  // 원형 궤도 설정
  // 원의 중심이 화면 오른쪽 바깥에 위치 → 왼쪽 호만 보임
  const circleRadius = Math.min(dimensions.width, dimensions.height) * 0.8;
  const circleCenterX = dimensions.width + circleRadius * 0.3; // 오른쪽으로 30% 밀림
  const circleCenterY = dimensions.height / 2;
  
  // 각 사진의 각도 계산 (현재 인덱스가 왼쪽 중앙에 오도록)
  const angleStep = (2 * Math.PI) / Math.max(totalPhotos, 8); // 최소 8등분
  const startAngle = Math.PI; // 왼쪽 = π

  // 사진 위치 및 스타일 계산
  const getPhotoStyle = (index: number) => {
    // 현재 인덱스로부터의 거리
    let diff = index - currentIndex;
    
    // 순환 처리
    if (diff > totalPhotos / 2) diff -= totalPhotos;
    if (diff < -totalPhotos / 2) diff += totalPhotos;
    
    const angle = startAngle + diff * angleStep;
    const x = circleCenterX + Math.cos(angle) * circleRadius;
    const y = circleCenterY + Math.sin(angle) * circleRadius;
    
    // 현재 사진과의 거리에 따른 스타일
    const distance = Math.abs(diff);
    const isCurrent = distance === 0;
    const isNear = distance <= 2;
    
    // 크기: 현재 = 1, 가까울수록 크게
    const scale = isCurrent ? 1 : Math.max(0.4, 1 - distance * 0.15);
    
    // 투명도: 현재 = 1, 멀수록 연하게
    const opacity = isCurrent ? 1 : Math.max(0.3, 1 - distance * 0.2);
    
    // 사진 크기
    const baseSize = Math.min(dimensions.width * 0.35, 400);
    const size = baseSize * scale;
    
    // 화면 밖이면 숨김
    const isVisible = x > -size && x < dimensions.width + size;
    
    return {
      x,
      y,
      size,
      scale,
      opacity,
      isCurrent,
      isNear,
      isVisible,
      zIndex: isCurrent ? 100 : 50 - distance,
    };
  };

  return (
    <div className="relative w-full h-full bg-white overflow-hidden">
      {/* 헤더: 뒤로가기 + 도시 이름 */}
      <div className="absolute top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span className="text-sm font-medium">Map</span>
        </button>
        
        <h2 className="text-lg font-semibold text-gray-900">
          {city.city}, {city.country}
          <span className="ml-2 text-sm font-normal text-gray-500">
            ({totalPhotos} photos)
          </span>
        </h2>
        
        <div className="w-20" /> {/* 균형용 */}
      </div>

      {/* 원형 슬라이드 */}
      <div className="absolute inset-0">
        {photos.map((photo, index) => {
          const style = getPhotoStyle(index);
          
          if (!style.isVisible) return null;
          
          const src = import.meta.env.DEV
            ? `http://localhost:3001${photo.assets.thumb}`
            : photo.assets.thumb;
          
          return (
            <motion.div
              key={photo.id}
              className="absolute cursor-pointer"
              style={{
                left: style.x - style.size / 2,
                top: style.y - style.size / 2,
                width: style.size,
                height: style.size,
                zIndex: style.zIndex,
              }}
              initial={false}
              animate={{
                left: style.x - style.size / 2,
                top: style.y - style.size / 2,
                width: style.size,
                height: style.size,
                opacity: style.opacity,
              }}
              transition={{
                duration: 0.4,
                ease: 'easeOut',
              }}
              onClick={() => style.isCurrent && onPhotoClick(photo)}
            >
              <img
                src={src}
                alt={photo.originalFilename}
                className="w-full h-full object-cover"
                style={{
                  filter: style.isCurrent ? 'none' : 'grayscale(30%)',
                }}
              />
              
              {/* 현재 사진 테두리 */}
              {style.isCurrent && (
                <div className="absolute inset-0 ring-4 ring-gray-900 ring-opacity-20" />
              )}
            </motion.div>
          );
        })}
      </div>

      {/* 네비게이션 버튼 */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-4 z-50">
        <button
          onClick={() => onRotate('prev')}
          className="w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center hover:bg-gray-50 transition-colors"
        >
          <svg className="w-6 h-6 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        <span className="text-sm text-gray-500 min-w-[60px] text-center">
          {currentIndex + 1} / {totalPhotos}
        </span>
        
        <button
          onClick={() => onRotate('next')}
          className="w-12 h-12 rounded-full bg-white shadow-lg flex items-center justify-center hover:bg-gray-50 transition-colors"
        >
          <svg className="w-6 h-6 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
    </div>
  );
}
