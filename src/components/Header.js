import React, { useState, useRef, useEffect } from 'react';
import './Header.css';

export default function Header({
  activeView,
  onNavigate,
  theme,
  onToggleTheme,
  user,
  onOpenAuth,
  onLogout,
  compareCount,
  onOpenCompare,
  notifications,
  onMarkNotificationsRead,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  useEffect(() => {
    function handleClickOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function navTo(view) {
    onNavigate(view);
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <div className="header-top-bar">
        <span className="header-marquee-text">
          WATCH ZONE · Curated Luxury &amp; Vintage Timepieces · Verified Provenance &amp; Price Tracking
        </span>
      </div>

      <div className="header-main">
        <div className="header-inner">
          <button
            className="mobile-menu-btn"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle menu"
          >
            <span className={`burger ${menuOpen ? 'burger--open' : ''}`}>
              <span /><span /><span />
            </span>
          </button>

          <button className="brand" onClick={() => navTo('catalog')} aria-label="Watch Zone Home">
            <span className="brand-name">WATCH ZONE</span>
            <span className="brand-sub">Horology &amp; Collector Platform</span>
          </button>

          <nav className={`nav ${menuOpen ? 'nav--open' : ''}`} role="navigation">
            <button
              className={`nav-btn ${activeView === 'catalog' ? 'nav-btn--active' : ''}`}
              onClick={() => navTo('catalog')}
            >
              <span className="nav-btn-inner">Explore</span>
            </button>

            <button
              className={`nav-btn ${compareCount > 0 ? 'nav-btn--highlight' : ''}`}
              onClick={() => { onOpenCompare(); setMenuOpen(false); }}
            >
              <span className="nav-btn-inner">
                Compare {compareCount > 0 && <span className="nav-badge">{compareCount}</span>}
              </span>
            </button>

            {user && (
              <button
                className={`nav-btn ${activeView === 'dashboard' ? 'nav-btn--active' : ''}`}
                onClick={() => navTo('dashboard')}
              >
                <span className="nav-btn-inner">Dashboard</span>
              </button>
            )}

            {user?.role === 'admin' && (
              <button
                className={`nav-btn ${activeView === 'admin' ? 'nav-btn--active' : ''}`}
                onClick={() => navTo('admin')}
              >
                <span className="nav-btn-inner">Admin</span>
              </button>
            )}

            <button
              className={`nav-btn nav-btn--cta ${activeView === 'add' ? 'nav-btn--active' : ''}`}
              onClick={() => navTo('add')}
            >
              <span className="nav-btn-inner">+ Add Watch</span>
            </button>
          </nav>

          <div className="header-utils">
            {/* Notifications */}
            <div className="notif-wrap" ref={notifRef}>
              <button
                className="icon-btn"
                onClick={() => setNotifOpen(o => !o)}
                aria-label="Notifications"
                title="Notifications"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {unreadCount > 0 && <span className="notif-dot">{unreadCount}</span>}
              </button>

              {notifOpen && (
                <div className="notif-popover">
                  <div className="notif-head">
                    <span>Notifications</span>
                    {user && unreadCount > 0 && (
                      <button className="notif-read-btn" onClick={onMarkNotificationsRead}>
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="notif-list">
                    {notifications.length === 0 ? (
                      <p className="notif-empty">No notifications yet.</p>
                    ) : (
                      notifications.slice(0, 6).map(n => (
                        <div key={n.id} className={`notif-item ${!n.is_read ? 'notif-item--unread' : ''}`}>
                          <strong>{n.title}</strong>
                          <p>{n.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              className="icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="4"/>
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>

            {/* Auth / User */}
            {user ? (
              <div className="user-pill">
                <button
                  className="user-avatar-btn"
                  onClick={() => navTo('dashboard')}
                  title={`${user.name} (${user.role})`}
                >
                  <span className="user-avatar" style={{ background: user.avatar_color || '#8b6914' }}>
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="user-name-label">{user.name.split(' ')[0]}</span>
                </button>
                <button className="logout-btn" onClick={onLogout} title="Sign Out" aria-label="Sign Out">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                    <polyline points="16 17 21 12 16 7"/>
                    <line x1="21" y1="12" x2="9" y2="12"/>
                  </svg>
                </button>
              </div>
            ) : (
              <button className="signin-btn" onClick={onOpenAuth}>
                Sign In
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="header-rule" />
    </header>
  );
}
