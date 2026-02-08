/**
 * Photo & Location Type Definitions
 * Shared between Admin Server and Admin UI
 */

// ============================================
// Location Types
// ============================================

/**
 * City information extracted from Google Places
 */
export interface City {
  /** Display name of the city (e.g., "Seogwipo") */
  name: string;
  /** Region/State/Province (e.g., "Jeju") */
  region: string;
  /** ISO 3166-1 alpha-2 country code (e.g., "KR") */
  country: string;
  /** Google Place ID for future reference */
  placeId: string;
}

/**
 * Nearby place information (optional)
 */
export interface NearbyPlace {
  /** Display name (e.g., "Oedolgae Rock") */
  name: string;
  /** Google Place ID */
  placeId: string;
}

/**
 * Geographic point with rounded coordinates
 * Precision: 2-3 decimal places for privacy
 */
export interface GeoPoint {
  lat: number;
  lon: number;
}

/**
 * Location data source types
 */
export type LocationSource = 
  | 'exif'           // Extracted from EXIF GPS data
  | 'manual_places'  // Manually set via Places API
  | 'manual_text'    // Manually entered as text (fallback)
  | 'inherited';     // Copied from another photo

/**
 * Complete location object
 */
export interface Location {
  /** City info (required) */
  city: City;
  /** Nearby landmark/place (optional) */
  nearby?: NearbyPlace;
  /** Rounded coordinates for map display */
  publicPoint: GeoPoint;
  /** How this location was determined */
  source: LocationSource;
  /** Last update timestamp (ISO 8601) */
  updatedAt: string;
}

// ============================================
// Asset Types
// ============================================

/**
 * Photo asset paths for different sizes
 */
export interface PhotoAssets {
  /** (삭제됨, 호환성용) Tiny thumbnail */
  thumb?: string;
  /** Small (512px) - 그리드 1x, 모바일 */
  small: string;
  /** Medium (1024px) - 그리드 2x, 디테일 1x */
  medium: string;
  /** Large (1600px) - 디테일 2x */
  large: string;
  /** XL (2400px) - 레티나 디테일 */
  xl?: string;
  /** Web original (비공개) */
  webOriginal: string;
  /** Blurhash or tiny base64 placeholder */
  placeholder: string;
}

// ============================================
// Photo Types
// ============================================

/**
 * Photo metadata
 */
export interface Photo {
  /** Unique identifier (file-based slug) */
  id: string;
  /** Capture date (ISO 8601) or null if unknown */
  captureDate: string | null;
  /** Tags for categorization */
  tags: string[];
  /** Location data (null if not yet assigned) */
  location: Location | null;
  /** Asset paths for different sizes */
  assets: PhotoAssets;
  /** Original filename for reference */
  originalFilename?: string;
  /** EXIF metadata summary (optional) */
  exif?: {
    camera?: string;
    lens?: string;
    focalLength?: string;
    aperture?: string;
    shutterSpeed?: string;
    iso?: number;
  };
}

// ============================================
// Photos JSON Structure
// ============================================

/**
 * Root structure of photos.json
 */
export interface PhotosData {
  /** Schema version for migrations */
  version: string;
  /** Last modification timestamp */
  lastModified: string;
  /** Total photo count */
  totalCount: number;
  /** Photos with location assigned */
  locatedCount: number;
  /** Array of all photos */
  photos: Photo[];
}

// ============================================
// API Request/Response Types
// ============================================

/**
 * Update location request
 */
export interface UpdateLocationRequest {
  photoId: string;
  location: Location;
}

/**
 * Batch update request
 */
export interface BatchUpdateRequest {
  photoIds: string[];
  location: Location;
}

/**
 * API response wrapper
 */
export interface ApiResponse<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

// ============================================
// Google Places Types (subset we use)
// ============================================

/**
 * Address component from Places API
 */
export interface AddressComponent {
  longText: string;
  shortText: string;
  types: string[];
  languageCode: string;
}

/**
 * Place details we extract
 */
export interface PlaceDetails {
  id: string;
  displayName: {
    text: string;
    languageCode: string;
  };
  location: {
    latitude: number;
    longitude: number;
  };
  addressComponents: AddressComponent[];
  types: string[];
}

// ============================================
// UI State Types
// ============================================

/**
 * Sort options for photo list
 */
export type SortOption = 
  | 'date-newest'
  | 'date-oldest'
  | 'unlocated-first'
  | 'id';

/**
 * Filter options
 */
export interface FilterOptions {
  showOnlyUnlocated: boolean;
  searchQuery: string;
  dateRange?: {
    start: string;
    end: string;
  };
}

/**
 * Selection state
 */
export interface SelectionState {
  selectedIds: Set<string>;
  lastSelectedId: string | null;
  isMultiSelect: boolean;
}
