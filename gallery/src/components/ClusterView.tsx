import { useMemo, useState } from 'react';
import { usePhotosStore } from '../store';
import type { Photo } from '../types';

function buildDateClusters(photos: Photo[]) {
  const map = new Map<string, Photo[]>();
  photos.forEach((photo) => {
    const key = photo.captureDate ? photo.captureDate.slice(0, 7) : 'Unknown date';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(photo);
  });

  return Array.from(map.entries())
    .map(([key, items]) => ({ key, label: key, photos: items }))
    .sort((a, b) => (a.key < b.key ? 1 : -1));
}

function buildPlaceClusters(photos: Photo[]) {
  const map = new Map<string, Photo[]>();
  photos.forEach((photo) => {
    const loc = photo.location?.city;
    const key = loc ? `${loc.name}${loc.region ? `, ${loc.region}` : ''}, ${loc.country}` : 'Unknown place';
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(photo);
  });

  return Array.from(map.entries())
    .map(([key, items]) => ({ key, label: key, photos: items }))
    .sort((a, b) => b.photos.length - a.photos.length || a.label.localeCompare(b.label));
}

function ClusterGrid({ clusters }: { clusters: { key: string; label: string; photos: Photo[] }[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {clusters.map((cluster) => {
        const samples = cluster.photos.slice(0, 3);
        return (
          <div key={cluster.key} className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-gray-900">{cluster.label}</div>
              <div className="text-xs text-gray-500">{cluster.photos.length}장</div>
            </div>
            <div className="flex gap-2 overflow-hidden">
              {samples.map((p) => (
                <img
                  key={p.id}
                  src={p.assets.small || p.assets.medium}
                  alt={p.originalFilename || p.id}
                  className="h-20 w-full object-cover rounded"
                  loading="lazy"
                />
              ))}
              {samples.length === 0 && (
                <div className="text-sm text-gray-400">이미지가 없습니다</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ClusterView() {
  const photos = usePhotosStore((state) => state.photos);
  const isLoading = usePhotosStore((state) => state.isLoading);
  const [mode, setMode] = useState<'date' | 'place'>('date');

  const clusters = useMemo(() => {
    if (mode === 'date') return buildDateClusters(photos);
    return buildPlaceClusters(photos);
  }, [mode, photos]);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-white">
      <div className="max-w-6xl mx-auto px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Photo Clusters</h1>
            <p className="text-sm text-gray-500">날짜 또는 장소별로 사진을 묶어서 확인하세요.</p>
          </div>
          <div className="flex gap-2">
            <button
              className={`px-3 py-1 rounded text-sm border ${mode === 'date' ? 'bg-gray-900 text-white border-gray-900' : 'text-gray-700 border-gray-300'}`}
              onClick={() => setMode('date')}
            >
              날짜별
            </button>
            <button
              className={`px-3 py-1 rounded text-sm border ${mode === 'place' ? 'bg-gray-900 text-white border-gray-900' : 'text-gray-700 border-gray-300'}`}
              onClick={() => setMode('place')}
            >
              공간별
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="h-64 flex items-center justify-center text-gray-500">로딩 중...</div>
        ) : clusters.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-gray-400">표시할 사진이 없습니다</div>
        ) : (
          <ClusterGrid clusters={clusters} />
        )}
      </div>
    </div>
  );
}
