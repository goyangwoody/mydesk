/**
 * Image Resize Script
 * 원본 이미지를 여러 사이즈로 리사이징하고 photos.json 업데이트
 * 
 * 사용법: npm run resize
 * 
 * 필요 패키지: sharp (고성능 이미지 처리)
 */

import { readdir, mkdir, readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// sharp는 동적 import (설치 안 되어 있을 수 있음)
let sharp;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const IMAGES_DIR = path.join(ROOT_DIR, 'public', 'images');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PHOTOS_PATH = path.join(DATA_DIR, 'photos.json');

// 이미지 사이즈 설정
const SIZES = {
  thumb: { width: 256, height: null, fit: 'inside', quality: 80 },   // 썸네일 (비율 유지)
  small: { width: 512, height: null, fit: 'inside', quality: 85 },   // 모바일, 그리드 2x
  medium: { width: 1024, height: null, fit: 'inside', quality: 85 }, // 그리드 고해상도
  large: { width: 1600, height: null, fit: 'inside', quality: 90 },  // 디테일 뷰
  // webOriginal은 리사이징 안 함 (원본 유지)
};

// 지원 확장자
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

// 출력 포맷 (webp 권장 - 용량 절감)
const OUTPUT_FORMAT = 'webp';
const OUTPUT_QUALITY = 85;

// ============================================
// Functions
// ============================================

async function ensureDir(dir) {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
}

async function getOriginalImages() {
  const originalDir = path.join(IMAGES_DIR, 'original');
  
  if (!existsSync(originalDir)) {
    return [];
  }
  
  const files = await readdir(originalDir);
  return files.filter(f => {
    const ext = path.extname(f).toLowerCase();
    return IMAGE_EXTENSIONS.includes(ext);
  });
}

async function resizeImage(filename, sizeName, sizeConfig) {
  const originalPath = path.join(IMAGES_DIR, 'original', filename);
  const outputDir = path.join(IMAGES_DIR, sizeName);
  
  // 출력 파일명 (.webp로 변환)
  const baseName = path.basename(filename, path.extname(filename));
  const outputFilename = `${baseName}.${OUTPUT_FORMAT}`;
  const outputPath = path.join(outputDir, outputFilename);
  
  // 이미 존재하면 스킵
  if (existsSync(outputPath)) {
    return { skipped: true, outputFilename };
  }
  
  await ensureDir(outputDir);
  
  try {
    let pipeline = sharp(originalPath);
    
    // EXIF Orientation에 따라 자동 회전 (세로 사진이 가로로 되는 문제 해결)
    pipeline = pipeline.rotate();
    
    // 리사이즈 설정
    const resizeOptions = {
      width: sizeConfig.width,
      height: sizeConfig.height,
      fit: sizeConfig.fit,
      withoutEnlargement: true, // 원본보다 크게 확대 안 함
    };
    
    pipeline = pipeline.resize(resizeOptions);
    
    // 리사이즈 후 샤프닝 (미세하게 선명도 향상)
    pipeline = pipeline.sharpen({ sigma: 0.5 });
    
    // 출력 포맷
    const quality = sizeConfig.quality || OUTPUT_QUALITY;
    if (OUTPUT_FORMAT === 'webp') {
      pipeline = pipeline.webp({ quality });
    } else if (OUTPUT_FORMAT === 'jpeg' || OUTPUT_FORMAT === 'jpg') {
      pipeline = pipeline.jpeg({ quality });
    }
    
    await pipeline.toFile(outputPath);
    
    return { skipped: false, outputFilename };
  } catch (error) {
    return { error: error.message, outputFilename };
  }
}

async function processImage(filename) {
  const results = {};
  
  for (const [sizeName, sizeConfig] of Object.entries(SIZES)) {
    results[sizeName] = await resizeImage(filename, sizeName, sizeConfig);
  }
  
  return results;
}

// ============================================
// Photos.json 업데이트
// ============================================

async function readPhotosData() {
  try {
    const content = await readFile(PHOTOS_PATH, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.error('❌ photos.json 읽기 실패:', error.message);
    return null;
  }
}

async function savePhotosData(data) {
  // 백업
  const backupDir = path.join(DATA_DIR, 'backups');
  if (!existsSync(backupDir)) {
    await mkdir(backupDir, { recursive: true });
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupPath = path.join(backupDir, `photos_${timestamp}.json`);
  
  const currentContent = await readFile(PHOTOS_PATH, 'utf-8');
  await writeFile(backupPath, currentContent);
  
  // 저장
  await writeFile(PHOTOS_PATH, JSON.stringify(data, null, 2));
}

/**
 * 원본 파일명으로 리사이즈된 파일 경로 생성
 */
function getResizedAssetPath(originalFilename, sizeName) {
  const baseName = path.basename(originalFilename, path.extname(originalFilename));
  return `/images/${sizeName}/${baseName}.${OUTPUT_FORMAT}`;
}

/**
 * photos.json의 assets 경로 업데이트
 */
async function updatePhotosAssets() {
  const data = await readPhotosData();
  if (!data || !data.photos) {
    console.log('\n⚠️  photos.json을 찾을 수 없거나 비어 있습니다.');
    return;
  }
  
  console.log('\n📝 photos.json 업데이트 중...');
  
  let updatedCount = 0;
  
  for (const photo of data.photos) {
    if (!photo.originalFilename) continue;
    
    const originalFilename = photo.originalFilename;
    const baseName = path.basename(originalFilename, path.extname(originalFilename));
    
    // 각 사이즈별로 리사이즈된 파일이 있는지 확인하고 경로 업데이트
    let hasUpdates = false;
    
    for (const sizeName of Object.keys(SIZES)) {
      const resizedPath = path.join(IMAGES_DIR, sizeName, `${baseName}.${OUTPUT_FORMAT}`);
      
      if (existsSync(resizedPath)) {
        const webPath = `/images/${sizeName}/${baseName}.${OUTPUT_FORMAT}`;
        if (photo.assets[sizeName] !== webPath) {
          photo.assets[sizeName] = webPath;
          hasUpdates = true;
        }
      }
    }
    
    // webOriginal은 원본 유지
    const originalPath = `/images/original/${originalFilename}`;
    if (photo.assets.webOriginal !== originalPath) {
      photo.assets.webOriginal = originalPath;
      hasUpdates = true;
    }
    
    if (hasUpdates) {
      updatedCount++;
    }
  }
  
  if (updatedCount > 0) {
    await savePhotosData(data);
    console.log(`   ✅ ${updatedCount}개 사진의 assets 경로 업데이트됨`);
  } else {
    console.log('   ⏭️  업데이트할 항목 없음');
  }
}

// ============================================
// Progress Bar
// ============================================

function renderProgressBar(current, total, width = 40) {
  const percent = current / total;
  const filled = Math.round(width * percent);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const percentText = (percent * 100).toFixed(1).padStart(5);
  return `  [${bar}] ${percentText}% (${current}/${total})`;
}

// ============================================
// Main
// ============================================

async function main() {
  console.log('\n🖼️  Image Resizer');
  console.log('=================');
  
  // sharp 로드 시도
  try {
    const sharpModule = await import('sharp');
    sharp = sharpModule.default;
  } catch (error) {
    console.error('\n❌ sharp 패키지가 설치되어 있지 않습니다.');
    console.log('\n설치 방법:');
    console.log('  npm install sharp');
    console.log('\n그 후 다시 실행:');
    console.log('  npm run resize');
    process.exit(1);
  }
  
  // 원본 이미지 찾기
  const images = await getOriginalImages();
  console.log(`\n📁 원본 폴더: ${path.join(IMAGES_DIR, 'original')}`);
  console.log(`📷 발견된 이미지: ${images.length}개`);
  
  if (images.length === 0) {
    console.log('\n⚠️  리사이즈할 이미지가 없습니다.');
    console.log('   먼저 npm run scan 으로 이미지를 추가하세요.');
    process.exit(0);
  }
  
  console.log('\n📐 사이즈 설정:');
  for (const [name, config] of Object.entries(SIZES)) {
    console.log(`   ${name}: ${config.width}${config.height ? 'x' + config.height : 'px'} (${config.fit})`);
  }
  console.log(`   출력 포맷: ${OUTPUT_FORMAT}`);
  
  // 처리
  console.log('\n🔄 리사이징 중...\n');
  
  let processedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  const total = images.length;
  
  for (let i = 0; i < images.length; i++) {
    const filename = images[i];
    const results = await processImage(filename);
    
    let hasNew = false;
    let hasError = false;
    
    for (const [, result] of Object.entries(results)) {
      if (result.error) {
        hasError = true;
      } else if (!result.skipped) {
        hasNew = true;
      }
    }
    
    if (hasError) errorCount++;
    else if (hasNew) processedCount++;
    else skippedCount++;
    
    // 프로그레스 바 업데이트
    process.stdout.write('\r' + renderProgressBar(i + 1, total));
  }
  
  console.log('\n');
  
  // 결과
  console.log('=================');
  console.log('📊 결과:');
  console.log(`   처리됨: ${processedCount}개`);
  console.log(`   스킵됨: ${skippedCount}개 (이미 존재)`);
  if (errorCount > 0) {
    console.log(`   오류: ${errorCount}개`);
  }
  
  // 용량 정보 (선택)
  console.log('\n📁 생성된 폴더:');
  for (const sizeName of Object.keys(SIZES)) {
    const dir = path.join(IMAGES_DIR, sizeName);
    if (existsSync(dir)) {
      const files = await readdir(dir);
      console.log(`   ${sizeName}/: ${files.length}개 파일`);
    }
  }
  
  // photos.json 업데이트
  await updatePhotosAssets();
  
  console.log('');
}

main().catch(error => {
  console.error('\n❌ 오류:', error.message);
  process.exit(1);
});
