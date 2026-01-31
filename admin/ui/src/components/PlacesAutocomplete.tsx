/**
 * Places Autocomplete Input Component
 * Searches Google Places and handles selection
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { searchPlaces, getPlaceDetails } from '../api';
import { getSessionToken, resetSessionToken, createNewSessionToken } from '../utils/sessionToken';
import { parseCityFromPlace, extractCoordinates } from '../utils/locationParser';
import type { PlacePrediction, City, NearbyPlace, GeoPoint } from '../types';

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
  const [suggestions, setSuggestions] = useState<PlacePrediction[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<NodeJS.Timeout>();
  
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
      const sessionToken = getSessionToken();
      const response = await searchPlaces(input, sessionToken, searchTypes);
      
      if (response.success && response.data) {
        setSuggestions(response.data.suggestions || []);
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
  const handleSelect = async (suggestion: PlacePrediction) => {
    const placeId = suggestion.placePrediction.placeId;
    const displayName = suggestion.placePrediction.structuredFormat?.mainText?.text 
      || suggestion.placePrediction.text.text;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const sessionToken = getSessionToken();
      const response = await getPlaceDetails(placeId, sessionToken);
      
      // Reset session token after place details (billing optimization)
      resetSessionToken();
      
      if (response.success && response.data) {
        const place = response.data;
        const coordinates = extractCoordinates(place);
        
        // Check if this is a city-type place
        const cityTypes = ['locality', 'administrative_area_level_2', 'postal_town'];
        const isCity = place.types.some(t => cityTypes.includes(t));
        
        if (isCity) {
          const city = parseCityFromPlace(place);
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
      } else {
        setError(response.error || 'Failed to get place details');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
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
    // Start new session for next search
    createNewSessionToken();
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
        <div ref={dropdownRef} className="autocomplete-dropdown max-h-64 overflow-auto">
          {suggestions.map((suggestion, index) => {
            const mainText = suggestion.placePrediction.structuredFormat?.mainText?.text 
              || suggestion.placePrediction.text.text;
            const secondaryText = suggestion.placePrediction.structuredFormat?.secondaryText?.text;
            
            return (
              <div
                key={suggestion.placePrediction.placeId}
                onClick={() => handleSelect(suggestion)}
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
