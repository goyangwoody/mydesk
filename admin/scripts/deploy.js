#!/usr/bin/env node

/**
 * deploy.js — Cloudflare Pages + R2 배포 스크립트
 *
 * 1. photos.json에서 rating >= 3인 사진만 필터링
 * 2. 필터링된 photos.json을 gallery/public/photos.json에 저장
 * 3. 해당 이미지를 Cloudflare R2에 업로드 (변경분만)
 *
 * Usage:
 *   node admin/scripts/deploy.js              # photos.json 생성 + R2 업로드
 *   node admin/scripts/deploy.js --json-only  # photos.json만 생성 (업로드 스킵)
 *   node admin/scripts/deploy.js --force      # 모든 이미지 강제 재업로드
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

// ── Config ──────────────────────────────────────
const R2_BUCKET = 'mydesk-photos';
const MIN_RATING = 3;
const IMAGE_SIZES = ['small', 'medium', 'large', 'xl'];
const IMAGES_BASE = path.join(ROOT, 'public', 'images');
const PHOTOS_JSON = path.join(ROOT, 'data', 'photos.json');
const OUTPUT_JSON = path.join(ROOT, 'gallery', 'public', 'photos.json');
const MANIFEST_FILE = path.join(ROOT, 'gallery', 'public', 'upload-manifest.json');

// ── Args ────────────────────────────────────────
const args = process.argv.slice(2);
const jsonOnly = args.includes('--json-only');
const forceUpload = args.includes('--force');

// ── Helpers ─────────────────────────────────────
function log(msg) {
  console.log(`[deploy] ${msg}`);
}

function logProgress(current, total, label) {
  if (current % 50 === 0 || current === total) {
    console.log(`  ${label}: ${current}/${total}`);
  }
}

// ── Step 1: Filter photos.json ──────────────────
log('Reading photos.json...');
const raw = JSON.parse(fs.readFileSync(PHOTOS_JSON, 'utf-8'));
const allPhotos = raw.photos;

const filtered = allPhotos.filter((p) => p.rating && p.rating >= MIN_RATING);

log(`Filtered ${filtered.length} photos (rating >= ${MIN_RATING}) from ${allPhotos.length} total`);

// Remove fields not needed for production (original file paths, etc.)
const cleanedPhotos = filtered.map((photo) => {
  const { assets, ...rest } = photo;
  // Remove webOriginal (원본은 업로드 안 함), keep the rest
  const { webOriginal, ...prodAssets } = assets;
  return {
    ...rest,
    assets: prodAssets,
  };
});

// Build output manifest
const output = {
  version: raw.version,
  lastModified: new Date().toISOString(),
  totalCount: cleanedPhotos.length,
  locatedCount: cleanedPhotos.filter((p) => p.location?.city).length,
  photos: cleanedPhotos,
};

// Ensure output directory exists
fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
fs.writeFileSync(OUTPUT_JSON, JSON.stringify(output, null, 2));

const sizeMB = (fs.statSync(OUTPUT_JSON).size / 1024 / 1024).toFixed(2);
log(`Wrote ${OUTPUT_JSON} (${sizeMB} MB, ${cleanedPhotos.length} photos)`);

if (jsonOnly) {
  log('--json-only flag set, skipping R2 upload');
  process.exit(0);
}

// ── Step 2: Upload images to R2 ─────────────────
log('Starting R2 upload...');

// Check wrangler is available
try {
  execSync('npx wrangler --version', { stdio: 'pipe' });
} catch {
  console.error('[deploy] ERROR: wrangler not found. Install with: npm install -g wrangler');
  process.exit(1);
}

// Load previous upload manifest (to skip already-uploaded files)
let previouslyUploaded = new Set();
if (!forceUpload && fs.existsSync(MANIFEST_FILE)) {
  try {
    const prev = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf-8'));
    previouslyUploaded = new Set(prev.uploadedKeys || []);
    log(`Found previous manifest with ${previouslyUploaded.size} uploaded files`);
  } catch {
    // ignore
  }
}

const uploadedKeys = new Set(previouslyUploaded);
let uploadCount = 0;
let skipCount = 0;
let errorCount = 0;

const photoIds = cleanedPhotos.map((p) => p.id);
const totalFiles = photoIds.length * IMAGE_SIZES.length;

log(`Uploading ${totalFiles} files (${photoIds.length} photos × ${IMAGE_SIZES.length} sizes)...`);

for (const id of photoIds) {
  for (const size of IMAGE_SIZES) {
    const filename = `${id}.webp`;
    const r2Key = `v20260208/${size}/${filename}`;
    const localPath = path.join(IMAGES_BASE, 'v20260208', size, filename);

    // Skip if already uploaded
    if (previouslyUploaded.has(r2Key)) {
      skipCount++;
      logProgress(uploadCount + skipCount, totalFiles, 'Progress');
      continue;
    }

    // Check file exists
    if (!fs.existsSync(localPath)) {
      console.warn(`  [WARN] Missing: ${localPath}`);
      errorCount++;
      continue;
    }

    try {
      execSync(
        `npx wrangler r2 object put "${R2_BUCKET}/${r2Key}" --file="${localPath}" --content-type="image/webp"`,
        { stdio: 'pipe' },
      );
      uploadedKeys.add(r2Key);
      uploadCount++;
    } catch (err) {
      console.error(`  [ERROR] Failed to upload ${r2Key}: ${err.message}`);
      errorCount++;
    }

    logProgress(uploadCount + skipCount, totalFiles, 'Progress');
  }
}

// Save upload manifest for incremental uploads
const manifest = {
  lastUpload: new Date().toISOString(),
  uploadedKeys: [...uploadedKeys],
};
fs.writeFileSync(MANIFEST_FILE, JSON.stringify(manifest));

log('─────────────────────────────────');
log(`Upload complete!`);
log(`  Uploaded:  ${uploadCount}`);
log(`  Skipped:   ${skipCount} (already in R2)`);
log(`  Errors:    ${errorCount}`);
log(`  Total:     ${uploadedKeys.size} files in R2`);
log('─────────────────────────────────');
log('');
log('Next steps:');
log('  cd gallery && npm run build && npx wrangler pages deploy dist --project-name=mydesk');
