/**
 * API Client for Admin Server
 */

import type {
  ApiResponse,
  PhotosResponse,
  Photo,
  Location,
  BatchUpdateResponse,
  StatsResponse,
  AutocompleteResponse,
  PlaceDetails,
  SortOption,
} from './types';

const API_BASE = '/api';

/**
 * Generic fetch wrapper with error handling
 */
async function fetchApi<T>(
  url: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_BASE}${url}`, {
      headers: {
        'Content-Type': 'application/json',
      },
      ...options,
    });

    const data = await response.json();
    return data;
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    };
  }
}

// ============================================
// Photos API
// ============================================

export async function fetchPhotos(params?: {
  unlocatedOnly?: boolean;
  search?: string;
  sortBy?: SortOption;
}): Promise<ApiResponse<PhotosResponse>> {
  const searchParams = new URLSearchParams();
  
  if (params?.unlocatedOnly) {
    searchParams.set('unlocatedOnly', 'true');
  }
  if (params?.search) {
    searchParams.set('search', params.search);
  }
  if (params?.sortBy) {
    searchParams.set('sortBy', params.sortBy);
  }

  const query = searchParams.toString();
  return fetchApi<PhotosResponse>(`/photos${query ? `?${query}` : ''}`);
}

export async function fetchPhoto(id: string): Promise<ApiResponse<Photo>> {
  return fetchApi<Photo>(`/photos/${id}`);
}

export async function updatePhotoLocation(
  id: string,
  location: Location
): Promise<ApiResponse<Photo>> {
  return fetchApi<Photo>(`/photos/${id}/location`, {
    method: 'PUT',
    body: JSON.stringify({ location }),
  });
}

export async function batchUpdateLocation(
  photoIds: string[],
  location: Location
): Promise<ApiResponse<BatchUpdateResponse>> {
  return fetchApi<BatchUpdateResponse>('/photos/batch/location', {
    method: 'PUT',
    body: JSON.stringify({ photoIds, location }),
  });
}

export async function removePhotoLocation(
  id: string
): Promise<ApiResponse<Photo>> {
  return fetchApi<Photo>(`/photos/${id}/location`, {
    method: 'DELETE',
  });
}

export async function fetchStats(): Promise<ApiResponse<StatsResponse>> {
  return fetchApi<StatsResponse>('/stats');
}

// ============================================
// Google Places API (via proxy)
// ============================================

export async function searchPlaces(
  input: string,
  sessionToken: string,
  types?: string[]
): Promise<ApiResponse<AutocompleteResponse>> {
  return fetchApi<AutocompleteResponse>('/places/autocomplete', {
    method: 'POST',
    body: JSON.stringify({
      input,
      sessionToken,
      types,
    }),
  });
}

export async function getPlaceDetails(
  placeId: string,
  sessionToken?: string
): Promise<ApiResponse<PlaceDetails>> {
  const params = sessionToken ? `?sessionToken=${sessionToken}` : '';
  return fetchApi<PlaceDetails>(`/places/${placeId}${params}`);
}
