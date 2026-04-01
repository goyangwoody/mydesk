/**
 * Location parsing utilities
 * Extracts city/region/country from Google Places addressComponents
 */

import type { AddressComponent, City, GeoPoint, PlaceDetails, PlaceSearchResult } from '../types';

/**
 * Address component type priorities for city extraction
 */
const CITY_TYPES = [
  'locality',                    // Most common city type
  'administrative_area_level_2', // Some countries use this
  'postal_town',                 // UK specific
  'sublocality_level_1',         // Some Asian cities
  'country',                     // City-states (Singapore, Monaco, Vatican City)
];

const REGION_TYPES = [
  'administrative_area_level_1', // State/Province/Region
];

const COUNTRY_TYPES = [
  'country',
];

/**
 * Find address component by type priority
 */
function findComponent(
  components: AddressComponent[],
  typePriorities: string[]
): AddressComponent | undefined {
  for (const type of typePriorities) {
    const found = components.find(c => c.types.includes(type));
    if (found) return found;
  }
  return undefined;
}

/**
 * Parse Place Details into City object
 */
export function parseCityFromPlace(place: PlaceDetails): City | null {
  const { addressComponents, displayName, id } = place;
  
  if (!addressComponents || addressComponents.length === 0) {
    // Fallback to display name if no address components
    return {
      name: displayName.text,
      region: '',
      country: '',
      placeId: id,
    };
  }

  const cityComponent = findComponent(addressComponents, CITY_TYPES);
  const regionComponent = findComponent(addressComponents, REGION_TYPES);
  const countryComponent = findComponent(addressComponents, COUNTRY_TYPES);

  // City name: prefer locality, fallback to display name
  const cityName = cityComponent?.longText || displayName.text;
  
  // Region: use long text for full name
  const region = regionComponent?.longText || '';
  
  // Country: use short text for ISO code (e.g., "KR" instead of "South Korea")
  const country = countryComponent?.shortText || '';

  return {
    name: cityName,
    region,
    country,
    placeId: id,
  };
}

/**
 * Parse Text Search result into City object
 */
export function parseCityFromSearchResult(place: PlaceSearchResult): City | null {
  const { addressComponents, displayName, id } = place;
  
  if (!addressComponents || addressComponents.length === 0) {
    // Fallback to display name if no address components
    return {
      name: displayName.text,
      region: '',
      country: '',
      placeId: id,
    };
  }

  const cityComponent = findComponent(addressComponents, CITY_TYPES);
  const regionComponent = findComponent(addressComponents, REGION_TYPES);
  const countryComponent = findComponent(addressComponents, COUNTRY_TYPES);

  // City name: prefer locality, fallback to display name
  const cityName = cityComponent?.longText || displayName.text;
  
  // Region: use long text for full name
  const region = regionComponent?.longText || '';
  
  // Country: use short text for ISO code (e.g., "KR" instead of "South Korea")
  const country = countryComponent?.shortText || '';

  return {
    name: cityName,
    region,
    country,
    placeId: id,
  };
}

/**
 * Extract coordinates from Place Details
 */
export function extractCoordinates(place: PlaceDetails): GeoPoint {
  return {
    lat: place.location.latitude,
    lon: place.location.longitude,
  };
}

/**
 * Round coordinates for privacy (default 2 decimal places = ~1km precision)
 */
export function roundCoordinates(point: GeoPoint, decimals: number = 2): GeoPoint {
  const factor = Math.pow(10, decimals);
  return {
    lat: Math.round(point.lat * factor) / factor,
    lon: Math.round(point.lon * factor) / factor,
  };
}

/**
 * Determine public point based on strategy
 * - If nearby exists and strategy is 'auto' or 'nearby': use nearby coordinates
 * - Otherwise: use city coordinates
 */
export function calculatePublicPoint(
  cityCoords: GeoPoint | null,
  nearbyCoords: GeoPoint | null,
  strategy: 'auto' | 'city' | 'nearby'
): GeoPoint | null {
  let basePoint: GeoPoint | null = null;

  switch (strategy) {
    case 'nearby':
      basePoint = nearbyCoords || cityCoords;
      break;
    case 'city':
      basePoint = cityCoords;
      break;
    case 'auto':
    default:
      // Auto: prefer nearby if available
      basePoint = nearbyCoords || cityCoords;
      break;
  }

  if (!basePoint) return null;

  return roundCoordinates(basePoint);
}

/**
 * Format location for display
 */
export function formatLocationDisplay(city: City, nearby?: { name: string }): string {
  const parts: string[] = [];
  
  if (nearby?.name) {
    parts.push(nearby.name);
  }
  
  if (city.name) {
    parts.push(city.name);
  }
  
  if (city.country) {
    parts.push(city.country);
  }
  
  return parts.join(', ');
}

/**
 * Check if place types indicate it's a city-level place
 */
export function isCityType(types: string[]): boolean {
  const cityIndicators = [
    'locality',
    'administrative_area_level_2',
    'administrative_area_level_3',
    'postal_town',
    'sublocality',
  ];
  
  return types.some(t => cityIndicators.includes(t));
}

/**
 * Check if place types indicate it's a point of interest
 */
export function isPointOfInterest(types: string[]): boolean {
  const poiIndicators = [
    'tourist_attraction',
    'point_of_interest',
    'natural_feature',
    'landmark',
    'park',
    'establishment',
  ];
  
  return types.some(t => poiIndicators.includes(t));
}
