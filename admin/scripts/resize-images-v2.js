/**
 * Image Resize Script v2
 * 
 * 원본 이미지를 여러 사이즈로 리사이징하고 photos.json 업데이트
 * 버전 디렉토리 구조 지원 (/images/v20260208/small/...)
 * 
 * 사용법:
 *   npm run resize                    # 기본 (오늘 날짜 버전)
 *   npm run resize -- --version v20260208
 *   npm run resize -- --force         # 기존 파일 덮어쓰기
 * 
 * 필요 패키지: sharp
 */

import { readdir, mkdir, readFile, writeFile, rm } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// sharp는 동적 import
let sharp;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '../..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const PHOTOS_PATH = path.join(DATA_DIR, 'photos.json');

// ============================================
// 설정
// ============================================

// 이미지 사이즈 설정 (thumb 삭제, xl 추가)
const SIZES = {
  small:  { width: 512,  height: null, fit: 'inside', quality: 85 },  // 모바일, 그리드 1x
  medium: { width: 1024, height: null, fit: 'inside', quality: 85 },  // 그리드 2x, 디테일 1x
  large:  { width: 1600, height: null, fit: 'inside', quality: 90 },  // 디테일 2x
  xl:     { width: 2400, height: null, fit: 'inside', quality: 90 },  // 레티나 디테일
};

// 지원 확장자
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'];

// 출력 포맷
const OUTPUT_FORMAT = 'webp';

// ============================================
// CLI 옵션 파싱
// ============================================

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    version: `v${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`, // v20260208
    force: false,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--version' && args[i + 1]) {
      options.version = args[i + 1];
      i++;
    } else if (args[i] === '--force') {
      options.force = true;
    } else if (args[i] === '--help' || args[i] === '-h') {
      options.help = true;
    }
  }

  return options;
}

// ============================================
// 유틸리티
// ============================================

async function ensureDir(dir) {
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
}

function renderProgressBar(current, total, width = 40) {
  const percent = current / total;
  const filled = Math.round(width * percent);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const percentText = (percent * 100).toFixed(1).padStart(5);
  return `  [${bar}] ${percentText}% (${current}/${total})`;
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

// ============================================
// 이미지 리사이징
// ============================================

async function resizeImage(filename, sizeName, sizeConfig, version, force) {
  const originalPath = path.join(IMAGES_DIR, 'original', filename);
  const outputDir = path.join(IMAGES_DIR, version, sizeName);
  
  // 출력 파일명 (.webp로 변환)
  const baseName = path.basename(filename, path.extname(filename));
  const outputFilename = `${baseName}.${OUTPUT_FORMAT}`;
  const outputPath = path.join(outputDir, outputFilename);
  
  // 이미 존재하면 스킵 (force 아닐 때)
  if (!force && existsSync(outputPath)) {
    return { skipped: true, outputFilename, outputPath };
  }
  
  await ensureDir(outputDir);
  
  try {
    let pipeline = sharp(originalPath);
    
    // 1. EXIF Orientation에 따라 자동 회전
    pipeline = pipeline.rotate();
    
    // 2. 리사이즈
    pipeline = pipeline.resize({
      width: sizeConfig.width,
      height: sizeConfig.height,
      fit: sizeConfig.fit,
      withoutEnlargement: true,
    });
    
    // 3. 샤프닝 (미세하게)
    pipeline = pipeline.sharpen({ sigma: 0.5 });
    
    // 4. WebP 출력 + EXIF 제거 (stripMetadata 효과)
    pipeline = pipeline.webp({ 
      quality: sizeConfig.quality,
      effort: 4, // 압축 노력 (0-6, 높을수록 느리지만 작은 파일)
    });
    
    await pipeline.toFile(outputPath);
    
    return { skipped: false, outputFilename, outputPath };
  } catch (error) {
    return { error: error.message, outputFilename, outputPath };
  }
}

async function processImage(filename, version, force) {
  const results = {};
  
  for (const [sizeName, sizeConfig] of Object.entries(SIZES)) {
    results[sizeName] = await resizeImage(filename, sizeName, sizeConfig, version, force);
  }
  
  return results;
}

// ============================================
// Tiny Base64 Placeholder (LQIP)
// ============================================

/**
 * 원본 이미지에서 20px tiny webp를 base64로 생성
 */
async function generatePlaceholder(originalPath) {
  try {
    const buffer = await sharp(originalPath)
      .rotate() // EXIF Orientation 반영
      .resize(20, 20, { fit: 'inside' })
      .webp({ quality: 20 })
      .toBuffer();
    
    return `data:image/webp;base64,${buffer.toString('base64')}`;
  } catch (error) {
    console.error(`  ⚠️ placeholder 생성 실패: ${error.message}`);
    return '';
  }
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
  await ensureDir(backupDir);
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupPath = path.join(backupDir, `photos_${timestamp}.json`);
  
  try {
    const currentContent = await readFile(PHOTOS_PATH, 'utf-8');
    await writeFile(backupPath, currentContent);
  } catch { /* 첫 저장이면 백업 없음 */ }
  
  // 저장
  await writeFile(PHOTOS_PATH, JSON.stringify(data, null, 2));
}

/**
 * photos.json의 assets 경로 업데이트 + placeholder 생성
 * ⚠️ location, captureDate 등은 절대 건드리지 않음
 */
async function updatePhotosAssets(version, generatePlaceholders = true) {
  const data = await readPhotosData();
  if (!data || !data.photos) {
    console.log('\n⚠️  photos.json을 찾을 수 없거나 비어 있습니다.');
    return 0;
  }
  
  console.log('\n📝 photos.json 업데이트 중...');
  
  let updatedCount = 0;
  let placeholderCount = 0;
  const total = data.photos.length;
  
  for (let i = 0; i < data.photos.length; i++) {
    const photo = data.photos[i];
    if (!photo.originalFilename) continue;
    
    const baseName = path.basename(photo.originalFilename, path.extname(photo.originalFilename));
    let hasUpdates = false;
    
    // 각 사이즈별로 경로 업데이트
    for (const sizeName of Object.keys(SIZES)) {
      const resizedPath = path.join(IMAGES_DIR, version, sizeName, `${baseName}.${OUTPUT_FORMAT}`);
      
      if (existsSync(resizedPath)) {
        const webPath = `/images/${version}/${sizeName}/${baseName}.${OUTPUT_FORMAT}`;
        if (photo.assets[sizeName] !== webPath) {
          photo.assets[sizeName] = webPath;
          hasUpdates = true;
        }
      }
    }
    
    // thumb 필드가 있으면 small로 대체
    if (photo.assets.thumb) {
      photo.assets.thumb = photo.assets.small;
    }
    
    // webOriginal은 원본 경로 유지 (공개 안 함)
    const originalWebPath = `/images/original/${photo.originalFilename}`;
    if (photo.assets.webOriginal !== originalWebPath) {
      photo.assets.webOriginal = originalWebPath;
      hasUpdates = true;
    }
    
    // placeholder 생성 (비어있으면)
    if (generatePlaceholders && (!photo.assets.placeholder || photo.assets.placeholder === '')) {
      const originalPath = path.join(IMAGES_DIR, 'original', photo.originalFilename);
      if (existsSync(originalPath)) {
        photo.assets.placeholder = await generatePlaceholder(originalPath);
        if (photo.assets.placeholder) {
          placeholderCount++;
          hasUpdates = true;
        }
      }
    }
    
    if (hasUpdates) {
      updatedCount++;
    }
    
    // 진행률 (placeholder 생성 시 느릴 수 있음)
    if (generatePlaceholders && i % 50 === 0) {
      process.stdout.write(`\r   처리 중... ${i}/${total}`);
    }
  }
  
  if (generatePlaceholders) {
    process.stdout.write('\r' + ' '.repeat(40) + '\r'); // 줄 지우기
  }
  
  if (updatedCount > 0) {
    // lastModified 업데이트
    data.lastModified = new Date().toISOString();
    await savePhotosData(data);
    console.log(`   ✅ ${updatedCount}개 사진 업데이트됨`);
    if (placeholderCount > 0) {
      console.log(`   🖼️  ${placeholderCount}개 placeholder 생성됨`);
    }
  } else {
    console.log('   ⏭️  업데이트할 항목 없음');
  }
  
  return updatedCount;
}

// ============================================
// 업로드 매니페스트 생성
// ============================================

async function generateUploadManifest(version, processedFiles) {
  const manifest = {
    version,
    generatedAt: new Date().toISOString(),
    cacheControl: 'no-store', // 브라우저 no-store, Cloudflare에서 별도 설정
    files: [],
  };
  
  for (const file of processedFiles) {
    manifest.files.push({
      localPath: file.localPath,
      r2Key: file.r2Key,
      contentType: 'image/webp',
      size: file.size || null,
    });
  }
  
  const manifestPath = path.join(IMAGES_DIR, version, 'upload-manifest.json');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
  
  return manifestPath;
}

// ============================================
// Main
// ============================================

async function main() {
  const options = parseArgs();
  
  if (options.help) {
    console.log(`
🖼️  Image Resizer v2

사용법:
  npm run resize                      기본 (오늘 날짜 버전)
  npm run resize -- --version v2026   특정 버전 지정
  npm run resize -- --force           기존 파일 덮어쓰기

사이즈:
  small   512px   (그리드 1x, 모바일)
  medium  1024px  (그리드 2x, 디테일 1x)
  large   1600px  (디테일 2x)
  xl      2400px  (레티나 디테일)

출력:
  /images/{version}/{size}/{filename}.webp
  예: /images/v20260208/medium/IMG_6134.webp
`);
    process.exit(0);
  }
  
  console.log('\n🖼️  Image Resizer v2');
  console.log('===================');
  console.log(`📦 버전: ${options.version}`);
  if (options.force) console.log('⚠️  강제 모드 (기존 파일 덮어쓰기)');
  
  // sharp 로드
  try {
    const sharpModule = await import('sharp');
    sharp = sharpModule.default;
  } catch (error) {
    console.error('\n❌ sharp 패키지가 설치되어 있지 않습니다.');
    console.log('   설치: npm install sharp');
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
    console.log(`   ${name.padEnd(8)} ${config.width}px  q=${config.quality}`);
  }
  
  // 출력 디렉토리
  const outputBase = path.join(IMAGES_DIR, options.version);
  console.log(`\n📂 출력: ${outputBase}/`);
  
  // 처리
  console.log('\n🔄 리사이징 중...\n');
  
  let processedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  const total = images.length;
  const processedFiles = [];
  
  for (let i = 0; i < images.length; i++) {
    const filename = images[i];
    const results = await processImage(filename, options.version, options.force);
    
    let hasNew = false;
    let hasError = false;
    
    for (const [sizeName, result] of Object.entries(results)) {
      if (result.error) {
        hasError = true;
      } else if (!result.skipped) {
        hasNew = true;
        // 매니페스트용 파일 정보
        processedFiles.push({
          localPath: result.outputPath,
          r2Key: `images/${options.version}/${sizeName}/${result.outputFilename}`,
        });
      }
    }
    
    if (hasError) errorCount++;
    else if (hasNew) processedCount++;
    else skippedCount++;
    
    // 프로그레스 바
    process.stdout.write('\r' + renderProgressBar(i + 1, total));
  }
  
  console.log('\n');
  
  // 결과
  console.log('===================');
  console.log('📊 결과:');
  console.log(`   처리됨: ${processedCount}개`);
  console.log(`   스킵됨: ${skippedCount}개`);
  if (errorCount > 0) {
    console.log(`   오류: ${errorCount}개`);
  }
  
  // 폴더별 파일 수
  console.log('\n📁 생성된 폴더:');
  for (const sizeName of Object.keys(SIZES)) {
    const dir = path.join(IMAGES_DIR, options.version, sizeName);
    if (existsSync(dir)) {
      const files = await readdir(dir);
      console.log(`   ${options.version}/${sizeName}/: ${files.length}개 파일`);
    }
  }
  
  // photos.json 업데이트
  await updatePhotosAssets(options.version);
  
  // 업로드 매니페스트 생성
  if (processedFiles.length > 0) {
    const manifestPath = await generateUploadManifest(options.version, processedFiles);
    console.log(`\n📋 업로드 매니페스트: ${path.relative(ROOT_DIR, manifestPath)}`);
  }
  
  console.log('\n✅ 완료!\n');
}

main().catch(error => {
  console.error('\n❌ 오류:', error.message);
  process.exit(1);
});
