/**
 * Main App Component
 */

import { Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { GridView } from './components/GridView';
import { MapView } from './components/MapView';
import { DestinationsView } from './components/DestinationsView';
import { PhotoDetail } from './components/PhotoDetail';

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
        
        {/* Photo detail (modal overlay) */}
        <Route path="photo/:photoId" element={<PhotoDetail />} />
        
        {/* About page */}
        <Route path="about" element={<div className="p-8 text-center text-gray-500">About page coming soon...</div>} />
      </Route>
    </Routes>
  );
}

export default App;
