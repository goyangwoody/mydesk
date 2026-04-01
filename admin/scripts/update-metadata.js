/**
 * Update Photos Metadata Script
 * 기존 photos.json의 사진들에 width/height/exif 정보 추가
 * 
 * 사용법: npm run update-meta
 */

import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import exifr from 'exifr';
import sharp from 'sharp';
import { extractColorInfo } from './color-extractor.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PHOTOS_PATH = path.join(DATA_DIR, 'photos.json');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

// ============================================
// Camera Name Normalization (scan-photos.js와 동일)
// ============================================

const CAMERA_NORMALIZATION = {
  'ILCE-7C': 'Sony A7C',
  'ILCE-7M3': 'Sony A7 III',
  'ILCE-7M4': 'Sony A7 IV',
  'ILCE-7RM3': 'Sony A7R III',
  'ILCE-7RM4': 'Sony A7R IV',
  'ILCE-7RM5': 'Sony A7R V',
  'ILCE-7SM3': 'Sony A7S III',
  'ILCE-9': 'Sony A9',
  'ILCE-6000': 'Sony A6000',
  'ILCE-6400': 'Sony A6400',
  'ILCE-6600': 'Sony A6600',
  'ZV-E10': 'Sony ZV-E10',
  'Canon EOS R5': 'Canon EOS R5',
  'Canon EOS R6': 'Canon EOS R6',
  'NIKON Z 6': 'Nikon Z6',
  'NIKON Z 7': 'Nikon Z7',
  'X-T5': 'Fujifilm X-T5',
  'X-T4': 'Fujifilm X-T4',
  'X100V': 'Fujifilm X100V',
};

function normalizeCameraModel(make, model) {
  if (!model) return null;
  if (CAMERA_NORMALIZATION[model]) return CAMERA_NORMALIZATION[model];

  let normalized = model;
  const makeUpper = (make || '').toUpperCase();
  if (makeUpper && normalized.toUpperCase().startsWith(makeUpper)) {
    normalized = normalized.substring(makeUpper.length).trim();
  }

  const makeNormalized = {
    'SONY': 'Sony',
    'CANON': 'Canon',
    'NIKON CORPORATION': 'Nikon',
    'NIKON': 'Nikon',
    'FUJIFILM': 'Fujifilm',
    'APPLE': 'Apple',
  }[makeUpper] || make;

  if (makeNormalized && !normalized.toLowerCase().includes(makeNormalized.toLowerCase())) {
    return `${makeNormalized} ${normalized}`;
  }
  return normalized;
}

function formatShutterSpeed(exposureTime) {
  if (!exposureTime) return null;
  if (exposureTime >= 1) return `${exposureTime}s`;
  return `1/${Math.round(1 / exposureTime)}`;
}

function formatAperture(fNumber) {
  if (!fNumber) return null;
  return `f/${fNumber}`;
}

function formatFocalLength(focalLength) {
  if (!focalLength) return null;
  return `${Math.round(focalLength)}mm`;
}

async function extractExif(filePath) {
  try {
    const exif = await exifr.parse(filePath, {
      pick: ['Make', 'Model', 'LensModel', 'FNumber', 'ExposureTime', 'ISO', 'ISOSpeedRatings', 'FocalLength', 'DateTimeOriginal', 'CreateDate']
    });

    if (!exif) return { exif: null, captureDate: null };

    const exifData = {
      camera: normalizeCameraModel(exif.Make, exif.Model),
      lens: exif.LensModel || null,
      aperture: formatAperture(exif.FNumber),
      shutterSpeed: formatShutterSpeed(exif.ExposureTime),
      iso: exif.ISO || exif.ISOSpeedRatings || null,
      focalLength: formatFocalLength(exif.FocalLength),
    };

    Object.keys(exifData).forEach(key => {
      if (exifData[key] === null) delete exifData[key];
    });

    const captureDate = exif.DateTimeOriginal || exif.CreateDate;
    const captureDateISO = captureDate ? new Date(captureDate).toISOString() : null;

    return {
      exif: Object.keys(exifData).length > 0 ? exifData : null,
      captureDate: captureDateISO
    };
  } catch {
    return { exif: null, captureDate: null };
  }
}

// ============================================
// Main
// ============================================

async function main() {
  const args = process.argv.slice(2);
  const forceDimensions = args.includes('--force-dimensions');

  console.log('\n📸 Update Photos Metadata');
  console.log('=========================');
  if (forceDimensions) console.log('⚠️  강제 크기 재계산 모드 (EXIF orientation 반영)');

  // photos.json 읽기
  if (!existsSync(PHOTOS_PATH)) {
    console.error('❌ photos.json not found');
    process.exit(1);
  }

  const data = JSON.parse(await readFile(PHOTOS_PATH, 'utf-8'));
  console.log(`📋 총 ${data.photos.length}개 사진`);

  let updatedCount = 0;
  let errorCount = 0;

  for (const photo of data.photos) {
    // 이미지 경로 찾기
    const imagePath = path.join(PUBLIC_DIR, photo.assets.thumb.replace(/^\//, ''));

    if (!existsSync(imagePath)) {
      console.log(`  ⚠️ 파일 없음: ${photo.id}`);
      errorCount++;
      continue;
    }

    let needsUpdate = false;

    // width/height 추가/갱신 (--force-dimensions 시 전부 다시 읽기)
    if (forceDimensions || !photo.width || !photo.height) {
      try {
        // 원본 이미지에서 읽기 (EXIF orientation 반영)
        const origPath = path.join(PUBLIC_DIR, 'images', 'original', photo.originalFilename || '');
        const srcPath = existsSync(origPath) ? origPath : imagePath;
        const metadata = await sharp(srcPath).metadata();
        let w = metadata.width;
        let h = metadata.height;
        // EXIF orientation 5-8은 90° 회전이므로 가로세로 교체
        if (metadata.orientation && metadata.orientation >= 5 && metadata.orientation <= 8) {
          [w, h] = [h, w];
        }
        if (photo.width !== w || photo.height !== h) {
          photo.width = w;
          photo.height = h;
          needsUpdate = true;
        }
      } catch (err) {
        console.log(`  ⚠️ 크기 읽기 실패: ${photo.id}`);
      }
    }

    // EXIF 없으면 추가
    if (!photo.exif) {
      const { exif, captureDate } = await extractExif(imagePath);
      if (exif) {
        photo.exif = exif;
        needsUpdate = true;
      }
      // 촬영일도 EXIF에서 가져오기
      if (captureDate && !photo.captureDate) {
        photo.captureDate = captureDate;
        needsUpdate = true;
      }
    }

    // 색상 정보가 없으면 추가
    if (!photo.colorTheme || !photo.colorPalette) {
      const colorData = await extractColorInfo(imagePath);
      if (colorData) {
        photo.colorTheme = colorData.theme;
        photo.colorPalette = colorData;
        needsUpdate = true;
      }
    }

    if (needsUpdate) {
      updatedCount++;
      console.log(`  ✅ ${photo.id} 업데이트 됨`);
    }
  }

  // 저장
  if (updatedCount > 0) {
    data.lastModified = new Date().toISOString();
    await writeFile(PHOTOS_PATH, JSON.stringify(data, null, 2), 'utf-8');
    console.log(`\n💾 photos.json 저장 완료`);
  }

  console.log('\n=========================');
  console.log(`📊 결과:`);
  console.log(`  업데이트: ${updatedCount}개`);
  console.log(`  오류: ${errorCount}개`);
  console.log('');
}

main().catch(error => {
  console.error('\n❌ 오류:', error.message);
  process.exit(1);
});
