/**
 * Map Preview Panel - Google Maps 버전
 * City/Nearby 핀 표시 및 공개 좌표 미리보기
 */

import { useMemo, useCallback, useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Marker } from '@react-google-maps/api';
import { useEditorStore, useSelectionStore } from '../store';

// 지도 스타일 (다크 테마)
const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#263c3f' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#38414e' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#746855' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#17263c' }],
  },
];

const mapContainerStyle = {
  width: '100%',
  height: '100%',
};

const defaultCenter = {
  lat: 36.5,
  lng: 127.5, // 한국 중심
};

// ============================================
// Map Component (Inner - API 키 로드 후 렌더링)
// ============================================

function GoogleMapInner({ apiKey }: { apiKey: string }) {
  const { city, nearby, cityCoordinates, nearbyCoordinates, coordinateStrategy } = useEditorStore();
  
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey,
  });
  
  // 지도 중심 계산
  const center = useMemo(() => {
    if (nearbyCoordinates) {
      return { lat: nearbyCoordinates.lat, lng: nearbyCoordinates.lon };
    }
    if (cityCoordinates) {
      return { lat: cityCoordinates.lat, lng: cityCoordinates.lon };
    }
    return defaultCenter;
  }, [cityCoordinates, nearbyCoordinates]);
  
  // 줌 레벨
  const zoom = useMemo(() => {
    if (nearbyCoordinates) return 14;
    if (cityCoordinates) return 11;
    return 6;
  }, [cityCoordinates, nearbyCoordinates]);
  
  // 공개 좌표 계산
  const publicPoint = useMemo(() => {
    if (!city) return null;
    
    let point = nearbyCoordinates || cityCoordinates;
    
    if (coordinateStrategy === 'city') {
      point = cityCoordinates;
    } else if (coordinateStrategy === 'nearby' && nearbyCoordinates) {
      point = nearbyCoordinates;
    }
    
    if (!point) return null;
    
    return {
      lat: Math.round(point.lat * 100) / 100,
      lng: Math.round(point.lon * 100) / 100,
    };
  }, [city, cityCoordinates, nearbyCoordinates, coordinateStrategy]);
  
  const onLoad = useCallback(() => {
    // 지도 로드 완료
  }, []);
  
  if (loadError) {
    return (
      <div className="h-full flex items-center justify-center text-red-400">
        <div className="text-center">
          <div className="text-2xl mb-2">⚠️</div>
          <div>지도를 불러올 수 없습니다</div>
          <div className="text-xs mt-2 text-[var(--color-text-muted)]">
            API 키 또는 Maps JavaScript API 활성화를 확인하세요
          </div>
        </div>
      </div>
    );
  }
  
  if (!isLoaded) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="spinner text-primary-500" />
      </div>
    );
  }
  
  if (!city) {
    return (
      <div className="h-full flex items-center justify-center text-[var(--color-text-muted)]">
        도시를 선택하면 지도에 표시됩니다
      </div>
    );
  }
  
  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      center={center}
      zoom={zoom}
      onLoad={onLoad}
      options={{
        styles: darkMapStyle,
        disableDefaultUI: true,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      }}
    >
      {/* City 마커 */}
      {cityCoordinates && (
        <Marker
          position={{ lat: cityCoordinates.lat, lng: cityCoordinates.lon }}
          label={{
            text: '🏙️',
            fontSize: '24px',
          }}
          title={`도시: ${city.name}`}
        />
      )}
      
      {/* Nearby 마커 */}
      {nearby && nearbyCoordinates && (
        <Marker
          position={{ lat: nearbyCoordinates.lat, lng: nearbyCoordinates.lon }}
          label={{
            text: '📍',
            fontSize: '24px',
          }}
          title={`장소: ${nearby.name}`}
        />
      )}
      
      {/* 공개 좌표 표시 (주황색 원) */}
      {publicPoint && (
        <Marker
          position={publicPoint}
          icon={{
            path: google.maps.SymbolPath.CIRCLE,
            scale: 20,
            fillColor: '#f97316',
            fillOpacity: 0.3,
            strokeColor: '#f97316',
            strokeWeight: 3,
          }}
          title={`공개 좌표: ${publicPoint.lat}, ${publicPoint.lng}`}
        />
      )}
    </GoogleMap>
  );
}

// ============================================
// GoogleMapView Wrapper (API 키 로드 후 Inner 렌더링)
// ============================================

function GoogleMapView() {
  const [apiKey, setApiKey] = useState<string>('');
  const [error, setError] = useState<string>('');
  
  // API 키를 서버에서 가져오기
  useEffect(() => {
    fetch('/api/config/maps-key')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setApiKey(data.data);
        } else {
          setError(data.error || 'API 키를 가져올 수 없습니다');
        }
      })
      .catch((err) => {
        setError('서버 연결 실패');
        console.error('Maps API key fetch error:', err);
      });
  }, []);
  
  if (error) {
    return (
      <div className="h-full flex items-center justify-center text-red-400">
        <div className="text-center">
          <div className="text-2xl mb-2">⚠️</div>
          <div>{error}</div>
        </div>
      </div>
    );
  }
  
  if (!apiKey) {
    return (
      <div className="h-full flex items-center justify-center text-[var(--color-text-muted)]">
        <span className="spinner text-primary-500" />
      </div>
    );
  }
  
  return <GoogleMapInner apiKey={apiKey} />;
}

// ============================================
// Info Panel
// ============================================

function MapInfoPanel() {
  const { city, nearby, cityCoordinates, nearbyCoordinates, coordinateStrategy } = useEditorStore();
  
  // 공개 좌표 계산
  const publicPoint = useMemo(() => {
    if (!city) return null;
    
    let point = nearbyCoordinates || cityCoordinates;
    
    if (coordinateStrategy === 'city') {
      point = cityCoordinates;
    } else if (coordinateStrategy === 'nearby' && nearbyCoordinates) {
      point = nearbyCoordinates;
    }
    
    if (!point) return null;
    
    return {
      lat: Math.round(point.lat * 100) / 100,
      lon: Math.round(point.lon * 100) / 100,
    };
  }, [city, cityCoordinates, nearbyCoordinates, coordinateStrategy]);
  
  if (!city) return null;
  
  return (
    <div className="absolute bottom-4 left-4 right-4 bg-[var(--color-surface)]/90 backdrop-blur rounded-lg p-3 text-sm">
      <div className="flex items-center justify-between">
        <div>
          <span className="font-medium">{city.name}</span>
          {city.region && <span className="text-[var(--color-text-muted)]">, {city.region}</span>}
          <span className="text-[var(--color-text-muted)]">, {city.country}</span>
          {nearby && (
            <span className="ml-2 text-green-400">📍 {nearby.name}</span>
          )}
        </div>
        {publicPoint && (
          <div className="font-mono text-xs text-orange-400">
            {publicPoint.lat}, {publicPoint.lon}
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================
// No Selection View
// ============================================

function NoSelectionView({ compact }: { compact?: boolean }) {
  return (
    <div className="h-full flex items-center justify-center text-[var(--color-text-muted)] text-sm">
      {compact ? '도시 선택 시 지도 표시' : '사진을 선택하면 지도 미리보기가 표시됩니다'}
    </div>
  );
}

// ============================================
// Map Preview Panel
// ============================================

interface MapPreviewPanelProps {
  compact?: boolean;
}

export function MapPreviewPanel({ compact = false }: MapPreviewPanelProps) {
  const { selectedIds } = useSelectionStore();
  const hasSelection = selectedIds.size > 0;
  
  if (compact) {
    return (
      <div className="h-full relative overflow-hidden">
        {hasSelection ? (
          <GoogleMapView />
        ) : (
          <NoSelectionView compact />
        )}
      </div>
    );
  }
  
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="panel-header">
        <h2 className="font-semibold">지도 미리보기</h2>
        <div className="flex items-center gap-2 text-xs text-[var(--color-text-muted)]">
          <span>🏙️ 도시</span>
          <span>📍 장소</span>
          <span className="text-orange-400">○ 공개좌표</span>
        </div>
      </div>
      
      {/* Map */}
      <div className="flex-1 relative overflow-hidden">
        {hasSelection ? (
          <>
            <GoogleMapView />
            <MapInfoPanel />
          </>
        ) : (
          <NoSelectionView />
        )}
      </div>
    </div>
  );
}
