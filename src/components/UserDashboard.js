import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api';
import './Dashboard.css';

const AVATAR_COLORS = ['#8b6914', '#1f4e5f', '#6b2d5c', '#2a6640', '#8b2020', '#334155'];

export default function UserDashboard({ user, onUserUpdated, onToggleFavorite, onNavigate }) {
  const [tab, setTab] = useState('overview'); // 'overview' | 'watchlist' | 'profile'
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);

  // Profile form state
  const [name, setName] = useState(user?.name || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarColor, setAvatarColor] = useState(user?.avatar_color || '#8b6914');
  const [newPassword, setNewPassword] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dash, favs] = await Promise.all([
        apiRequest('/api/dashboard'),
        apiRequest('/api/favorites'),
      ]);
      setStats(dash.stats);
      setActivities(dash.activities || []);
      setRecommendations(dash.recommendations || []);
      setFavorites(favs.favorites || []);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setBio(user.bio || '');
      setAvatarColor(user.avatar_color || '#8b6914');
    }
  }, [user]);

  async function handleProfileSave(e) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      const data = await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          bio,
          avatar_color: avatarColor,
          new_password: newPassword || undefined,
        }),
      });
      onUserUpdated(data.user);
      setNewPassword('');
      setProfileMsg('Profile settings saved.');
    } catch (err) {
      setProfileErr(err.message || 'Failed to update profile.');
    }
  }

  async function handleRemoveFav(id) {
    await onToggleFavorite(id);
    loadData();
  }

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <span className="dash-eyebrow">Collector Workspace</span>
          <h1 className="dash-title">Welcome, {user.name}</h1>
        </div>
        <div className="dash-tabs">
          <button className={`dash-tab ${tab === 'overview' ? 'dash-tab--active' : ''}`} onClick={() => setTab('overview')}>
            Overview
          </button>
          <button className={`dash-tab ${tab === 'watchlist' ? 'dash-tab--active' : ''}`} onClick={() => setTab('watchlist')}>
            Watchlist ({favorites.length})
          </button>
          <button className={`dash-tab ${tab === 'profile' ? 'dash-tab--active' : ''}`} onClick={() => setTab('profile')}>
            Profile &amp; Settings
          </button>
        </div>
      </div>

      {loading && !stats ? (
        <div className="dash-loading">Loading your collector dashboard…</div>
      ) : (
        <>
          {tab === 'overview' && stats && (
            <div className="dash-body">
              <div className="kpi-grid">
                <div className="kpi-card">
                  <span className="kpi-label">Saved in Watchlist</span>
                  <strong className="kpi-value">{stats.favorites_count}</strong>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Reviews Written</span>
                  <strong className="kpi-value">{stats.reviews_count}</strong>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Timepieces Listed</span>
                  <strong className="kpi-value">{stats.listed_count}</strong>
                </div>
                <div className="kpi-card">
                  <span className="kpi-label">Listed Portfolio Value</span>
                  <strong className="kpi-value">${Number(stats.listed_value).toLocaleString()}</strong>
                </div>
              </div>

              <div className="dash-two-col">
                <div className="dash-panel">
                  <div className="panel-head">
                    <h2>Recommended For You</h2>
                    <button className="panel-link" onClick={() => onNavigate('catalog')}>Browse All →</button>
                  </div>
                  {recommendations.length === 0 ? (
                    <p className="panel-empty">Save watches to your watchlist to unlock tailored recommendations.</p>
                  ) : (
                    <div className="rec-list">
                      {recommendations.map(rec => (
                        <div key={rec.id} className="rec-item" onClick={() => onNavigate('catalog')}>
                          <div>
                            <span className="rec-brand">{rec.brand} · {rec.category}</span>
                            <strong>{rec.name}</strong>
                          </div>
                          <span className="rec-price">${Number(rec.price).toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dash-panel">
                  <div className="panel-head">
                    <h2>Recent Activity</h2>
                  </div>
                  {activities.length === 0 ? (
                    <p className="panel-empty">Your recent actions will appear here.</p>
                  ) : (
                    <ul className="activity-list">
                      {activities.map((a, idx) => (
                        <li key={idx} className="activity-item">
                          <span className="activity-dot" />
                          <div>
                            <strong>{a.details || a.action}</strong>
                            <small>{new Date(a.created_at).toLocaleString()}</small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'watchlist' && (
            <div className="dash-panel">
              <div className="panel-head">
                <h2>Your Saved Watchlist</h2>
                <button className="panel-link" onClick={() => onNavigate('catalog')}>Explore Catalog →</button>
              </div>
              {favorites.length === 0 ? (
                <p className="panel-empty">Your watchlist is empty. Tap the ♥ icon on any timepiece to save it here.</p>
              ) : (
                <div className="watchlist-grid">
                  {favorites.map(w => (
                    <div key={w.id} className="watchlist-card">
                      <div className="watchlist-info">
                        <span className="rec-brand">{w.brand} · {w.category}</span>
                        <h3>{w.name}</h3>
                        <p className="watchlist-price">${Number(w.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <button className="watchlist-remove" onClick={() => handleRemoveFav(w.id)}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="dash-panel profile-panel">
              <h2>Profile &amp; Account Settings</h2>
              {profileMsg && <div className="dash-alert dash-alert--ok">{profileMsg}</div>}
              {profileErr && <div className="dash-alert dash-alert--err">{profileErr}</div>}

              <form className="profile-form" onSubmit={handleProfileSave}>
                <div className="profile-field">
                  <label>Full Name</label>
                  <input type="text" value={name} onChange={e => setName(e.target.value)} required />
                </div>

                <div className="profile-field">
                  <label>Email Address</label>
                  <input type="email" value={user.email} disabled />
                </div>

                <div className="profile-field">
                  <label>Collector Bio</label>
                  <textarea rows="3" value={bio} onChange={e => setBio(e.target.value)} placeholder="Tell us about your watch collection interests…" />
                </div>

                <div className="profile-field">
                  <label>Avatar Accent Color</label>
                  <div className="color-swatches">
                    {AVATAR_COLORS.map(c => (
                      <button
                        key={c}
                        type="button"
                        className={`swatch ${avatarColor === c ? 'swatch--active' : ''}`}
                        style={{ background: c }}
                        onClick={() => setAvatarColor(c)}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="profile-field">
                  <label>New Password (optional)</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Leave blank to keep current password"
                  />
                </div>

                <button type="submit" className="profile-save-btn">Save Profile</button>
              </form>
            </div>
          )}
        </>
      )}
    </section>
  );
}
