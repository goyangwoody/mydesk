/**
 * Gallery Type Definitions
 */

// ============================================
// Location Types
// ============================================

export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface City {
  name: string;
  region?: string;
  country: string;
  placeId: string;
}

export interface NearbyPlace {
  name: string;
  placeId: string;
}

export interface Location {
  city: City;
  nearby?: NearbyPlace;
  publicPoint: GeoPoint;
  updatedAt: string;
}

// ============================================
// EXIF Types
// ============================================

export interface EXIF {
  camera?: string;        // 정규화된 카메라명 (예: "Sony A7C")
  lens?: string;          // 렌즈명
  aperture?: string;      // 조리개 (예: "f/2.8")
  shutterSpeed?: string;  // 셔터스피드 (예: "1/250")
  iso?: number;           // ISO 값
  focalLength?: string;   // 초점거리 (예: "35mm")
}

// ============================================
// Photo Types
// ============================================

export interface PhotoAssets {
  thumb: string;       // ~400px
  small: string;       // ~800px
  medium: string;      // ~1600px
  large: string;       // ~2400px
  webOriginal: string; // ~3200px
  placeholder: string; // blur placeholder (base64)
}

export interface Photo {
  id: string;
  captureDate: string;
  tags: string[];
  location: Location | null;
  assets: PhotoAssets;
  exif?: EXIF;
  originalFilename?: string;
  width?: number;   // 원본 이미지 너비
  height?: number;  // 원본 이미지 높이
}

// ============================================
// Manifest Types
// ============================================

export interface PhotosManifest {
  version: string;
  lastModified: string;
  totalCount: number;
  locatedCount: number;
  photos: Photo[];
}

// ============================================
// Filter/Sort Types
// ============================================

export type SortOption = 'date-newest' | 'date-oldest';

export interface FilterState {
  dateRange?: {
    start: string;
    end: string;
  };
  tags: string[];
  city?: string;
  searchQuery: string;
  sortBy: SortOption;
}

// ============================================
// UI State Types
// ============================================

export type ViewMode = 'grid' | 'map' | 'calendar';

export interface GalleryState {
  photos: Photo[];
  isLoading: boolean;
  error: string | null;
  filters: FilterState;
  viewMode: ViewMode;
  selectedPhotoId: string | null;
}
