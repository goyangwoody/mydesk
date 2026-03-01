/**
 * Photo Scanner Script
 * 지정 폴더의 이미지를 스캔하여 photos.json에 없는 사진만 추가
 * EXIF 데이터 추출 및 카메라명 정규화 포함
 * 이미지 크기(width/height) 추출
 * 
 * 사용법: npm run scan
 * 또는:   node admin/scripts/scan-photos.js [폴더경로]
 */

import { readdir, readFile, writeFile, stat, copyFile } from 'fs/promises';
import { existsSync, mkdirSync } from 'fs';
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
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');

// 지원하는 이미지 확장자
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];

// 기본 스캔 폴더 (인자로 변경 가능)
const DEFAULT_SCAN_DIR = path.join(IMAGES_DIR, 'original');

// ============================================
// Utility Functions
// ============================================

/**
 * 파일명에서 ID 생성 (소문자, 특수문자 제거)
 */
function generateId(filename) {
  const name = path.basename(filename, path.extname(filename));
  return name
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s-_]/g, '')  // 허용 문자만 유지
    .replace(/\s+/g, '-')                 // 공백을 하이픈으로
    .replace(/-+/g, '-')                  // 중복 하이픈 제거
    .replace(/^-|-$/g, '')                // 앞뒤 하이픈 제거
    .slice(0, 50);                        // 최대 50자
}

/**
 * 파일 수정 시간에서 날짜 추출 (EXIF 대체)
 */
async function getFileDate(filePath) {
  try {
    const stats = await stat(filePath);
    // birthtime(생성일) 또는 mtime(수정일) 사용
    const date = stats.birthtime || stats.mtime;
    return date.toISOString();
  } catch {
    return null;
  }
}

// ============================================
// Camera Name Normalization
// ============================================

/**
 * 카메라 제조사별 모델명 정규화 맵
 */
const CAMERA_NORMALIZATION = {
  // Sony
  'ILCE-7C': 'Sony A7C',
  'ILCE-7M3': 'Sony A7 III',
  'ILCE-7M4': 'Sony A7 IV',
  'ILCE-7RM3': 'Sony A7R III',
  'ILCE-7RM4': 'Sony A7R IV',
  'ILCE-7RM5': 'Sony A7R V',
  'ILCE-7SM3': 'Sony A7S III',
  'ILCE-9': 'Sony A9',
  'ILCE-9M2': 'Sony A9 II',
  'ILCE-6000': 'Sony A6000',
  'ILCE-6100': 'Sony A6100',
  'ILCE-6300': 'Sony A6300',
  'ILCE-6400': 'Sony A6400',
  'ILCE-6500': 'Sony A6500',
  'ILCE-6600': 'Sony A6600',
  'ILCE-6700': 'Sony A6700',
  'ZV-E10': 'Sony ZV-E10',
  'ZV-E1': 'Sony ZV-E1',

  // Canon
  'Canon EOS R': 'Canon EOS R',
  'Canon EOS R5': 'Canon EOS R5',
  'Canon EOS R6': 'Canon EOS R6',
  'Canon EOS R6 Mark II': 'Canon EOS R6 II',
  'Canon EOS R7': 'Canon EOS R7',
  'Canon EOS R8': 'Canon EOS R8',
  'Canon EOS R10': 'Canon EOS R10',
  'Canon EOS 5D Mark IV': 'Canon 5D IV',
  'Canon EOS 5D Mark III': 'Canon 5D III',
  'Canon EOS 6D Mark II': 'Canon 6D II',

  // Nikon
  'NIKON Z 5': 'Nikon Z5',
  'NIKON Z 6': 'Nikon Z6',
  'NIKON Z 6_2': 'Nikon Z6 II',
  'NIKON Z 7': 'Nikon Z7',
  'NIKON Z 7_2': 'Nikon Z7 II',
  'NIKON Z 8': 'Nikon Z8',
  'NIKON Z 9': 'Nikon Z9',
  'NIKON Z fc': 'Nikon Zfc',
  'NIKON Z f': 'Nikon Zf',
  'NIKON D850': 'Nikon D850',
  'NIKON D750': 'Nikon D750',

  // Fujifilm
  'X-T5': 'Fujifilm X-T5',
  'X-T4': 'Fujifilm X-T4',
  'X-T3': 'Fujifilm X-T3',
  'X-T30 II': 'Fujifilm X-T30 II',
  'X-S10': 'Fujifilm X-S10',
  'X-S20': 'Fujifilm X-S20',
  'X-H2': 'Fujifilm X-H2',
  'X-H2S': 'Fujifilm X-H2S',
  'X100V': 'Fujifilm X100V',
  'X100VI': 'Fujifilm X100VI',
  'GFX 100S': 'Fujifilm GFX 100S',
  'GFX 50S II': 'Fujifilm GFX 50S II',

  // Leica
  'LEICA Q2': 'Leica Q2',
  'LEICA Q3': 'Leica Q3',
  'LEICA M10': 'Leica M10',
  'LEICA M11': 'Leica M11',
  'LEICA SL2': 'Leica SL2',

  // Panasonic
  'DC-S5': 'Panasonic S5',
  'DC-S5M2': 'Panasonic S5 II',
  'DC-S1': 'Panasonic S1',
  'DC-S1R': 'Panasonic S1R',
  'DC-GH6': 'Panasonic GH6',
  'DC-GH5': 'Panasonic GH5',

  // iPhone
  'iPhone 12 Pro': 'iPhone 12 Pro',
  'iPhone 12 Pro Max': 'iPhone 12 Pro Max',
  'iPhone 13 Pro': 'iPhone 13 Pro',
  'iPhone 13 Pro Max': 'iPhone 13 Pro Max',
  'iPhone 14 Pro': 'iPhone 14 Pro',
  'iPhone 14 Pro Max': 'iPhone 14 Pro Max',
  'iPhone 15 Pro': 'iPhone 15 Pro',
  'iPhone 15 Pro Max': 'iPhone 15 Pro Max',
};

/**
 * 카메라 모델명 정규화
 */
function normalizeCameraModel(make, model) {
  if (!model) return null;

  // 정규화 맵에서 찾기
  if (CAMERA_NORMALIZATION[model]) {
    return CAMERA_NORMALIZATION[model];
  }

  // 맵에 없으면 제조사 + 모델로 정리
  let normalized = model;

  // 제조사명이 모델에 포함되어 있으면 제거 후 다시 추가 (일관성)
  const makeUpper = (make || '').toUpperCase();
  if (makeUpper && normalized.toUpperCase().startsWith(makeUpper)) {
    normalized = normalized.substring(makeUpper.length).trim();
  }

  // 제조사명 정규화
  const makeNormalized = {
    'SONY': 'Sony',
    'CANON': 'Canon',
    'NIKON CORPORATION': 'Nikon',
    'NIKON': 'Nikon',
    'FUJIFILM': 'Fujifilm',
    'LEICA': 'Leica',
    'PANASONIC': 'Panasonic',
    'APPLE': 'Apple',
    'SAMSUNG': 'Samsung',
    'OLYMPUS': 'Olympus',
    'OM DIGITAL SOLUTIONS': 'OM System',
  }[makeUpper] || make;

  if (makeNormalized && !normalized.toLowerCase().includes(makeNormalized.toLowerCase())) {
    return `${makeNormalized} ${normalized}`;
  }

  return normalized;
}

/**
 * 셔터 스피드 포맷팅
 */
function formatShutterSpeed(exposureTime) {
  if (!exposureTime) return null;

  if (exposureTime >= 1) {
    return `${exposureTime}s`;
  }

  // 1/xxx 형태로 변환
  const denominator = Math.round(1 / exposureTime);
  return `1/${denominator}`;
}

/**
 * 조리개 포맷팅
 */
function formatAperture(fNumber) {
  if (!fNumber) return null;
  return `f/${fNumber}`;
}

/**
 * 초점거리 포맷팅
 */
function formatFocalLength(focalLength, focalLength35mm) {
  if (!focalLength) return null;

  const fl = Math.round(focalLength);
  if (focalLength35mm && focalLength35mm !== focalLength) {
    return `${fl}mm (${Math.round(focalLength35mm)}mm eq.)`;
  }
  return `${fl}mm`;
}

/**
 * EXIF 데이터 추출
 */
async function extractExif(filePath) {
  try {
    const exif = await exifr.parse(filePath, {
      pick: [
        'Make', 'Model',
        'LensModel', 'LensMake',
        'FNumber', 'ExposureTime', 'ISO', 'ISOSpeedRatings',
        'FocalLength', 'FocalLengthIn35mmFormat',
        'DateTimeOriginal', 'CreateDate'
      ]
    });

    if (!exif) return { exif: null, captureDate: null };

    // EXIF 데이터 구조화
    const exifData = {
      camera: normalizeCameraModel(exif.Make, exif.Model),
      lens: exif.LensModel || null,
      aperture: formatAperture(exif.FNumber),
      shutterSpeed: formatShutterSpeed(exif.ExposureTime),
      iso: exif.ISO || exif.ISOSpeedRatings || null,
      focalLength: formatFocalLength(exif.FocalLength, exif.FocalLengthIn35mmFormat),
    };

    // null 값 제거
    Object.keys(exifData).forEach(key => {
      if (exifData[key] === null) delete exifData[key];
    });

    // 촬영일 추출
    const captureDate = exif.DateTimeOriginal || exif.CreateDate;
    const captureDateISO = captureDate ? new Date(captureDate).toISOString() : null;

    return {
      exif: Object.keys(exifData).length > 0 ? exifData : null,
      captureDate: captureDateISO
    };
  } catch (error) {
    // EXIF 읽기 실패 시 null 반환
    console.log(`  ⚠️ EXIF 읽기 실패: ${path.basename(filePath)}`);
    return { exif: null, captureDate: null };
  }
}

/**
 * photos.json 읽기
 */
async function readPhotosData() {
  try {
    const content = await readFile(PHOTOS_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    // 파일이 없으면 기본 구조 반환
    return {
      version: '1.0',
      lastModified: new Date().toISOString(),
      totalCount: 0,
      locatedCount: 0,
      photos: []
    };
  }
}

/**
 * photos.json 저장
 */
async function savePhotosData(data) {
  data.lastModified = new Date().toISOString();
  data.totalCount = data.photos.length;
  data.locatedCount = data.photos.filter(p => p.location !== null).length;

  await writeFile(PHOTOS_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

/**
 * 디렉토리 내 이미지 파일 찾기 (재귀)
 */
async function findImageFiles(dir, baseDir = dir) {
  const files = [];

  try {
    const entries = await readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        // 하위 폴더 재귀 탐색
        const subFiles = await findImageFiles(fullPath, baseDir);
        files.push(...subFiles);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (IMAGE_EXTENSIONS.includes(ext)) {
          files.push({
            fullPath,
            relativePath: path.relative(baseDir, fullPath),
            filename: entry.name,
            ext
          });
        }
      }
    }
  } catch (error) {
    console.error(`폴더 읽기 실패: ${dir}`, error.message);
  }

  return files;
}

/**
 * 이미지를 public/images 폴더로 복사 (필요시)
 */
async function ensureImageInPublic(imageFile, scanDir) {
  // 이미 public/images 안에 있으면 복사 불필요
  if (imageFile.fullPath.startsWith(IMAGES_DIR)) {
    const webPath = '/' + path.relative(PUBLIC_DIR, imageFile.fullPath).replace(/\\/g, '/');
    return webPath;
  }

  // public/images/original로 복사
  const targetDir = path.join(IMAGES_DIR, 'original');
  if (!existsSync(targetDir)) {
    mkdirSync(targetDir, { recursive: true });
  }

  const targetPath = path.join(targetDir, imageFile.filename);

  // 이미 존재하면 복사 안 함
  if (!existsSync(targetPath)) {
    await copyFile(imageFile.fullPath, targetPath);
    console.log(`  📋 복사됨: ${imageFile.filename}`);
  }

  return '/images/original/' + imageFile.filename;
}

/**
 * Photo 객체 생성
 */
async function createPhotoEntry(imageFile, webPath) {
  const id = generateId(imageFile.filename);

  // EXIF 데이터 추출
  const { exif, captureDate: exifDate } = await extractExif(imageFile.fullPath);

  // 촬영일: EXIF 우선, 없으면 파일 날짜
  const captureDate = exifDate || await getFileDate(imageFile.fullPath);

  // 이미지 크기 추출 (EXIF orientation 반영)
  let width = null;
  let height = null;
  try {
    const metadata = await sharp(imageFile.fullPath).metadata();
    width = metadata.width;
    height = metadata.height;
    // EXIF orientation 5-8은 90° 회전이므로 가로세로 교체
    if (metadata.orientation && metadata.orientation >= 5 && metadata.orientation <= 8) {
      [width, height] = [height, width];
    }
  } catch (err) {
    console.log(`  ⚠️ 이미지 크기 읽기 실패: ${imageFile.filename}`);
  }

  const photo = {
    id,
    captureDate,
    tags: [],
    location: null,
    assets: {
      thumb: webPath,
      small: webPath,
      medium: webPath,
      large: webPath,
      webOriginal: webPath,
      placeholder: ''
    },
    originalFilename: imageFile.filename
  };

  // 이미지 크기 추가
  if (width && height) {
    photo.width = width;
    photo.height = height;
  }

  // 색상 정보 추출
  const colorData = await extractColorInfo(imageFile.fullPath);
  if (colorData) {
    photo.colorTheme = colorData.theme;
    photo.colorPalette = colorData;
  }

  // EXIF 데이터가 있으면 추가
  if (exif) {
    photo.exif = exif;
  }

  return photo;
}

// ============================================
// Main
// ============================================

async function main() {
  // 스캔할 폴더 (인자 또는 기본값)
  let scanDir = process.argv[2] || DEFAULT_SCAN_DIR;

  // 상대 경로면 절대 경로로 변환
  if (!path.isAbsolute(scanDir)) {
    scanDir = path.resolve(process.cwd(), scanDir);
  }

  console.log('\n📸 Photo Scanner');
  console.log('================');
  console.log(`스캔 폴더: ${scanDir}`);

  // 폴더 존재 확인
  if (!existsSync(scanDir)) {
    console.error(`\n❌ 폴더가 존재하지 않습니다: ${scanDir}`);
    console.log('\n사용법:');
    console.log('  npm run scan                    # public/images/original 스캔');
    console.log('  npm run scan "C:\\Photos"        # 지정 폴더 스캔');
    process.exit(1);
  }

  // 이미지 파일 찾기
  console.log('\n🔍 이미지 파일 검색 중...');
  const imageFiles = await findImageFiles(scanDir);
  console.log(`  발견된 이미지: ${imageFiles.length}개`);

  if (imageFiles.length === 0) {
    console.log('\n⚠️  이미지 파일이 없습니다.');
    process.exit(0);
  }

  // 기존 photos.json 읽기
  const data = await readPhotosData();
  const existingIds = new Set(data.photos.map(p => p.id));
  const existingFilenames = new Set(data.photos.map(p => p.originalFilename).filter(Boolean));

  console.log(`\n📋 기존 등록된 사진: ${data.photos.length}개`);

  // 새 사진 추가
  let addedCount = 0;
  let skippedCount = 0;

  console.log('\n➕ 새 사진 추가 중...');

  for (const imageFile of imageFiles) {
    // 이미 등록된 파일인지 확인 (ID 또는 파일명으로)
    const potentialId = generateId(imageFile.filename);

    if (existingIds.has(potentialId) || existingFilenames.has(imageFile.filename)) {
      skippedCount++;
      continue;
    }

    // public 폴더에 복사 (필요시)
    const webPath = await ensureImageInPublic(imageFile, scanDir);

    // Photo 엔트리 생성
    const photo = await createPhotoEntry(imageFile, webPath);

    // ID 중복 방지 (같은 이름 파일이 여러 개일 경우)
    let uniqueId = photo.id;
    let counter = 1;
    while (existingIds.has(uniqueId)) {
      uniqueId = `${photo.id}-${counter}`;
      counter++;
    }
    photo.id = uniqueId;

    data.photos.push(photo);
    existingIds.add(photo.id);
    existingFilenames.add(imageFile.filename);
    addedCount++;

    console.log(`  ✅ ${photo.id} (${imageFile.filename})`);
  }

  // 저장
  if (addedCount > 0) {
    await savePhotosData(data);
    console.log(`\n💾 photos.json 저장 완료`);
  }

  // 결과 요약
  console.log('\n================');
  console.log('📊 결과:');
  console.log(`  추가됨: ${addedCount}개`);
  console.log(`  스킵됨: ${skippedCount}개 (이미 등록됨)`);
  console.log(`  전체: ${data.photos.length}개`);
  console.log(`  위치 미지정: ${data.totalCount - data.locatedCount}개`);
  console.log('');
}

main().catch(error => {
  console.error('\n❌ 오류:', error.message);
  process.exit(1);
});
