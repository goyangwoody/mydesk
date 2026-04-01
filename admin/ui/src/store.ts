/**
 * Global state management with Zustand
 */

import { create } from 'zustand';
import type {
  Photo,
  PhotosMeta,
  City,
  NearbyPlace,
  GeoPoint,
  Location,
  FilterOptions,
  SortOption,
  CoordinateStrategy,
} from './types';
import * as api from './api';

// ============================================
// Photos Store
// ============================================

interface PhotosState {
  // Data
  photos: Photo[];
  meta: PhotosMeta | null;
  isLoading: boolean;
  error: string | null;

  // Filters
  filters: FilterOptions;

  // Actions
  fetchPhotos: () => Promise<void>;
  setFilter: <K extends keyof FilterOptions>(key: K, value: FilterOptions[K]) => void;
  refreshPhotos: () => Promise<void>;
  updatePhotoLocal: (updatedPhoto: Photo) => void;
  updatePhotosLocal: (updatedPhotos: Photo[]) => void;
  updatePhotoLocationLocal: (photoIds: string[], location: Location) => void;
  removePhotoLocationLocal: (photoId: string) => void;
  updatePhotoRatingLocal: (photoIds: string[], rating: number) => void;
  deletePhotoLocal: (photoId: string) => void;
  deletePhotosLocal: (photoIds: string[]) => void;
}

export const usePhotosStore = create<PhotosState>((set, get) => ({
  photos: [],
  meta: null,
  isLoading: false,
  error: null,

  filters: {
    showOnlyUnlocated: true,
    searchQuery: '',
    sortBy: 'date-oldest',
  },

  fetchPhotos: async () => {
    const { filters } = get();
    set({ isLoading: true, error: null });

    try {
      const response = await api.fetchPhotos({
        unlocatedOnly: filters.showOnlyUnlocated,
        search: filters.searchQuery || undefined,
        sortBy: filters.sortBy,
      });

      if (response.success && response.data) {
        set({
          photos: response.data.photos,
          meta: response.data.meta,
          isLoading: false,
        });
      } else {
        set({
          error: response.error || 'Failed to fetch photos',
          isLoading: false,
        });
      }
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Unknown error',
        isLoading: false,
      });
    }
  },

  setFilter: (key, value) => {
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    }));
    // Auto-refresh on filter change
    get().fetchPhotos();
  },

  refreshPhotos: async () => {
    await get().fetchPhotos();
  },

  updatePhotoLocal: (updatedPhoto) => {
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === updatedPhoto.id ? updatedPhoto : p
      ),
    }));
  },

  updatePhotosLocal: (updatedPhotos) => {
    const updatedMap = new Map(updatedPhotos.map(p => [p.id, p]));
    set((state) => ({
      photos: state.photos.map((p) =>
        updatedMap.has(p.id) ? updatedMap.get(p.id)! : p
      ),
    }));
  },

  updatePhotoLocationLocal: (photoIds, location) => {
    const idSet = new Set(photoIds);
    set((state) => ({
      photos: state.photos.map((p) =>
        idSet.has(p.id) ? { ...p, location } : p
      ),
    }));
  },

  removePhotoLocationLocal: (photoId) => {
    set((state) => ({
      photos: state.photos.map((p) =>
        p.id === photoId ? { ...p, location: null } : p
      ),
    }));
  },

  updatePhotoRatingLocal: (photoIds, rating) => {
    const idSet = new Set(photoIds);
    set((state) => ({
      photos: state.photos.map((p) =>
        idSet.has(p.id) ? { ...p, rating: rating > 0 ? rating : undefined } : p
      ),
    }));
  },

  deletePhotoLocal: (photoId) => {
    set((state) => ({
      photos: state.photos.filter((p) => p.id !== photoId),
    }));
  },

  deletePhotosLocal: (photoIds) => {
    const idSet = new Set(photoIds);
    set((state) => ({
      photos: state.photos.filter((p) => !idSet.has(p.id)),
    }));
  },
}));

// ============================================
// Selection Store
// ============================================

interface SelectionState {
  selectedIds: Set<string>;
  lastSelectedId: string | null;
  isFullscreenRating: boolean;

  // Actions
  selectPhoto: (id: string, multiSelect?: boolean) => void;
  togglePhoto: (id: string) => void;
  selectRange: (id: string, allIds: string[]) => void;
  selectAll: (ids: string[]) => void;
  clearSelection: () => void;
  setFullscreenRating: (isOpen: boolean) => void;
  getSelectedPhotos: () => Photo[];
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  selectedIds: new Set(),
  lastSelectedId: null,
  isFullscreenRating: false,

  selectPhoto: (id, multiSelect = false) => {
    set((state) => {
      if (multiSelect) {
        const newSet = new Set(state.selectedIds);
        if (newSet.has(id)) {
          newSet.delete(id);
        } else {
          newSet.add(id);
        }
        return { selectedIds: newSet, lastSelectedId: id };
      } else {
        return { selectedIds: new Set([id]), lastSelectedId: id };
      }
    });
  },

  togglePhoto: (id) => {
    set((state) => {
      const newSet = new Set(state.selectedIds);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return { selectedIds: newSet, lastSelectedId: id };
    });
  },

  selectRange: (id, allIds) => {
    const { lastSelectedId } = get();
    if (!lastSelectedId) {
      get().selectPhoto(id);
      return;
    }

    const startIdx = allIds.indexOf(lastSelectedId);
    const endIdx = allIds.indexOf(id);

    if (startIdx === -1 || endIdx === -1) {
      get().selectPhoto(id);
      return;
    }

    const [from, to] = startIdx < endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
    const rangeIds = allIds.slice(from, to + 1);

    set((state) => ({
      selectedIds: new Set([...state.selectedIds, ...rangeIds]),
      lastSelectedId: id,
    }));
  },

  selectAll: (ids) => {
    set({ selectedIds: new Set(ids), lastSelectedId: ids[ids.length - 1] || null });
  },

  clearSelection: () => {
    set({ selectedIds: new Set(), lastSelectedId: null });
  },

  setFullscreenRating: (isOpen) => {
    set({ isFullscreenRating: isOpen });
  },

  getSelectedPhotos: () => {
    const { selectedIds } = get();
    const photos = usePhotosStore.getState().photos;
    return photos.filter(p => selectedIds.has(p.id));
  },
}));

// ============================================
// Editor Store
// ============================================

interface EditorState {
  // Current editing state
  city: City | null;
  cityCoordinates: GeoPoint | null;
  nearby: NearbyPlace | null;
  nearbyCoordinates: GeoPoint | null;
  coordinateStrategy: CoordinateStrategy;

  // Previous location for "copy from previous"
  previousLocation: Location | null;

  // Dirty state
  isDirty: boolean;
  isSaving: boolean;
  saveError: string | null;
  lastSaved: string | null;

  // Actions
  setCity: (city: City | null, coordinates: GeoPoint | null) => void;
  setNearby: (nearby: NearbyPlace | null, coordinates: GeoPoint | null) => void;
  setCoordinateStrategy: (strategy: CoordinateStrategy) => void;
  loadFromPhoto: (photo: Photo) => void;
  copyFromPrevious: () => void;
  setPreviousLocation: (location: Location | null) => void;
  reset: () => void;

  // Build location for saving
  buildLocation: () => Location | null;

  // Save actions
  saveLocation: (photoId: string) => Promise<boolean>;
  saveBatchLocation: (photoIds: string[]) => Promise<boolean>;
  removeLocation: (photoId: string) => Promise<boolean>;
  savePhotoRating: (photoId: string, rating: number) => Promise<boolean>;
  saveBatchPhotoRating: (photoIds: string[], rating: number) => Promise<boolean>;
  deletePhoto: (photoId: string) => Promise<boolean>;
  batchDeletePhotos: (photoIds: string[]) => Promise<boolean>;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  city: null,
  cityCoordinates: null,
  nearby: null,
  nearbyCoordinates: null,
  coordinateStrategy: 'auto',
  previousLocation: null,
  isDirty: false,
  isSaving: false,
  saveError: null,
  lastSaved: null,

  setCity: (city, coordinates) => {
    set({ city, cityCoordinates: coordinates, isDirty: true });
  },

  setNearby: (nearby, coordinates) => {
    set({ nearby, nearbyCoordinates: coordinates, isDirty: true });
  },

  setCoordinateStrategy: (strategy) => {
    set({ coordinateStrategy: strategy, isDirty: true });
  },

  loadFromPhoto: (photo) => {
    if (photo.location) {
      set({
        city: photo.location.city,
        cityCoordinates: photo.location.publicPoint, // Approximate
        nearby: photo.location.nearby || null,
        nearbyCoordinates: photo.location.nearby ? photo.location.publicPoint : null,
        coordinateStrategy: 'auto',
        isDirty: false,
        saveError: null,
      });
    } else {
      get().reset();
    }
  },

  copyFromPrevious: () => {
    const { previousLocation } = get();
    if (previousLocation) {
      set({
        city: previousLocation.city,
        cityCoordinates: previousLocation.publicPoint,
        nearby: previousLocation.nearby || null,
        nearbyCoordinates: previousLocation.nearby ? previousLocation.publicPoint : null,
        coordinateStrategy: 'auto',
        isDirty: true,
      });
    }
  },

  setPreviousLocation: (location) => {
    set({ previousLocation: location });
  },

  reset: () => {
    set({
      city: null,
      cityCoordinates: null,
      nearby: null,
      nearbyCoordinates: null,
      coordinateStrategy: 'auto',
      isDirty: false,
      saveError: null,
    });
  },

  buildLocation: () => {
    const { city, cityCoordinates, nearby, nearbyCoordinates, coordinateStrategy } = get();

    if (!city) return null;

    // Calculate public point
    let publicPoint: GeoPoint;

    if (coordinateStrategy === 'nearby' && nearbyCoordinates) {
      publicPoint = nearbyCoordinates;
    } else if (coordinateStrategy === 'city' && cityCoordinates) {
      publicPoint = cityCoordinates;
    } else {
      // Auto: prefer nearby
      publicPoint = nearbyCoordinates || cityCoordinates || { lat: 0, lon: 0 };
    }

    // Round to 2 decimal places
    publicPoint = {
      lat: Math.round(publicPoint.lat * 100) / 100,
      lon: Math.round(publicPoint.lon * 100) / 100,
    };

    const location: Location = {
      city,
      publicPoint,
      source: 'manual_places',
      updatedAt: new Date().toISOString(),
    };

    if (nearby) {
      location.nearby = nearby;
    }

    return location;
  },

  saveLocation: async (photoId) => {
    const location = get().buildLocation();
    if (!location) {
      set({ saveError: 'City is required' });
      return false;
    }

    set({ isSaving: true, saveError: null });

    try {
      const response = await api.updatePhotoLocation(photoId, location);

      if (response.success && response.data) {
        set({
          isSaving: false,
          isDirty: false,
          lastSaved: new Date().toISOString(),
          previousLocation: location,
        });
        // Update photo locally instead of full refresh
        usePhotosStore.getState().updatePhotoLocal(response.data);
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Save failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  saveBatchLocation: async (photoIds) => {
    const location = get().buildLocation();
    if (!location) {
      set({ saveError: 'City is required' });
      return false;
    }

    set({ isSaving: true, saveError: null });

    try {
      const response = await api.batchUpdateLocation(photoIds, location);

      if (response.success) {
        set({
          isSaving: false,
          isDirty: false,
          lastSaved: new Date().toISOString(),
          previousLocation: location,
        });
        // Update photos locally instead of full refresh
        usePhotosStore.getState().updatePhotoLocationLocal(photoIds, location);
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Batch save failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  removeLocation: async (photoId) => {
    set({ isSaving: true, saveError: null });

    try {
      const response = await api.removePhotoLocation(photoId);

      if (response.success) {
        set({ isSaving: false });
        get().reset();
        // Update photo locally instead of full refresh
        usePhotosStore.getState().removePhotoLocationLocal(photoId);
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Remove failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  savePhotoRating: async (photoId, rating) => {
    set({ isSaving: true, saveError: null });

    try {
      const response = await api.updatePhotoRating(photoId, rating);

      if (response.success && response.data) {
        set({ isSaving: false });
        // Update photo locally instead of full refresh
        usePhotosStore.getState().updatePhotoRatingLocal([photoId], rating);
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Rating save failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  saveBatchPhotoRating: async (photoIds, rating) => {
    set({ isSaving: true, saveError: null });

    try {
      const response = await api.batchUpdateRating(photoIds, rating);

      if (response.success) {
        set({ isSaving: false });
        // Update photos locally instead of full refresh
        usePhotosStore.getState().updatePhotoRatingLocal(photoIds, rating);
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Batch rating save failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  deletePhoto: async (photoId) => {
    set({ isSaving: true, saveError: null });

    try {
      const response = await api.deletePhoto(photoId);

      if (response.success) {
        set({ isSaving: false });
        get().reset();
        // Remove photo from local state and clear selection
        usePhotosStore.getState().deletePhotoLocal(photoId);
        useSelectionStore.getState().clearSelection();
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Delete failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },

  batchDeletePhotos: async (photoIds) => {
    set({ isSaving: true, saveError: null });

    try {
      const response = await api.batchDeletePhotos(photoIds);

      if (response.success) {
        set({ isSaving: false });
        get().reset();
        usePhotosStore.getState().deletePhotosLocal(photoIds);
        useSelectionStore.getState().clearSelection();
        return true;
      } else {
        set({ isSaving: false, saveError: response.error || 'Batch delete failed' });
        return false;
      }
    } catch (error) {
      set({
        isSaving: false,
        saveError: error instanceof Error ? error.message : 'Unknown error',
      });
      return false;
    }
  },
}));