/**
 * Session token management for Google Places API
 * Session tokens group autocomplete + place details requests for billing
 */

import { v4 as uuidv4 } from 'uuid';

let currentSessionToken: string | null = null;

/**
 * Get or create a session token
 * A new token should be generated when:
 * - Starting a new search session
 * - After completing a place selection (place details fetched)
 */
export function getSessionToken(): string {
  if (!currentSessionToken) {
    currentSessionToken = uuidv4();
  }
  return currentSessionToken;
}

/**
 * Reset session token (call after place details are fetched)
 */
export function resetSessionToken(): void {
  currentSessionToken = null;
}

/**
 * Create a new session token explicitly
 */
export function createNewSessionToken(): string {
  currentSessionToken = uuidv4();
  return currentSessionToken;
}
