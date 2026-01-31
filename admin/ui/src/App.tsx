/**
 * Local Admin - Photo Location Manager
 * Main application component with 3-panel layout
 */

import { useEffect, useState } from 'react';
import { PhotoListPanel, MapPreviewPanel, MetaCardPanel } from './components';
import { usePhotosStore } from './store';
import * as api from './api';
import type { StatsResponse } from './types';

// ============================================
// Header Component
// ============================================

function Header() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  
  useEffect(() => {
    const loadStats = async () => {
      const response = await api.fetchStats();
      if (response.success && response.data) {
        setStats(response.data);
      }
    };
    
    loadStats();
    
    // Refresh stats every 30 seconds
    const interval = setInterval(loadStats, 30000);
    return () => clearInterval(interval);
  }, []);
  
  return (
    <header className="h-14 bg-[var(--color-surface)] border-b border-[var(--color-border)] flex items-center justify-between px-4">
      <div className="flex items-center gap-3">
        <h1 className="text-lg font-bold">📸 Photo Admin</h1>
        <span className="text-sm text-[var(--color-text-muted)]">Location Manager</span>
      </div>
      
      {stats && (
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-text-muted)]">전체:</span>
            <span className="font-medium">{stats.total}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-text-muted)]">완료:</span>
            <span className="font-medium text-green-400">{stats.located}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[var(--color-text-muted)]">미완료:</span>
            <span className="font-medium text-orange-400">{stats.unlocated}</span>
          </div>
          
          {/* Progress bar */}
          <div className="w-32 h-2 bg-[var(--color-bg)] rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-green-500 to-green-400 transition-all duration-500"
              style={{ width: `${(stats.located / stats.total) * 100}%` }}
            />
          </div>
          <span className="text-xs text-[var(--color-text-muted)]">
            {Math.round((stats.located / stats.total) * 100)}%
          </span>
        </div>
      )}
    </header>
  );
}

// ============================================
// Main App Component
// ============================================

function App() {
  const { error } = usePhotosStore();
  
  // Connection check
  const [isConnected, setIsConnected] = useState(true);
  
  useEffect(() => {
    const checkConnection = async () => {
      try {
        const response = await fetch('/api/stats');
        setIsConnected(response.ok);
      } catch {
        setIsConnected(false);
      }
    };
    
    checkConnection();
    const interval = setInterval(checkConnection, 10000);
    return () => clearInterval(interval);
  }, []);
  
  if (!isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
        <div className="text-center p-8 max-w-md">
          <div className="text-6xl mb-4">🔌</div>
          <h1 className="text-xl font-bold mb-2">서버 연결 실패</h1>
          <p className="text-[var(--color-text-muted)] mb-4">
            Local Admin Server에 연결할 수 없습니다.
          </p>
          <div className="bg-[var(--color-surface)] p-4 rounded-lg text-left text-sm font-mono">
            <div className="text-[var(--color-text-muted)]"># 서버 실행</div>
            <div className="text-green-400">npm run admin:server</div>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 btn-primary"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-bg)]">
      {/* Header */}
      <Header />
      
      {/* Main 3-panel layout */}
      <main className="flex-1 flex overflow-hidden">
        {/* Left: Photo List */}
        <aside className="w-80 border-r border-[var(--color-border)] flex-shrink-0 overflow-hidden">
          <PhotoListPanel />
        </aside>
        
        {/* Center: Map Preview */}
        <section className="flex-1 min-w-0 overflow-hidden">
          <MapPreviewPanel />
        </section>
        
        {/* Right: Meta Card */}
        <aside className="w-96 border-l border-[var(--color-border)] flex-shrink-0 overflow-hidden">
          <MetaCardPanel />
        </aside>
      </main>
      
      {/* Footer */}
      <footer className="h-8 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex items-center justify-between px-4 text-xs text-[var(--color-text-muted)]">
        <div>Local Admin v1.0</div>
        <div className="flex items-center gap-4">
          <span>
            <span className="kbd">←→</span> 이동
          </span>
          <span>
            <span className="kbd">Shift</span>+클릭 범위선택
          </span>
          <span>
            <span className="kbd">Ctrl+S</span> 저장
          </span>
        </div>
      </footer>
      
      {/* Global error toast */}
      {error && (
        <div className="fixed bottom-4 right-4 p-4 bg-red-900/90 border border-red-500 rounded-lg shadow-xl max-w-sm">
          <div className="font-medium text-red-300">오류</div>
          <div className="text-sm text-red-200">{error}</div>
        </div>
      )}
    </div>
  );
}

export default App;
