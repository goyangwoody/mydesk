/**
 * Gallery 3D View - Three.js 기반 3D 사진 갤러리
 */

import { Suspense, useState, useMemo, useEffect, useRef } from 'react';
import { Canvas, useThree, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useNavigate } from 'react-router-dom';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';
import * as THREE from 'three';

// 드래그 vs 클릭 구분용 공유 상태
const dragState = { didDrag: false };

// ============================================
// 개별 사진 프레임
// ============================================
function PhotoFrame({ 
  photo, 
  meshRef,
  onClick,
  loadDelay
}: { 
  photo: Photo; 
  meshRef: React.RefObject<THREE.Mesh | null>;
  onClick: () => void;
  loadDelay: number;
}) {
  const [hovered, setHovered] = useState(false);
  const [shouldRender, setShouldRender] = useState(loadDelay === 0);
  
  const imagePath = photo.assets.small || photo.assets.medium || '';
  const texture = useLoader(THREE.TextureLoader, imagePath);

  // 실제 로드된 이미지의 비율 사용 (EXIF 회전 반영됨)
  const texW = texture.image?.naturalWidth || texture.image?.width || 4;
  const texH = texture.image?.naturalHeight || texture.image?.height || 3;
  const aspectRatio = texW / texH;
  const baseHeight = 5;
  const baseWidth = baseHeight * aspectRatio;

  // hover 시 스케일에 반영하기 위해 userData에 저장
  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.userData.baseWidth = baseWidth;
      meshRef.current.userData.baseHeight = baseHeight;
    }
  }, [baseWidth, baseHeight, meshRef]);

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.userData.hovered = hovered;
    }
  }, [hovered, meshRef]);
  
  // 순차적 로딩
  useEffect(() => {
    if (loadDelay === 0) return;
    const timer = setTimeout(() => setShouldRender(true), loadDelay);
    return () => clearTimeout(timer);
  }, [loadDelay]);
  
  const imagePath2 = photo.assets.small || photo.assets.medium;
  if (!imagePath2 || imagePath2.includes('/original/')) return null;
  if (!shouldRender) return null;

  return (
    <mesh
      ref={meshRef}
      frustumCulled={false}
      onClick={(e) => { e.stopPropagation(); if (!dragState.didDrag) onClick(); }}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHovered(false); document.body.style.cursor = 'default'; }}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// ============================================
// 마우스 기반 카메라 평행 이동 (좌클릭 드래그)
// ============================================
function CameraPan({ controlsRef }: { controlsRef: React.RefObject<any> }) {
  const { camera, gl } = useThree();
  const panVec = useRef(new THREE.Vector3());
  const forward = useRef(new THREE.Vector3());
  const right = useRef(new THREE.Vector3());
  const up = useRef(new THREE.Vector3());

  useEffect(() => {
    const dom = gl.domElement;
    let isPanning = false;
    let lastX = 0;
    let lastY = 0;
    const panSpeed = 0.015;
    const dragThreshold = 4;
    let startX = 0;
    let startY = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (e.button !== 0) return;
      isPanning = true;
      dragState.didDrag = false;
      lastX = e.clientX;
      lastY = e.clientY;
      startX = e.clientX;
      startY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isPanning) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;

      if (!dragState.didDrag) {
        if (Math.abs(e.clientX - startX) > dragThreshold || Math.abs(e.clientY - startY) > dragThreshold) {
          dragState.didDrag = true;
          dom.style.cursor = 'grabbing';
        } else {
          return;
        }
      }

      lastX = e.clientX;
      lastY = e.clientY;

      camera.getWorldDirection(forward.current);
      forward.current.normalize();
      up.current.copy(camera.up).normalize();
      right.current.crossVectors(forward.current, up.current).normalize();

      // 화면 이동량을 월드 좌표 이동으로 변환
      panVec.current.set(0, 0, 0);
      panVec.current.addScaledVector(right.current, -dx * panSpeed);
      panVec.current.addScaledVector(up.current, dy * panSpeed);

      camera.position.add(panVec.current);
      controlsRef.current?.target.add(panVec.current);
    };

    const endPan = () => {
      if (!isPanning) return;
      isPanning = false;
      dom.style.cursor = 'default';
    };

    const preventContextMenu = (e: MouseEvent) => e.preventDefault();

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', endPan);
    dom.addEventListener('pointerleave', endPan);
    dom.addEventListener('contextmenu', preventContextMenu);

    return () => {
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', endPan);
      dom.removeEventListener('pointerleave', endPan);
      dom.removeEventListener('contextmenu', preventContextMenu);
    };
  }, [camera, gl, controlsRef]);

  return null;
}

// ============================================
// 3D 씬 (Z축 무한 순환)
// ============================================
function Gallery3DScene({ photos, onPhotoClick, controlsRef }: { photos: Photo[]; onPhotoClick: (id: string) => void; controlsRef: React.RefObject<any> }) {
  const { camera } = useThree();
  
  const { validPhotos, initPositions, spaceScale } = useMemo(() => {
    const vp = photos.filter(p => {
      const path = p.assets.small || p.assets.medium;
      return path && !path.includes('/original/');
    });
    
    const count = vp.length;
    const rand = (seed: number) => {
      const x = Math.sin(seed * 12.9898 + seed * 78.233) * 43758.5453;
      return x - Math.floor(x);
    };
    
    const ss = Math.sqrt(count / 50);
    
    const positions = vp.map((photo, i) => {
      const seed = i * 7 + (photo.id.charCodeAt(0) || 0);
      return [
        (rand(seed + 1) - 0.5) * 60 * ss,
        (rand(seed + 2) - 0.5) * 40 * ss,
        (rand(seed + 3) - 0.5) * 50 * ss
      ] as [number, number, number];
    });
    
    return { validPhotos: vp, initPositions: positions, spaceScale: ss };
  }, [photos]);

  // 각 사진의 mesh ref
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  // 각 사진의 현재 위치 (mutable)
  const positions = useRef<[number, number, number][]>([]);
  // 페이드인 불투명도
  const opacities = useRef<number[]>([]);
  // 사진별 초기화 플래그
  const photoInit = useRef<boolean[]>([]);
  // 재배치용 시드 카운터
  const recycleSeed = useRef(10000);

  // 재활용 가능한 벡터 (GC 방지)
  const _camDir = useMemo(() => new THREE.Vector3(), []);
  const _toPhoto = useMemo(() => new THREE.Vector3(), []);
  const _right = useMemo(() => new THREE.Vector3(), []);
  const _camUp = useMemo(() => new THREE.Vector3(), []);
  const _worldUp = useMemo(() => new THREE.Vector3(0, 1, 0), []);

  // 초기 위치 동기화
  useEffect(() => {
    positions.current = initPositions.map(p => [...p] as [number, number, number]);
    opacities.current = new Array(initPositions.length).fill(1);
    photoInit.current = new Array(initPositions.length).fill(false);
  }, [initPositions]);

  const rand = (seed: number) => {
    const x = Math.sin(seed * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  useFrame((_, delta) => {
    const camPos = camera.position;
    camera.getWorldDirection(_camDir);

    const target = controlsRef?.current?.target || new THREE.Vector3(0, 0, 0);

    // 카메라 수직/수평 벡터 (스폰 분포용)
    _right.crossVectors(_camDir, _worldUp);
    if (_right.lengthSq() < 0.001) _right.set(1, 0, 0);
    _right.normalize();
    _camUp.crossVectors(_right, _camDir).normalize();

    // 원본 레이아웃 스케일 기반 재배치 파라미터 (밀도 유지)
    const ss = spaceScale;
    const recycleThreshold = 25;              // 카메라 뒤 25유닛 이상이면 재배치
    const maxDist = ss * 55;                  // 카메라에서 이 거리 이상이면 재배치
    const spawnNear = ss * 15;                // 앞쪽 최소 스폰 거리
    const spawnFar = ss * 45;                 // 앞쪽 최대 스폰 거리
    const spreadW = ss * 55;                  // 가로 분포
    const spreadH = ss * 35;                  // 세로 분포

    let recycledThisFrame = 0;
    const maxRecyclePerFrame = 8;             // 프레임당 최대 재배치 수 (부드러운 전환)

    for (let i = 0; i < meshRefs.current.length; i++) {
      const mesh = meshRefs.current[i];
      if (!mesh) continue;

      const pos = positions.current[i];
      if (!pos) continue;

      // 초기 위치 적용 (최초 1회)
      if (!photoInit.current[i]) {
        mesh.position.set(pos[0], pos[1], pos[2]);
        photoInit.current[i] = true;
        opacities.current[i] = 1;
      }

      // 카메라에서 사진까지의 벡터
      _toPhoto.set(pos[0] - camPos.x, pos[1] - camPos.y, pos[2] - camPos.z);
      const ahead = _toPhoto.dot(_camDir);
      const distFromCam = _toPhoto.length();

      // 카메라 뒤쪽이거나 너무 먼 사진 → 재배치
      const shouldRecycle = (ahead < -recycleThreshold) || (distFromCam > maxDist);

      if (shouldRecycle && recycledThisFrame < maxRecyclePerFrame) {
        recycledThisFrame++;
        recycleSeed.current++;
        const s = recycleSeed.current;

        // 카메라 앞쪽 다양한 깊이에 재배치
        const spawnDist = spawnNear + rand(s + 4) * (spawnFar - spawnNear);
        const offsetR = (rand(s + 1) - 0.5) * spreadW;
        const offsetU = (rand(s + 2) - 0.5) * spreadH;
        const offsetD = (rand(s + 3) - 0.5) * spawnFar * 0.15;

        pos[0] = target.x + _camDir.x * spawnDist + _right.x * offsetR + _camUp.x * offsetU + _camDir.x * offsetD;
        pos[1] = target.y + _camDir.y * spawnDist + _right.y * offsetR + _camUp.y * offsetU + _camDir.y * offsetD;
        pos[2] = target.z + _camDir.z * spawnDist + _right.z * offsetR + _camUp.z * offsetU + _camDir.z * offsetD;

        // 페이드인 시작 (투명에서 시작)
        opacities.current[i] = 0;
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (mat) { mat.transparent = true; mat.opacity = 0; }
      }

      // 페이드인 처리
      const opacity = opacities.current[i];
      if (opacity !== undefined && opacity < 1) {
        opacities.current[i] = Math.min(1, opacity + delta * 2.5);
        const mat = mesh.material as THREE.MeshBasicMaterial;
        if (mat) {
          mat.transparent = opacities.current[i] < 1;
          mat.opacity = opacities.current[i];
        }
      }

      mesh.position.set(pos[0], pos[1], pos[2]);

      // 텍스처 로딩 전이면 숨김 (정사각형 렌더링 방지)
      const bw = mesh.userData.baseWidth;
      const bh = mesh.userData.baseHeight;
      if (!bw || !bh) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;

      // 거리 기반 스케일
      const distanceScale = Math.min(1 + distFromCam / 150, 3);
      const hoverScale = mesh.userData.hovered ? 1.1 : 1;

      mesh.scale.set(
        bw * distanceScale * hoverScale,
        bh * distanceScale * hoverScale,
        1
      );
    }
  });

  return (
    <>
      {validPhotos.map((photo, i) => (
        <Suspense key={photo.id} fallback={null}>
          <PhotoFrame 
            photo={photo} 
            meshRef={{ 
              get current() { return meshRefs.current[i] ?? null; },
              set current(v: THREE.Mesh | null) { meshRefs.current[i] = v ?? null; }
            } as React.RefObject<THREE.Mesh | null>}
            onClick={() => onPhotoClick(photo.id)} 
            loadDelay={i * 10}
          />
        </Suspense>
      ))}
    </>
  );
}

// ============================================
// 메인 컴포넌트
// ============================================
export function Gallery3DView() {
  const navigate = useNavigate();
  const photos = usePhotosStore((state) => state.photos);
  const isLoading = usePhotosStore((state) => state.isLoading);
  const [showHelp, setShowHelp] = useState(true);
  const controlsRef = useRef<any>(null);
  
  useEffect(() => {
    const timer = setTimeout(() => setShowHelp(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  if (isLoading) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-white">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (photos.length === 0) {
    return (
      <div className="h-[calc(100vh-4rem)] flex items-center justify-center bg-white">
        <p className="text-gray-500">표시할 사진이 없습니다</p>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-4rem)] relative bg-white">
      <Canvas camera={{ position: [0, 0, 100], fov: 50 }}>
        <ambientLight intensity={1} />
        <color attach="background" args={['#ffffff']} />
        <OrbitControls 
          ref={controlsRef}
          enableDamping 
          dampingFactor={0.15}
          enablePan={false} // 사용자 정의 팬 로직 사용
          enableRotate={false}
          mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
          minDistance={15}
          maxDistance={10000}
          maxPolarAngle={Math.PI * 0.75}
          minPolarAngle={Math.PI * 0.25}
        />
        <CameraPan controlsRef={controlsRef} />
        <Gallery3DScene photos={photos} onPhotoClick={(id) => navigate(`/photo/${id}`)} controlsRef={controlsRef} />
      </Canvas>
      
      <div className="absolute top-4 left-4 bg-black/60 text-white px-3 py-1.5 rounded text-sm">
        {photos.length}장
      </div>
      
      {showHelp && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full text-sm">
          드래그: 이동 | 스크롤: 줌
        </div>
      )}
    </div>
  );
}
