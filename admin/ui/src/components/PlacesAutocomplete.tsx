/**
 * Places Search Input Component
 * Searches Google Places and handles selection
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { searchPlaces } from '../api';
import { parseCityFromSearchResult } from '../utils/locationParser';
import type { PlaceSearchResult, City, NearbyPlace, GeoPoint } from '../types';

// ============================================
// Types
// ============================================

interface PlacesAutocompleteProps {
  label: string;
  placeholder?: string;
  searchTypes?: string[];
  value: City | NearbyPlace | null;
  onSelect: (
    place: City | NearbyPlace,
    coordinates: GeoPoint,
    isCity: boolean
  ) => void;
  onClear: () => void;
  disabled?: boolean;
}

// ============================================
// Component
// ============================================

export function PlacesAutocomplete({
  label,
  placeholder = '장소 검색...',
  searchTypes,
  value,
  onSelect,
  onClear,
  disabled = false,
}: PlacesAutocompleteProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSearchResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();
  
  // Reset query when value changes externally
  useEffect(() => {
    if (value) {
      setQuery(value.name);
    } else {
      setQuery('');
    }
  }, [value]);
  
  // Debounced search
  const debouncedSearch = useCallback(async (input: string) => {
    if (input.length < 2) {
      setSuggestions([]);
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await searchPlaces(input, searchTypes);
      
      if (response.success && response.data) {
        setSuggestions(response.data.places || []);
        setIsOpen(true);
      } else {
        setError(response.error || 'Search failed');
        setSuggestions([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      setSuggestions([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchTypes]);
  
  // Handle input change
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target.value;
    setQuery(input);
    
    // Clear previous timeout
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    
    // Debounce search (300ms)
    debounceRef.current = setTimeout(() => {
      debouncedSearch(input);
    }, 300);
  };
  
  // Handle suggestion selection
  const handleSelect = (place: PlaceSearchResult) => {
    const displayName = place.displayName.text;
    const coordinates: GeoPoint = {
      lat: place.location.latitude,
      lon: place.location.longitude,
    };
    
    // Check if this is a city-type place (includes 'country' for city-states like Singapore, Monaco)
    const cityTypes = ['locality', 'administrative_area_level_1', 'administrative_area_level_2', 'postal_town', 'sublocality_level_1', 'country'];
    const isCity = place.types.some(t => cityTypes.includes(t));
    
    if (isCity) {
      const city = parseCityFromSearchResult(place);
      if (city) {
        onSelect(city, coordinates, true);
        setQuery(city.name);
      }
    } else {
      // It's a nearby place (POI, landmark, etc.)
      const nearby: NearbyPlace = {
        name: displayName,
        placeId: place.id,
      };
      onSelect(nearby, coordinates, false);
      setQuery(nearby.name);
    }
    
    setSuggestions([]);
    setIsOpen(false);
  };
  
  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || suggestions.length === 0) return;
    
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev < suggestions.length - 1 ? prev + 1 : 0
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex(prev => 
          prev > 0 ? prev - 1 : suggestions.length - 1
        );
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0) {
          handleSelect(suggestions[highlightedIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setHighlightedIndex(-1);
        break;
    }
  };
  
  // Handle clear
  const handleClear = () => {
    setQuery('');
    setSuggestions([]);
    setIsOpen(false);
    onClear();
  };
  
  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  return (
    <div className="relative">
      <label className="block text-sm font-medium mb-1 text-[var(--color-text-muted)]">
        {label}
      </label>
      
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          disabled={disabled}
          className="input-field pr-16"
        />
        
        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute right-10 top-1/2 -translate-y-1/2">
            <span className="spinner w-4 h-4 text-primary-500" />
          </div>
        )}
        
        {/* Clear button */}
        {value && (
          <button
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
          >
            ✕
          </button>
        )}
      </div>
      
      {/* Error message */}
      {error && (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      )}
      
      {/* Dropdown */}
      {isOpen && suggestions.length > 0 && (
        <div ref={dropdownRef} className="autocomplete-dropdown max-h-80 overflow-y-auto">
          {suggestions.map((place, index) => {
            const mainText = place.displayName.text;
            const secondaryText = place.formattedAddress;
            
            return (
              <div
                key={place.id}
                onClick={() => handleSelect(place)}
                className={`autocomplete-item ${index === highlightedIndex ? 'highlighted' : ''}`}
              >
                <div className="font-medium">{mainText}</div>
                {secondaryText && (
                  <div className="text-sm text-[var(--color-text-muted)]">{secondaryText}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
      
      {/* Selected value display */}
      {value && 'country' in value && (
        <div className="mt-1 text-xs text-[var(--color-text-muted)]">
          {value.region && `${value.region}, `}{value.country}
        </div>
      )}
    </div>
  );
}
