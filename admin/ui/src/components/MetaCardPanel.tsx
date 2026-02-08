/**
 * Meta Card Panel - Right side of the admin interface
 * Location editing form with City/Nearby inputs
 */

import { useEffect, useCallback } from 'react';
import { useSelectionStore, useEditorStore, usePhotosStore } from '../store';
import { PlacesAutocomplete } from './PlacesAutocomplete';
import { MapPreviewPanel } from './MapPreviewPanel';
import type { City, NearbyPlace, GeoPoint, CoordinateStrategy } from '../types';

// ============================================
// Selected Photo Preview
// ============================================

function SelectedPhotoPreview() {
  const { selectedIds } = useSelectionStore();
  const { photos } = usePhotosStore();
  
  const selectedPhotos = photos.filter(p => selectedIds.has(p.id));
  
  if (selectedPhotos.length === 0) {
    return (
      <div className="text-center text-[var(--color-text-muted)] py-8">
        사진을 선택하세요
      </div>
    );
  }
  
  if (selectedPhotos.length === 1) {
    const photo = selectedPhotos[0];
    const imageUrl = `http://localhost:3001${photo.assets.small || photo.assets.thumb}`;
    
    return (
      <div className="space-y-2">
        <div 
          className="aspect-video bg-[var(--color-bg)] rounded-lg bg-cover bg-center"
          style={{ backgroundImage: `url("${imageUrl}")` }}
        >
          {/* 이미지 로드 실패 시 ID 표시 */}
        </div>
        <div className="text-sm">
          <div className="font-medium truncate">{photo.id}</div>
          {photo.captureDate && (
            <div className="text-[var(--color-text-muted)]">
              {new Date(photo.captureDate).toLocaleDateString('ko-KR')}
            </div>
          )}
          {photo.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {photo.tags.slice(0, 5).map(tag => (
                <span key={tag} className="badge-info">{tag}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
  
  // Multiple selection
  return (
    <div className="space-y-2">
      <div className="badge-info text-center w-full py-3">
        {selectedPhotos.length}개 사진 선택됨
      </div>
      <div className="text-xs text-[var(--color-text-muted)]">
        위치를 일괄 적용합니다
      </div>
    </div>
  );
}

// ============================================
// Location Form
// ============================================

function LocationForm() {
  const { selectedIds } = useSelectionStore();
  const { photos } = usePhotosStore();
  const {
    city,
    cityCoordinates,
    nearby,
    nearbyCoordinates,
    coordinateStrategy,
    previousLocation,
    isDirty,
    isSaving,
    saveError,
    lastSaved,
    setCity,
    setNearby,
    setCoordinateStrategy,
    loadFromPhoto,
    copyFromPrevious,
    reset,
    saveLocation,
    saveBatchLocation,
    removeLocation,
  } = useEditorStore();
  
  const selectedPhotos = photos.filter(p => selectedIds.has(p.id));
  const singlePhoto = selectedPhotos.length === 1 ? selectedPhotos[0] : null;
  const hasSelection = selectedPhotos.length > 0;
  
  // Load location when single photo selected
  useEffect(() => {
    if (singlePhoto) {
      loadFromPhoto(singlePhoto);
    } else if (selectedPhotos.length === 0) {
      reset();
    }
  }, [singlePhoto?.id, selectedPhotos.length, loadFromPhoto, reset]);
  
  // City selection handler
  const handleCitySelect = useCallback((
    place: City | NearbyPlace,
    coordinates: GeoPoint,
    isCity: boolean
  ) => {
    if (isCity && 'country' in place) {
      setCity(place as City, coordinates);
    }
  }, [setCity]);
  
  // Nearby selection handler
  const handleNearbySelect = useCallback((
    place: City | NearbyPlace,
    coordinates: GeoPoint,
  ) => {
    if (!('country' in place)) {
      setNearby(place as NearbyPlace, coordinates);
    }
  }, [setNearby]);
  
  // Save handler
  const handleSave = async () => {
    // selectedIds를 직접 사용하여 현재 선택 상태 확인
    const currentSelectedIds = Array.from(selectedIds);
    console.log('[Save] selectedIds:', currentSelectedIds, 'count:', currentSelectedIds.length);
    
    if (currentSelectedIds.length === 0) {
      console.log('[Save] No photos selected');
      return;
    }
    
    if (currentSelectedIds.length === 1) {
      await saveLocation(currentSelectedIds[0]);
    } else {
      await saveBatchLocation(currentSelectedIds);
    }
  };
  
  // Remove handler
  const handleRemove = async () => {
    if (singlePhoto && window.confirm('이 사진의 위치 정보를 삭제하시겠습니까?')) {
      await removeLocation(singlePhoto.id);
    }
  };
  
  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      
      // Ctrl/Cmd + S: Save
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (hasSelection && city) {
          handleSave();
        }
      }
      
      // Enter: Save
      if (e.key === 'Enter' && !e.shiftKey) {
        if (hasSelection && city && isDirty) {
          handleSave();
        }
      }
      
      // Escape: Reset
      if (e.key === 'Escape') {
        if (isDirty && singlePhoto) {
          loadFromPhoto(singlePhoto);
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hasSelection, city, isDirty, singlePhoto, handleSave, loadFromPhoto]);
  
  if (!hasSelection) {
    return (
      <div className="text-center text-[var(--color-text-muted)] py-8">
        사진을 선택하면 위치를 편집할 수 있습니다
      </div>
    );
  }
  
  // Calculate public point preview
  let publicPointPreview: GeoPoint | null = null;
  if (city) {
    if (coordinateStrategy === 'nearby' && nearbyCoordinates) {
      publicPointPreview = nearbyCoordinates;
    } else if (coordinateStrategy === 'city' && cityCoordinates) {
      publicPointPreview = cityCoordinates;
    } else {
      publicPointPreview = nearbyCoordinates || cityCoordinates;
    }
    
    if (publicPointPreview) {
      publicPointPreview = {
        lat: Math.round(publicPointPreview.lat * 100) / 100,
        lon: Math.round(publicPointPreview.lon * 100) / 100,
      };
    }
  }
  
  return (
    <div className="space-y-4">
      {/* City input (required) */}
      <PlacesAutocomplete
        label="도시 (필수)"
        placeholder="도시 검색..."
        searchTypes={['locality', 'administrative_area_level_2', 'postal_town']}
        value={city}
        onSelect={handleCitySelect}
        onClear={() => setCity(null, null)}
      />
      
      {/* Nearby input (optional) */}
      <PlacesAutocomplete
        label="주변 장소 (선택)"
        placeholder="랜드마크, 명소 검색..."
        searchTypes={['tourist_attraction', 'point_of_interest', 'natural_feature', 'park']}
        value={nearby}
        onSelect={handleNearbySelect}
        onClear={() => setNearby(null, null)}
        disabled={!city}
      />
      
      {/* Coordinate strategy */}
      {city && (nearbyCoordinates || cityCoordinates) && (
        <div>
          <label className="block text-sm font-medium mb-2 text-[var(--color-text-muted)]">
            공개 좌표 기준
          </label>
          <div className="flex gap-2">
            {(['auto', 'city', 'nearby'] as CoordinateStrategy[]).map(strategy => (
              <button
                key={strategy}
                onClick={() => setCoordinateStrategy(strategy)}
                disabled={strategy === 'nearby' && !nearbyCoordinates}
                className={`
                  flex-1 py-1.5 px-2 text-sm rounded-lg border transition-colors
                  ${coordinateStrategy === strategy 
                    ? 'border-primary-500 bg-primary-500/20 text-primary-400' 
                    : 'border-[var(--color-border)] hover:bg-[var(--color-surface-hover)]'
                  }
                  disabled:opacity-50 disabled:cursor-not-allowed
                `}
              >
                {strategy === 'auto' ? '자동' : strategy === 'city' ? '도시' : '장소'}
              </button>
            ))}
          </div>
        </div>
      )}
      
      {/* Public point preview */}
      {publicPointPreview && (
        <div className="p-3 bg-[var(--color-bg)] rounded-lg">
          <div className="text-xs text-[var(--color-text-muted)] mb-1">공개 좌표 (라운딩됨)</div>
          <div className="font-mono text-sm">
            {publicPointPreview.lat}, {publicPointPreview.lon}
          </div>
        </div>
      )}
      
      {/* Copy from previous */}
      {previousLocation && (
        <button
          onClick={copyFromPrevious}
          className="w-full btn-ghost text-sm border border-dashed border-[var(--color-border)]"
        >
          이전 위치 복사: {previousLocation.city.name}
          {previousLocation.nearby && ` · ${previousLocation.nearby.name}`}
        </button>
      )}
      
      {/* Error message */}
      {saveError && (
        <div className="p-2 bg-red-900/30 border border-red-500/50 rounded-lg text-sm text-red-400">
          {saveError}
        </div>
      )}
      
      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          disabled={!city || isSaving}
          className="flex-1 btn-primary"
        >
          {isSaving ? (
            <span className="spinner mr-2" />
          ) : null}
          {selectedPhotos.length > 1 
            ? `${selectedPhotos.length}개 저장` 
            : '저장'}
        </button>
        
        {singlePhoto?.location && (
          <button
            onClick={handleRemove}
            disabled={isSaving}
            className="btn-danger"
          >
            삭제
          </button>
        )}
      </div>
      
      {/* Status */}
      <div className="text-xs text-[var(--color-text-muted)] flex items-center justify-between">
        <span>
          {isDirty ? (
            <span className="text-orange-400">● 변경됨</span>
          ) : (
            <span className="text-green-400">● 저장됨</span>
          )}
        </span>
        {lastSaved && (
          <span>
            마지막 저장: {new Date(lastSaved).toLocaleTimeString('ko-KR')}
          </span>
        )}
      </div>
      
      {/* Keyboard hints */}
      <div className="text-[10px] text-[var(--color-text-muted)] space-x-2">
        <span className="kbd">Ctrl+S</span> 저장
        <span className="kbd">Esc</span> 취소
      </div>
    </div>
  );
}

// ============================================
// Meta Card Panel
// ============================================

export function MetaCardPanel() {
  return (
    <div className="h-full flex flex-col">
      {/* Map Preview (compact) */}
      <div className="h-40 border-b border-[var(--color-border)]">
        <MapPreviewPanel compact />
      </div>
      
      {/* Header */}
      <div className="panel-header">
        <h2 className="font-semibold">위치 편집</h2>
      </div>
      
      {/* Preview */}
      <div className="p-4 border-b border-[var(--color-border)]">
        <SelectedPhotoPreview />
      </div>
      
      {/* Form */}
      <div className="flex-1 overflow-auto p-4">
        <LocationForm />
      </div>
    </div>
  );
}
