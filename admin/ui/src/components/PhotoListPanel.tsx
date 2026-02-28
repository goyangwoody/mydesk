/**
 * Photo List Panel - Left side of the admin interface
 * Shows filterable, sortable list of photos
 */

import { useEffect, useCallback } from 'react';
import { usePhotosStore, useSelectionStore } from '../store';
import type { Photo, SortOption } from '../types';

// ============================================
// Photo Item Component
// ============================================

interface PhotoItemProps {
  photo: Photo;
  isSelected: boolean;
  onClick: (e: React.MouseEvent) => void;
}

function PhotoItem({ photo, isSelected, onClick }: PhotoItemProps) {
  const hasLocation = photo.location !== null;

  // 이미지 URL 생성
  const imageUrl = `http://localhost:3001${photo.assets.thumb}`;

  return (
    <div
      onClick={onClick}
      className={`
        photo-item aspect-square
        ${isSelected ? 'selected' : ''}
        ${!hasLocation ? 'unlocated' : ''}
      `}
    >
      {/* Thumbnail */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundColor: '#333',
          backgroundImage: `url("${imageUrl}")`,
        }}
      >
        {/* ID 표시 (이미지 로드 실패 시 보임) */}
        <div className="absolute inset-0 flex items-center justify-center text-xs text-gray-500 -z-10">
          {photo.id.slice(0, 8)}
        </div>
      </div>

      {/* Status indicators */}
      <div className="absolute top-1 right-1 flex gap-1">
        {hasLocation ? (
          <span className="badge-success text-[10px]">✓</span>
        ) : (
          <span className="badge-warning text-[10px]">?</span>
        )}
      </div>

      {/* Selection indicator */}
      {isSelected && (
        <div className="absolute inset-0 border-2 border-primary-500 rounded-lg pointer-events-none" />
      )}
    </div>
  );
}

// ============================================
// Filter Bar Component
// ============================================

function FilterBar() {
  const { filters, setFilter, meta } = usePhotosStore();

  const sortOptions: { value: SortOption; label: string }[] = [
    { value: 'unlocated-first', label: '미지정 우선' },
    { value: 'date-newest', label: '최신순' },
    { value: 'date-oldest', label: '오래된순' },
    { value: 'id', label: 'ID순' },
  ];

  return (
    <div className="space-y-3">
      {/* Search */}
      <input
        type="text"
        placeholder="ID 또는 태그 검색..."
        className="input-field text-sm"
        value={filters.searchQuery}
        onChange={(e) => setFilter('searchQuery', e.target.value)}
      />

      {/* Filter toggles */}
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={filters.showOnlyUnlocated}
            onChange={(e) => setFilter('showOnlyUnlocated', e.target.checked)}
            className="rounded"
          />
          <span className="text-sm text-[var(--color-text-muted)]">
            미지정만 보기
          </span>
        </label>
      </div>

      {/* Sort */}
      <select
        value={filters.sortBy}
        onChange={(e) => setFilter('sortBy', e.target.value as SortOption)}
        className="input-field text-sm"
      >
        {sortOptions.map(opt => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      {/* Stats */}
      {meta && (
        <div className="text-xs text-[var(--color-text-muted)] space-y-1">
          <div>전체: {meta.total}장</div>
          <div>지정됨: {meta.located}장</div>
          <div className="text-orange-400">미지정: {meta.unlocated}장</div>
          <div>표시: {meta.returned}/{meta.filtered}장</div>
        </div>
      )}
    </div>
  );
}

// ============================================
// Photo List Panel
// ============================================

export function PhotoListPanel() {
  const { photos, isLoading, error, fetchPhotos } = usePhotosStore();
  const { selectedIds, selectPhoto, selectRange, clearSelection } = useSelectionStore();

  // Initial load
  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  // Handle photo click with keyboard modifiers
  const handlePhotoClick = useCallback((photo: Photo, e: React.MouseEvent) => {
    if (e.shiftKey) {
      // Shift+Click: range select
      selectRange(photo.id, photos.map(p => p.id));
    } else if (e.ctrlKey || e.metaKey) {
      // Ctrl/Cmd+Click: toggle selection
      selectPhoto(photo.id, true);
    } else {
      // Normal click: single select
      selectPhoto(photo.id);
    }
  }, [photos, selectPhoto, selectRange]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      const currentId = selectedIds.size === 1 ? [...selectedIds][0] : null;
      if (!currentId) return;

      const currentIndex = photos.findIndex(p => p.id === currentId);
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;

      switch (e.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
          nextIndex = Math.max(0, currentIndex - 1);
          break;
        case 'ArrowRight':
        case 'ArrowDown':
          nextIndex = Math.min(photos.length - 1, currentIndex + 1);
          break;
        case 'Escape':
          clearSelection();
          return;
        default:
          return;
      }

      if (nextIndex !== currentIndex) {
        e.preventDefault();
        if (e.shiftKey) {
          selectRange(photos[nextIndex].id, photos.map(p => p.id));
        } else {
          selectPhoto(photos[nextIndex].id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [photos, selectedIds, selectPhoto, selectRange, clearSelection]);

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="panel-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-semibold">사진 목록</h2>
          {selectedIds.size > 0 && (
            <span className="badge-info">{selectedIds.size}개 선택</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {selectedIds.size === 1 && (
            <button
              onClick={() => useSelectionStore.getState().setFullscreenRating(true)}
              className="px-3 py-1 text-xs font-medium bg-primary-500/10 text-primary-400 hover:bg-primary-500/20 hover:text-primary-300 rounded border border-primary-500/20 transition-colors"
              title="풀스크린 평가 모드 (Space)"
            >
              전체화면 평가
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="p-3 border-b border-[var(--color-border)]">
        <FilterBar />
      </div>

      {/* Photo Grid */}
      <div className="flex-1 overflow-auto p-3">
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <span className="spinner text-primary-500" />
          </div>
        ) : error ? (
          <div className="text-center text-red-400 p-4">
            {error}
            <button
              onClick={fetchPhotos}
              className="block mx-auto mt-2 text-sm text-primary-500 hover:underline"
            >
              다시 시도
            </button>
          </div>
        ) : photos.length === 0 ? (
          <div className="text-center text-[var(--color-text-muted)] p-4">
            표시할 사진이 없습니다
          </div>
        ) : (
          <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-14 gap-1">
            {photos.map(photo => (
              <PhotoItem
                key={photo.id}
                photo={photo}
                isSelected={selectedIds.has(photo.id)}
                onClick={(e) => handlePhotoClick(photo, e)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Keyboard hints */}
      <div className="p-2 border-t border-[var(--color-border)] text-[10px] text-[var(--color-text-muted)] flex items-center justify-between">
        <div>
          <span className="kbd">←→</span> 이동 &nbsp;
          <span className="kbd">Shift</span> 범위선택 &nbsp;
          <span className="kbd">Ctrl</span> 다중선택
        </div>
        <div>
          <span className="kbd">Space</span> 전체화면 평가
        </div>
      </div>
    </div>
  );
}
