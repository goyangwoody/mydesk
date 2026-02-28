import { Suspense, useMemo, useState, useEffect, useRef } from 'react';
import { Canvas, useThree, useFrame, useLoader } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useNavigate } from 'react-router-dom';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';
import * as THREE from 'three';

// 드래그 vs 클릭 구분용 공유 상태
const dragState = { didDrag: false };

// 결정론적 난수
function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// ============================================
// 개별 사진 프레임 (Gallery3DView와 동일)
// ============================================
function PhotoFrame({ photo, position, onClick, loadDelay }: {
  photo: Photo;
  position: [number, number, number];
  onClick: () => void;
  loadDelay: number;
}) {
  const [hovered, setHovered] = useState(false);
  const [shouldRender, setShouldRender] = useState(loadDelay === 0);
  const meshRef = useRef<THREE.Mesh>(null);
  const { camera } = useThree();

  const imagePath = photo.assets.small || photo.assets.medium || '';
  const texture = useLoader(THREE.TextureLoader, imagePath);

  // 실제 로드된 이미지의 비율 사용 (EXIF 회전 반영됨)
  const texW = texture.image?.naturalWidth || texture.image?.width || 4;
  const texH = texture.image?.naturalHeight || texture.image?.height || 3;
  const aspectRatio = texW / texH;
  const baseHeight = 5;
  const baseWidth = baseHeight * aspectRatio;

  // 매 프레임: 거리 기반 스케일
  useFrame(() => {
    if (!meshRef.current) return;

    const [x, y, z] = position;
    const dx = x - camera.position.x;
    const dy = y - camera.position.y;
    const dz = z - camera.position.z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

    const distanceScale = Math.min(1 + distance / 150, 3);
    const hoverScale = hovered ? 1.1 : 1;

    meshRef.current.scale.set(
      baseWidth * distanceScale * hoverScale,
      baseHeight * distanceScale * hoverScale,
      1
    );
  });

  useEffect(() => {
    if (loadDelay === 0) return;
    const timer = setTimeout(() => setShouldRender(true), loadDelay);
    return () => clearTimeout(timer);
  }, [loadDelay]);

  if (!imagePath || imagePath.includes('/original/')) return null;
  if (!shouldRender) return null;

  return (
    <mesh
      ref={meshRef}
      position={position}
      frustumCulled={false}
      onClick={(e) => {
        e.stopPropagation();
        if (!dragState.didDrag) onClick();
      }}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHovered(false); document.body.style.cursor = 'default'; }}
    >
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

// ============================================
// 카메라 팬 (드래그 판정 포함)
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
    let startX = 0;
    let startY = 0;
    const panSpeed = 0.015;
    const dragThreshold = 4;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) { e.preventDefault(); e.stopPropagation(); return; }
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
      panVec.current.set(0, 0, 0);
      panVec.current.addScaledVector(right.current, -dx * panSpeed);
      panVec.current.addScaledVector(up.current, dy * panSpeed);
      camera.position.add(panVec.current);
      controlsRef.current?.target.add(panVec.current);
    };

    const endPan = () => { if (!isPanning) return; isPanning = false; dom.style.cursor = 'default'; };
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
// 클러스터링: 도시 > 장소 2단계 계층
// ============================================
interface SubCluster {
  key: string;
  label: string;
  photos: Photo[];
}
interface CityCluster {
  cityKey: string;
  cityLabel: string;
  subClusters: SubCluster[];
  allPhotos: Photo[];
}

function groupByCity(photos: Photo[]): CityCluster[] {
  const cityMap = new Map<string, Map<string, Photo[]>>();

  photos.forEach((p) => {
    const c = p.location?.city;
    const cityKey = c ? `${c.name}${c.region ? `, ${c.region}` : ''}, ${c.country}` : 'Unknown place';
    const nearby = p.location?.nearby;
    const placeKey = nearby?.name || '(장소 미지정)';

    if (!cityMap.has(cityKey)) cityMap.set(cityKey, new Map());
    const placeMap = cityMap.get(cityKey)!;
    if (!placeMap.has(placeKey)) placeMap.set(placeKey, []);
    placeMap.get(placeKey)!.push(p);
  });

  return Array.from(cityMap.entries())
    .map(([cityKey, placeMap]) => {
      const subClusters = Array.from(placeMap.entries())
        .map(([placeKey, items]) => ({ key: `${cityKey}::${placeKey}`, label: placeKey, photos: items }))
        .sort((a, b) => b.photos.length - a.photos.length);
      const allPhotos = subClusters.flatMap((s) => s.photos);
      return { cityKey, cityLabel: cityKey, subClusters, allPhotos };
    })
    .sort((a, b) => b.allPhotos.length - a.allPhotos.length || a.cityLabel.localeCompare(b.cityLabel));
}

// ============================================
// 나선형 배치 유틸: 기존 원들과 겹치지 않는 위치 찾기
// ============================================
function spiralPlace(
  r: number,
  existingCenters: [number, number, number][],
  existingRadii: number[],
  margin: number
): [number, number, number] {
  if (existingCenters.length === 0) return [0, 0, 0];
  for (let angle = 0; angle < Math.PI * 100; angle += 0.1) {
    const spiralR = r + angle * 4;
    const cx = Math.cos(angle) * spiralR;
    const cy = Math.sin(angle) * spiralR;
    let overlaps = false;
    for (let pi = 0; pi < existingCenters.length; pi++) {
      const dx = cx - existingCenters[pi][0];
      const dy = cy - existingCenters[pi][1];
      if (Math.sqrt(dx * dx + dy * dy) < r + existingRadii[pi] + margin) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) return [cx, cy, 0];
  }
  return [existingCenters.length * 200, 0, 0];
}

// ============================================
// 레이아웃: 도시 클러스터 → 장소 서브클러스터 2단계 배치
// ============================================
function buildClusteredPositions(cities: CityCluster[]) {
  const clusterSize = (count: number) => {
    const spaceScale = Math.sqrt(count / 50);
    return {
      sx: 60 * spaceScale,
      sy: 40 * spaceScale,
      sz: 50 * spaceScale,
    };
  };

  // 1단계: 도시 중심 배치
  const cityCenters: [number, number, number][] = [];
  const cityRadii: number[] = [];

  for (let ci = 0; ci < cities.length; ci++) {
    const size = clusterSize(cities[ci].allPhotos.length);
    const r = Math.max(size.sx, size.sy) * 0.5;
    cityRadii.push(r);

    if (ci === 0) {
      cityCenters.push([0, 0, 0]);
    } else {
      cityCenters.push(spiralPlace(r, cityCenters, cityRadii.slice(0, ci), 30));
    }
  }

  // 2단계: 각 도시 내에서 장소 서브클러스터 배치
  const entries: { photo: Photo; position: [number, number, number]; loadDelay: number }[] = [];
  let globalIdx = 0;

  cities.forEach((city, ci) => {
    const cityCenter = cityCenters[ci];

    if (city.subClusters.length === 1) {
      // 서브클러스터 1개면 도시 중심에 그대로 배치
      const size = clusterSize(city.allPhotos.length);
      city.subClusters[0].photos.forEach((photo, i) => {
        const seed = i * 7 + (photo.id.charCodeAt(0) || 0);
        entries.push({
          photo,
          position: [
            cityCenter[0] + (rand(seed + 1) - 0.5) * size.sx,
            cityCenter[1] + (rand(seed + 2) - 0.5) * size.sy,
            cityCenter[2] + (rand(seed + 3) - 0.5) * size.sz,
          ],
          loadDelay: globalIdx * 10,
        });
        globalIdx++;
      });
    } else {
      // 서브클러스터 여러 개: 도시 영역 내에서 서브클러스터를 나선형 배치
      const subCenters: [number, number, number][] = [];
      const subRadii: number[] = [];

      for (let si = 0; si < city.subClusters.length; si++) {
        const sub = city.subClusters[si];
        const subSize = clusterSize(sub.photos.length);
        const sr = Math.max(subSize.sx, subSize.sy) * 0.5;
        subRadii.push(sr);

        if (si === 0) {
          subCenters.push([0, 0, 0]);
        } else {
          subCenters.push(spiralPlace(sr, subCenters, subRadii.slice(0, si), 3));
        }
      }

      city.subClusters.forEach((sub, si) => {
        const subCenter = subCenters[si];
        const subSize = clusterSize(sub.photos.length);

        sub.photos.forEach((photo, i) => {
          const seed = i * 7 + (photo.id.charCodeAt(0) || 0);
          entries.push({
            photo,
            position: [
              cityCenter[0] + subCenter[0] + (rand(seed + 1) - 0.5) * subSize.sx,
              cityCenter[1] + subCenter[1] + (rand(seed + 2) - 0.5) * subSize.sy,
              cityCenter[2] + subCenter[2] + (rand(seed + 3) - 0.5) * subSize.sz,
            ],
            loadDelay: globalIdx * 10,
          });
          globalIdx++;
        });
      });
    }
  });

  return entries;
}

// ============================================
// 씬
// ============================================
function ClusteredScene({ photos, onPhotoClick }: { photos: Photo[]; onPhotoClick: (id: string) => void }) {
  const photoData = useMemo(() => {
    const validPhotos = photos.filter((p) => {
      const path = p.assets.small || p.assets.medium;
      return path && !path.includes('/original/');
    });
    const cities = groupByCity(validPhotos);
    return buildClusteredPositions(cities);
  }, [photos]);

  return (
    <>
      {photoData.map(({ photo, position, loadDelay }) => (
        <Suspense key={photo.id} fallback={null}>
          <PhotoFrame photo={photo} position={position} onClick={() => onPhotoClick(photo.id)} loadDelay={loadDelay} />
        </Suspense>
      ))}
    </>
  );
}

// ============================================
// 메인 컴포넌트
// ============================================
export function Gallery3DClusterView() {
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
          enablePan={false}
          enableRotate={false}
          mouseButtons={{ LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
          minDistance={15}
          maxDistance={500}
          maxPolarAngle={Math.PI * 0.75}
          minPolarAngle={Math.PI * 0.25}
        />
        <CameraPan controlsRef={controlsRef} />
        <ClusteredScene photos={photos} onPhotoClick={(id) => navigate(`/photo/${id}`)} />
      </Canvas>

      <div className="absolute top-4 left-4 bg-black/60 text-white px-3 py-1.5 rounded text-sm">
        {photos.length}장 · 장소별
      </div>

      {showHelp && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full text-sm">
          드래그: 이동 | 스크롤: 줌
        </div>
      )}
    </div>
  );
}
