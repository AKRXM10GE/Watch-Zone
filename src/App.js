import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest, getToken, setToken } from './api';
import Header from './components/Header';
import AddProduct from './components/AddProduct';
import ViewProducts from './components/ViewProducts';
import AuthModal from './components/AuthModal';
import CompareModal from './components/CompareModal';
import UserDashboard from './components/UserDashboard';
import AdminDashboard from './components/AdminDashboard';
import './App.css';

export default function App() {
  const [view, setView] = useState('catalog'); // 'catalog' | 'add' | 'dashboard' | 'admin'
  const [editingProduct, setEditingProduct] = useState(null);

  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('tempus_theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [favoriteIds, setFavoriteIds] = useState([]);
  const [compareList, setCompareList] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('tempus_theme', theme);
  }, [theme]);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await apiRequest('/api/notifications');
      setNotifications(data.notifications || []);
    } catch {
      // backend may be offline
    }
  }, []);

  const loadFavorites = useCallback(async () => {
    if (!getToken()) {
      setFavoriteIds([]);
      return;
    }
    try {
      const data = await apiRequest('/api/favorites');
      setFavoriteIds(data.ids || []);
    } catch {
      setFavoriteIds([]);
    }
  }, []);

  useEffect(() => {
    async function bootstrapSession() {
      if (getToken()) {
        try {
          const data = await apiRequest('/api/auth/me');
          setUser(data.user);
        } catch {
          setToken('');
          setUser(null);
        }
      }
      loadNotifications();
      loadFavorites();
    }
    bootstrapSession();
  }, [loadNotifications, loadFavorites]);

  function toggleTheme() {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  }

  function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
    loadFavorites();
    loadNotifications();
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    setFavoriteIds([]);
    if (view === 'dashboard' || view === 'admin') {
      setView('catalog');
    }
    loadNotifications();
  }

  async function handleToggleFavorite(productId) {
    if (!user) {
      setAuthOpen(true);
      return;
    }
    try {
      const res = await apiRequest(`/api/favorites/${productId}`, { method: 'POST' });
      setFavoriteIds(prev =>
        res.favorited ? [...new Set([...prev, productId])] : prev.filter(id => id !== productId)
      );
    } catch (err) {
      alert(err.message || 'Could not update watchlist.');
    }
  }

  function handleToggleCompare(product) {
    setCompareList(prev => {
      const exists = prev.some(p => p.id === product.id);
      if (exists) return prev.filter(p => p.id !== product.id);
      if (prev.length >= 3) {
        return [...prev.slice(1), product];
      }
      return [...prev, product];
    });
  }

  async function handleMarkNotificationsRead() {
    try {
      await apiRequest('/api/notifications/read', { method: 'PUT' });
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  }

  function handleNavigate(nextView) {
    if (nextView !== 'add') setEditingProduct(null);
    setView(nextView);
  }

  function handleEditProduct(product) {
    setEditingProduct(product);
    setView('add');
  }

  return (
    <div className="app">
      <Header
        activeView={view}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        user={user}
        onOpenAuth={() => setAuthOpen(true)}
        onLogout={handleLogout}
        compareCount={compareList.length}
        onOpenCompare={() => setCompareOpen(true)}
        notifications={notifications}
        onMarkNotificationsRead={handleMarkNotificationsRead}
      />

      <main className="main-content">
        {view === 'add' && (
          <AddProduct
            editingProduct={editingProduct}
            onSuccess={() => {
              setEditingProduct(null);
              setView('catalog');
              loadNotifications();
            }}
            onCancelEdit={() => {
              setEditingProduct(null);
              setView('catalog');
            }}
          />
        )}

        {view === 'catalog' && (
          <ViewProducts
            user={user}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
            compareList={compareList}
            onToggleCompare={handleToggleCompare}
            onEditProduct={handleEditProduct}
            onOpenAuth={() => setAuthOpen(true)}
          />
        )}

        {view === 'dashboard' && user && (
          <UserDashboard
            user={user}
            onUserUpdated={setUser}
            onToggleFavorite={handleToggleFavorite}
            onNavigate={handleNavigate}
          />
        )}

        {view === 'admin' && user?.role === 'admin' && (
          <AdminDashboard currentUser={user} />
        )}
      </main>

      <footer className="site-footer">
        <span>WATCH ZONE © {new Date().getFullYear()}</span>
        <span className="footer-sep">·</span>
        <span>Curated Horology &amp; Collector Platform</span>
      </footer>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      <CompareModal
        isOpen={compareOpen}
        items={compareList}
        onClose={() => setCompareOpen(false)}
        onRemove={handleToggleCompare}
        onClear={() => setCompareList([])}
      />
    </div>
  );
}
