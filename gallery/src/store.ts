/**
 * Gallery State Management with Zustand
 */

import { create } from 'zustand';
import type { Photo, PhotosManifest, FilterState, SortOption, ViewMode } from './types';

// ============================================
// Photos Store
// ============================================

interface PhotosState {
  // Data
  photos: Photo[];
  manifest: PhotosManifest | null;
  isLoading: boolean;
  error: string | null;

  // View
  viewMode: ViewMode;

  // Filters
  filters: FilterState;

  // Selected photo for detail view
  selectedPhotoId: string | null;

  // Actions
  fetchPhotos: () => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
  setFilter: <K extends keyof FilterState>(key: K, value: FilterState[K]) => void;
  resetFilters: () => void;
  selectPhoto: (id: string | null) => void;
  getFilteredPhotos: () => Photo[];
  getPhotoById: (id: string) => Photo | undefined;
  getAdjacentPhotoIds: (id: string) => { prev: string | null; next: string | null };
}

const defaultFilters: FilterState = {
  tags: [],
  searchQuery: '',
  sortBy: 'date-newest',
  selectedColorTheme: null,
  minRating: 3, // 기본적으로 3점 이상인 사진만 표시
};

// 개발 환경에서는 로컬 서버, 프로덕션에서는 정적 파일
const getPhotosUrl = () => {
  if (import.meta.env.DEV) {
    return '/data/photos.json';
  }
  return '/photos.json';
};

export const usePhotosStore = create<PhotosState>((set, get) => ({
  photos: [],
  manifest: null,
  isLoading: false,
  error: null,
  viewMode: 'grid',
  filters: { ...defaultFilters },
  selectedPhotoId: null,

  fetchPhotos: async () => {
    set({ isLoading: true, error: null });

    try {
      // 개발 환경에서는 상위 폴더의 data/photos.json 사용
      const url = import.meta.env.DEV
        ? 'http://localhost:3001/api/photos'
        : '/photos.json';

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error('Failed to fetch photos');
      }

      const data = await response.json();

      // Admin API 응답 형식과 정적 manifest 형식 둘 다 지원
      const photos = data.data?.photos || data.photos || [];

      set({
        photos,
        manifest: data.data || data,
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isLoading: false,
      });
    }
  },

  setViewMode: (mode) => {
    set({ viewMode: mode });
  },

  setFilter: (key, value) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }));
  },

  resetFilters: () => {
    set({ filters: { ...defaultFilters } });
  },

  selectPhoto: (id) => {
    set({ selectedPhotoId: id });
  },

  getFilteredPhotos: () => {
    const { photos, filters } = get();
    let filtered = [...photos];

    // Filter by date range
    if (filters.dateRange) {
      filtered = filtered.filter((photo) => {
        const date = new Date(photo.captureDate);
        const start = new Date(filters.dateRange!.start);
        const end = new Date(filters.dateRange!.end);
        return date >= start && date <= end;
      });
    }

    // Filter by tags
    if (filters.tags.length > 0) {
      filtered = filtered.filter((photo) =>
        filters.tags.some((tag) => photo.tags.includes(tag))
      );
    }

    // Filter by city
    if (filters.city) {
      filtered = filtered.filter(
        (photo) => photo.location?.city.name === filters.city
      );
    }

    // Filter by Color Theme
    if (filters.selectedColorTheme) {
      filtered = filtered.filter(
        (photo) => photo.colorTheme === filters.selectedColorTheme
      );
    }

    // Filter by Rating
    filtered = filtered.filter((photo) => {
      const rating = photo.rating || 0;
      return rating >= filters.minRating;
    });

    // Filter by search query
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      filtered = filtered.filter(
        (photo) =>
          photo.id.toLowerCase().includes(query) ||
          photo.tags.some((tag) => tag.toLowerCase().includes(query)) ||
          photo.location?.city.name.toLowerCase().includes(query) ||
          photo.location?.nearby?.name.toLowerCase().includes(query)
      );
    }

    // Sort
    filtered.sort((a, b) => {
      const dateA = new Date(a.captureDate).getTime();
      const dateB = new Date(b.captureDate).getTime();

      if (filters.sortBy === 'date-newest') {
        return dateB - dateA;
      } else {
        return dateA - dateB;
      }
    });

    return filtered;
  },

  getPhotoById: (id) => {
    return get().photos.find((p) => p.id === id);
  },

  getAdjacentPhotoIds: (id) => {
    const filtered = get().getFilteredPhotos();
    const index = filtered.findIndex((p) => p.id === id);

    if (index === -1) {
      return { prev: null, next: null };
    }

    return {
      prev: index > 0 ? filtered[index - 1].id : null,
      next: index < filtered.length - 1 ? filtered[index + 1].id : null,
    };
  },
}));

// ============================================
// UI Store (for transient UI state)
// ============================================

interface UIState {
  isDetailOpen: boolean;
  isLoading: boolean;

  openDetail: () => void;
  closeDetail: () => void;
  setLoading: (loading: boolean) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isDetailOpen: false,
  isLoading: false,

  openDetail: () => set({ isDetailOpen: true }),
  closeDetail: () => set({ isDetailOpen: false }),
  setLoading: (loading) => set({ isLoading: loading }),
}));
