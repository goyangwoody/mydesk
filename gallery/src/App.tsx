/**
 * Main App Component
 */

import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { MobileLayout } from './components/MobileLayout';
import { GridView } from './components/GridView';
import { MapView } from './components/MapView';
import { DestinationsView } from './components/DestinationsView';
import { Gallery3DView } from './components/Gallery3DView';
import { ClusterView } from './components/ClusterView';
import { Gallery3DClusterView } from './components/Gallery3DClusterView';
import { PhotoDetail } from './components/PhotoDetail';
import { JourneyLightView } from './components/JourneyLightView';
import { SmartGridView } from './components/SmartGridView';
import { MobileGridView } from './components/MobileGridView';
import { MobileMainView } from './components/MobileMainView';
import { MobileCityDetailView } from './components/MobileCityDetailView';

function App() {
  return (
    <Routes>
      {/* ── Mobile routes ── */}
      <Route path="/m" element={<MobileLayout />}>
        <Route index element={<MobileMainView />} />
        <Route path="city/:cityName" element={<MobileCityDetailView />} />
        {/* Remaining mobile routes:
            /m/map, /m/grid, /m/photo/:photoId, /m/about */}
      </Route>

      {/* ── Desktop routes ── */}
      <Route path="/" element={<Layout />}>
        {/* 프로덕션: 모바일로 리다이렉트 / 개발: archive */}
        <Route index element={<Navigate to="/m" replace />} />

        {/* Archive views */}
        <Route path="archive" element={<GridView />} />
        <Route path="archive/map" element={<MapView />} />

        {/* Destinations view - Split-Flap Board */}
        <Route path="destinations" element={<DestinationsView />} />

        {/* 3D Gallery */}
        <Route path="gallery3d" element={<Gallery3DView />} />

        {/* 3D Clustered Gallery */}
        <Route path="gallery3d-clusters" element={<Gallery3DClusterView />} />

        {/* Journey Light View */}
        <Route path="journey" element={<JourneyLightView />} />

        {/* Smart Grid View (Premium Mobile) */}
        <Route path="smart-grid" element={<SmartGridView />} />

        {/* Mobile Grid View */}
        <Route path="mobile" element={<MobileGridView />} />

        {/* Clustered view */}
        <Route path="clusters" element={<ClusterView />} />

        {/* Photo detail (modal overlay) */}
        <Route path="photo/:photoId" element={<PhotoDetail />} />

        {/* About page */}
        <Route path="about" element={<div className="p-8 text-center text-gray-500">About page coming soon...</div>} />
      </Route>
    </Routes>
  );
}

export default App;
