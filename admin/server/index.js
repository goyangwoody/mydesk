/**
 * Local Admin Server
 * Handles file I/O for photos.json and proxies Google Places API requests
 */

import express from 'express';
import cors from 'cors';
import { readFile, writeFile, rename, mkdir, copyFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');

// Load environment variables from root .env
dotenv.config({ path: path.join(ROOT_DIR, '.env') });

const DATA_DIR = path.join(ROOT_DIR, 'data');
const PHOTOS_PATH = path.join(DATA_DIR, 'photos.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

const app = express();
const PORT = process.env.ADMIN_PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files (images)
app.use('/images', express.static(path.join(PUBLIC_DIR, 'images')));

// ============================================
// Utility Functions
// ============================================

// Backup counter - creates backup every 100 saves
let saveCount = 0;
const BACKUP_INTERVAL = 100;

/**
 * Create backup of photos.json (called every BACKUP_INTERVAL saves)
 */
async function createBackup(force = false) {
  saveCount++;
  
  // Only backup every BACKUP_INTERVAL saves, unless forced
  if (!force && saveCount % BACKUP_INTERVAL !== 0) {
    return null;
  }
  
  if (!existsSync(BACKUPS_DIR)) {
    await mkdir(BACKUPS_DIR, { recursive: true });
  }
  
  const now = new Date();
  const timestamp = now.toISOString()
    .replace(/[:.]/g, '-')
    .replace('T', '_')
    .slice(0, 19);
  
  const backupPath = path.join(BACKUPS_DIR, `photos_${timestamp}.json`);
  await copyFile(PHOTOS_PATH, backupPath);
  
  console.log(`[Backup] Created: ${backupPath} (save #${saveCount})`);
  return backupPath;
}

/**
 * Read photos.json
 */
async function readPhotosData() {
  const content = await readFile(PHOTOS_PATH, 'utf-8');
  return JSON.parse(content);
}

/**
 * Atomic save: write to temp file, then rename
 */
async function savePhotosData(data) {
  const tempPath = `${PHOTOS_PATH}.tmp`;
  
  // Update metadata
  data.lastModified = new Date().toISOString();
  data.locatedCount = data.photos.filter(p => p.location !== null).length;
  data.totalCount = data.photos.length;
  
  // Write to temp file
  await writeFile(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  
  // Atomic rename
  await rename(tempPath, PHOTOS_PATH);
  
  console.log(`[Save] photos.json updated at ${data.lastModified}`);
}

/**
 * Round coordinates for privacy
 */
function roundCoordinate(value, decimals = 2) {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/**
 * Create API response wrapper
 */
function apiResponse(success, data = null, error = null) {
  return {
    success,
    data,
    error,
    timestamp: new Date().toISOString()
  };
}

// ============================================
// API Routes
// ============================================

/**
 * GET /api/photos
 * Returns all photos with optional filtering
 */
app.get('/api/photos', async (req, res) => {
  try {
    const data = await readPhotosData();
    const { unlocatedOnly, search, sortBy, limit } = req.query;
    
    let photos = [...data.photos];
    
    // Filter: unlocated only
    if (unlocatedOnly === 'true') {
      photos = photos.filter(p => p.location === null);
    }
    
    // Filter: search by id or tags
    if (search) {
      const query = search.toLowerCase();
      photos = photos.filter(p => 
        p.id.toLowerCase().includes(query) ||
        p.tags.some(t => t.toLowerCase().includes(query))
      );
    }
    
    // Sort
    switch (sortBy) {
      case 'date-newest':
        photos.sort((a, b) => 
          new Date(b.captureDate || 0) - new Date(a.captureDate || 0)
        );
        break;
      case 'date-oldest':
        photos.sort((a, b) => 
          new Date(a.captureDate || 0) - new Date(b.captureDate || 0)
        );
        break;
      case 'unlocated-first':
        photos.sort((a, b) => {
          if (a.location === null && b.location !== null) return -1;
          if (a.location !== null && b.location === null) return 1;
          return new Date(b.captureDate || 0) - new Date(a.captureDate || 0);
        });
        break;
      default:
        // Keep original order
        break;
    }
    
    // Limit results
    const totalFiltered = photos.length;
    if (limit) {
      const limitNum = parseInt(limit, 10);
      if (!isNaN(limitNum) && limitNum > 0) {
        photos = photos.slice(0, limitNum);
      }
    }
    
    res.json(apiResponse(true, {
      photos,
      meta: {
        total: data.totalCount,
        located: data.locatedCount,
        unlocated: data.totalCount - data.locatedCount,
        filtered: totalFiltered,
        returned: photos.length
      }
    }));
  } catch (error) {
    console.error('[Error] GET /api/photos:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * GET /api/photos/:id
 * Returns single photo by ID
 */
app.get('/api/photos/:id', async (req, res) => {
  try {
    const data = await readPhotosData();
    const photo = data.photos.find(p => p.id === req.params.id);
    
    if (!photo) {
      return res.status(404).json(apiResponse(false, null, 'Photo not found'));
    }
    
    res.json(apiResponse(true, photo));
  } catch (error) {
    console.error('[Error] GET /api/photos/:id:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * PUT /api/photos/batch/location
 * Update location for multiple photos
 * NOTE: This route MUST be defined before /api/photos/:id/location
 *       to prevent Express from matching "batch" as an :id parameter
 */
app.put('/api/photos/batch/location', async (req, res) => {
  try {
    const { photoIds, location } = req.body;
    
    if (!Array.isArray(photoIds) || photoIds.length === 0) {
      return res.status(400).json(apiResponse(false, null, 'photoIds array is required'));
    }
    
    if (!location || !location.city) {
      return res.status(400).json(apiResponse(false, null, 'City is required'));
    }
    
    // Create backup before modifying
    await createBackup();
    
    const data = await readPhotosData();
    const updatedIds = [];
    const notFoundIds = [];
    
    // Round publicPoint coordinates
    if (location.publicPoint) {
      location.publicPoint.lat = roundCoordinate(location.publicPoint.lat);
      location.publicPoint.lon = roundCoordinate(location.publicPoint.lon);
    }
    
    // Set updatedAt
    location.updatedAt = new Date().toISOString();
    
    // Update each photo
    for (const id of photoIds) {
      const photoIndex = data.photos.findIndex(p => p.id === id);
      
      if (photoIndex === -1) {
        notFoundIds.push(id);
        continue;
      }
      
      // Clone location for each photo (to allow future individual edits)
      data.photos[photoIndex].location = { ...location };
      updatedIds.push(id);
    }
    
    await savePhotosData(data);
    
    res.json(apiResponse(true, {
      updated: updatedIds,
      notFound: notFoundIds,
      totalUpdated: updatedIds.length
    }));
  } catch (error) {
    console.error('[Error] PUT /api/photos/batch/location:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * PUT /api/photos/:id/location
 * Update location for a single photo
 */
app.put('/api/photos/:id/location', async (req, res) => {
  try {
    const { id } = req.params;
    const { location } = req.body;
    
    // Validate required fields
    if (!location || !location.city) {
      return res.status(400).json(apiResponse(false, null, 'City is required'));
    }
    
    // Create backup before modifying
    await createBackup();
    
    const data = await readPhotosData();
    const photoIndex = data.photos.findIndex(p => p.id === id);
    
    if (photoIndex === -1) {
      return res.status(404).json(apiResponse(false, null, 'Photo not found'));
    }
    
    // Round publicPoint coordinates
    if (location.publicPoint) {
      location.publicPoint.lat = roundCoordinate(location.publicPoint.lat);
      location.publicPoint.lon = roundCoordinate(location.publicPoint.lon);
    }
    
    // Set updatedAt
    location.updatedAt = new Date().toISOString();
    
    // Update photo
    data.photos[photoIndex].location = location;
    
    await savePhotosData(data);
    
    res.json(apiResponse(true, data.photos[photoIndex]));
  } catch (error) {
    console.error('[Error] PUT /api/photos/:id/location:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * DELETE /api/photos/:id/location
 * Remove location from a photo
 */
app.delete('/api/photos/:id/location', async (req, res) => {
  try {
    const { id } = req.params;
    
    await createBackup();
    
    const data = await readPhotosData();
    const photoIndex = data.photos.findIndex(p => p.id === id);
    
    if (photoIndex === -1) {
      return res.status(404).json(apiResponse(false, null, 'Photo not found'));
    }
    
    data.photos[photoIndex].location = null;
    
    await savePhotosData(data);
    
    res.json(apiResponse(true, data.photos[photoIndex]));
  } catch (error) {
    console.error('[Error] DELETE /api/photos/:id/location:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * GET /api/stats
 * Returns statistics about photos
 */
app.get('/api/stats', async (req, res) => {
  try {
    const data = await readPhotosData();
    
    // Group by city
    const cityStats = {};
    data.photos.forEach(p => {
      if (p.location?.city) {
        const key = `${p.location.city.name}, ${p.location.city.country}`;
        cityStats[key] = (cityStats[key] || 0) + 1;
      }
    });
    
    res.json(apiResponse(true, {
      total: data.totalCount,
      located: data.locatedCount,
      unlocated: data.totalCount - data.locatedCount,
      lastModified: data.lastModified,
      byCities: cityStats
    }));
  } catch (error) {
    console.error('[Error] GET /api/stats:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

// ============================================
// Google Places API Proxy
// ============================================

const GOOGLE_API_KEY = process.env.GOOGLE_PLACES_API_KEY;

/**
 * GET /api/config/maps-key
 * Returns Google Maps API key for client-side map rendering
 */
app.get('/api/config/maps-key', (req, res) => {
  if (!GOOGLE_API_KEY || GOOGLE_API_KEY === 'your_api_key_here') {
    return res.status(500).json(apiResponse(false, null, 'Google API Key not configured'));
  }
  res.json(apiResponse(true, GOOGLE_API_KEY));
});

/**
 * POST /api/places/search
 * Proxy for Google Places Text Search (New)
 */
app.post('/api/places/search', async (req, res) => {
  try {
    if (!GOOGLE_API_KEY || GOOGLE_API_KEY === 'your_api_key_here') {
      return res.status(500).json(apiResponse(false, null, 'Google API Key not configured'));
    }
    
    const { query } = req.body;
    
    const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': GOOGLE_API_KEY,
        'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.types,places.addressComponents',
      },
      body: JSON.stringify({
        textQuery: query,
        maxResultCount: 20,
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'Places API error');
    }
    
    res.json(apiResponse(true, data));
  } catch (error) {
    console.error('[Error] POST /api/places/search:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

/**
 * GET /api/places/:placeId
 * Proxy for Google Place Details (New)
 */
app.get('/api/places/:placeId', async (req, res) => {
  try {
    if (!GOOGLE_API_KEY || GOOGLE_API_KEY === 'your_api_key_here') {
      return res.status(500).json(apiResponse(false, null, 'Google API Key not configured'));
    }
    
    const { placeId } = req.params;
    const { sessionToken } = req.query;
    
    // FieldMask is required for Places API (New)
    const fieldMask = [
      'id',
      'displayName',
      'location',
      'addressComponents',
      'types'
    ].join(',');
    
    let url = `https://places.googleapis.com/v1/places/${placeId}`;
    
    const headers = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': GOOGLE_API_KEY,
      'X-Goog-FieldMask': fieldMask,
    };
    
    // Include session token if provided
    if (sessionToken) {
      headers['X-Goog-SessionToken'] = sessionToken;
    }
    
    const response = await fetch(url, { headers });
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'Place Details API error');
    }
    
    res.json(apiResponse(true, data));
  } catch (error) {
    console.error('[Error] GET /api/places/:placeId:', error);
    res.status(500).json(apiResponse(false, null, error.message));
  }
});

// ============================================
// Start Server
// ============================================

app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║                 Local Admin Server                        ║
╠══════════════════════════════════════════════════════════╣
║  Server running at: http://localhost:${PORT}               ║
║  Photos data: ${PHOTOS_PATH.replace(ROOT_DIR, '.')}
║  Backups: ${BACKUPS_DIR.replace(ROOT_DIR, '.')}
╠══════════════════════════════════════════════════════════╣
║  API Endpoints:                                          ║
║  GET    /api/photos          - List all photos           ║
║  GET    /api/photos/:id      - Get single photo          ║
║  PUT    /api/photos/:id/location - Update location       ║
║  PUT    /api/photos/batch/location - Batch update        ║
║  DELETE /api/photos/:id/location - Remove location       ║
║  GET    /api/stats           - Get statistics            ║
║  POST   /api/places/search   - Places text search        ║
║  GET    /api/places/:placeId - Place details             ║
╚══════════════════════════════════════════════════════════╝
  `);
  
  // Check if API key is configured
  if (!GOOGLE_API_KEY || GOOGLE_API_KEY === 'your_api_key_here') {
    console.warn('⚠️  Warning: GOOGLE_PLACES_API_KEY not configured in .env');
    console.warn('   Places API features will not work.');
    console.warn('   Copy .env.example to .env and add your API key.\n');
  }
});
