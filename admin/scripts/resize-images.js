/**
 * Image Resize Script
 * 원본 이미지를 여러 사이즈로 리사이징
 * 
 * 사용법: npm run resize
 * 
 * 필요 패키지: sharp (고성능 이미지 처리)
 */

import { readdir, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// sharp는 동적 import (설치 안 되어 있을 수 있음)
let sharp;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const IMAGES_DIR = path.join(ROOT_DIR, 'public', 'images');

// 이미지 사이즈 설정
const SIZES = {
  thumb: { width: 150, height: 150, fit: 'cover' },    // 정사각형 썸네일
  small: { width: 400, height: null, fit: 'inside' },  // 작은 미리보기
  medium: { width: 800, height: null, fit: 'inside' }, // 중간 사이즈
  large: { width: 1600, height: null, fit: 'inside' }, // 큰 사이즈
  // original은 리사이징 안 함 (3200-3840px 권장)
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
    
    // 리사이즈 설정
    const resizeOptions = {
      width: sizeConfig.width,
      height: sizeConfig.height,
      fit: sizeConfig.fit,
      withoutEnlargement: true, // 원본보다 크게 확대 안 함
    };
    
    pipeline = pipeline.resize(resizeOptions);
    
    // 출력 포맷
    if (OUTPUT_FORMAT === 'webp') {
      pipeline = pipeline.webp({ quality: OUTPUT_QUALITY });
    } else if (OUTPUT_FORMAT === 'jpeg' || OUTPUT_FORMAT === 'jpg') {
      pipeline = pipeline.jpeg({ quality: OUTPUT_QUALITY });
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
  console.log(`   출력 포맷: ${OUTPUT_FORMAT} (품질: ${OUTPUT_QUALITY}%)`);
  
  // 처리
  console.log('\n🔄 리사이징 중...\n');
  
  let processedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  
  for (const filename of images) {
    process.stdout.write(`  ${filename}... `);
    
    const results = await processImage(filename);
    
    let hasNew = false;
    let hasError = false;
    const statuses = [];
    
    for (const [sizeName, result] of Object.entries(results)) {
      if (result.error) {
        statuses.push(`${sizeName}:❌`);
        hasError = true;
      } else if (result.skipped) {
        statuses.push(`${sizeName}:⏭️`);
      } else {
        statuses.push(`${sizeName}:✅`);
        hasNew = true;
      }
    }
    
    console.log(statuses.join(' '));
    
    if (hasError) errorCount++;
    else if (hasNew) processedCount++;
    else skippedCount++;
  }
  
  // 결과
  console.log('\n=================');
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
  
  console.log('');
}

main().catch(error => {
  console.error('\n❌ 오류:', error.message);
  process.exit(1);
});
