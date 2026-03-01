/**
 * Main Layout Component
 * Header navigation + content outlet
 */

import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { usePhotosStore } from '../store';

export function Layout() {
  const location = useLocation();
  const fetchPhotos = usePhotosStore((state) => state.fetchPhotos);

  // Fetch photos on mount
  useEffect(() => {
    fetchPhotos();
  }, [fetchPhotos]);

  // Determine active tab based on path
  const isArchive = location.pathname.startsWith('/archive') || location.pathname === '/';
  const isMap = location.pathname === '/archive/map';
  const isDestinations = location.pathname === '/destinations';
  const isClusters = location.pathname === '/clusters';
  const isGalleryCluster = location.pathname === '/gallery3d-clusters';
  const isJourney = location.pathname === '/journey';
  const isSmartGrid = location.pathname === '/smart-grid';
  const isMobile = location.pathname === '/mobile';

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <NavLink to="/" className="text-xl font-semibold tracking-tight text-gray-900">
              Archive
            </NavLink>

            {/* Navigation - 모든 메뉴를 하나의 줄에 */}
            <nav className="flex items-center gap-6">
              {isArchive && (
                <>
                  <NavLink
                    to="/archive"
                    end
                    className={({ isActive }) =>
                      `text-sm ${isActive && !isMap ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                    }
                  >
                    Grid
                  </NavLink>
                  <NavLink
                    to="/archive/map"
                    className={({ isActive }) =>
                      `text-sm ${isActive ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                    }
                  >
                    Map
                  </NavLink>
                  <span className="text-gray-300">|</span>
                </>
              )}
              <NavLink
                to="/archive"
                className={({ isActive }) =>
                  `text-sm ${(isActive || isArchive) && !isDestinations ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Archive
              </NavLink>
              <NavLink
                to="/destinations"
                className={({ isActive }) =>
                  `text-sm ${isActive ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Destinations
              </NavLink>
              <NavLink
                to="/clusters"
                className={({ isActive }) =>
                  `text-sm ${isActive || isClusters ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Clusters
              </NavLink>
              <NavLink
                to="/gallery3d"
                className={({ isActive }) =>
                  `text-sm ${isActive ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                3D Gallery
              </NavLink>
              <NavLink
                to="/gallery3d-clusters"
                className={({ isActive }) =>
                  `text-sm ${isActive || isGalleryCluster ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                3D Clusters
              </NavLink>
              <NavLink
                to="/journey"
                className={({ isActive }) =>
                  `text-sm ${isActive || isJourney ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Journey
              </NavLink>
              <NavLink
                to="/smart-grid"
                className={({ isActive }) =>
                  `text-sm ${isActive || isSmartGrid ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Smart Grid
              </NavLink>
              <NavLink
                to="/mobile"
                className={({ isActive }) =>
                  `text-sm ${isActive || isMobile ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                Mobile
              </NavLink>
              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `text-sm ${isActive ? 'font-bold text-gray-900' : 'text-gray-500 hover:text-gray-900'}`
                }
              >
                About
              </NavLink>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ paddingTop: '4rem' }}>
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Seungjae. All rights reserved.
      </footer>
    </div>
  );
}
