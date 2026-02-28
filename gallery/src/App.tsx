/**
 * Main App Component
 */

import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { GridView } from './components/GridView';
import { MapView } from './components/MapView';
import { DestinationsView } from './components/DestinationsView';
import { Gallery3DView } from './components/Gallery3DView';
import { ClusterView } from './components/ClusterView';
import { Gallery3DClusterView } from './components/Gallery3DClusterView';
import { PhotoDetail } from './components/PhotoDetail';
import { JourneyLightView } from './components/JourneyLightView';
import { SmartGridView } from './components/SmartGridView';

function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        {/* Default redirect to archive/grid */}
        <Route index element={<Navigate to="/archive" replace />} />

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
