/**
 * Photo & Location Type Definitions for Admin UI
 */

// ============================================
// Location Types
// ============================================

export interface City {
  name: string;
  region: string;
  country: string;
  placeId: string;
}

export interface NearbyPlace {
  name: string;
  placeId: string;
}

export interface GeoPoint {
  lat: number;
  lon: number;
}

export type LocationSource =
  | 'exif'
  | 'manual_places'
  | 'manual_text'
  | 'inherited';

export interface Location {
  city: City;
  nearby?: NearbyPlace;
  publicPoint: GeoPoint;
  source: LocationSource;
  updatedAt: string;
}

// ============================================
// Photo Types
// ============================================

export interface PhotoAssets {
  thumb: string;
  small: string;
  medium: string;
  large: string;
  webOriginal: string;
  placeholder: string;
}

export interface Photo {
  id: string;
  captureDate: string | null;
  tags: string[];
  location: Location | null;
  assets: PhotoAssets;
  originalFilename?: string;
  exif?: {
    camera?: string;
    lens?: string;
    focalLength?: string;
    aperture?: string;
    shutterSpeed?: string;
    iso?: number;
  };
  rating?: number;
}

export interface PhotosData {
  version: string;
  lastModified: string;
  totalCount: number;
  locatedCount: number;
  photos: Photo[];
}

// ============================================
// API Types
// ============================================

export interface ApiResponse<T = void> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: string;
}

export interface PhotosMeta {
  total: number;
  located: number;
  unlocated: number;
  filtered: number;
  returned: number;
}

export interface PhotosResponse {
  photos: Photo[];
  meta: PhotosMeta;
}

export interface BatchUpdateResponse {
  updated: string[];
  notFound: string[];
  totalUpdated: number;
}

export interface BatchUpdateRatingResponse {
  updated: string[];
  notFound: string[];
  totalUpdated: number;
}

export interface StatsResponse {
  total: number;
  located: number;
  unlocated: number;
  lastModified: string;
  byCities: Record<string, number>;
}

// ============================================
// Google Places Types
// ============================================

export interface PlaceSearchResult {
  id: string;
  displayName: {
    text: string;
    languageCode: string;
  };
  formattedAddress?: string;
  location: {
    latitude: number;
    longitude: number;
  };
  addressComponents?: AddressComponent[];
  types: string[];
}

export interface TextSearchResponse {
  places: PlaceSearchResult[];
}

export interface AddressComponent {
  longText: string;
  shortText: string;
  types: string[];
  languageCode: string;
}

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

export type SortOption =
  | 'date-newest'
  | 'date-oldest'
  | 'unlocated-first'
  | 'id';

export interface FilterOptions {
  showOnlyUnlocated: boolean;
  searchQuery: string;
  sortBy: SortOption;
}

export type CoordinateStrategy = 'auto' | 'city' | 'nearby';

export interface EditingLocation {
  city: City | null;
  cityCoordinates: GeoPoint | null;
  nearby: NearbyPlace | null;
  nearbyCoordinates: GeoPoint | null;
  coordinateStrategy: CoordinateStrategy;
}
