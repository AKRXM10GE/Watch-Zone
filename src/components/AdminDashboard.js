import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api';
import './Dashboard.css';

export default function AdminDashboard({ currentUser }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleRoleChange(userId, newRole) {
    try {
      await apiRequest(`/api/admin/users/${userId}`, {
        method: 'PUT',
        body: JSON.stringify({ role: newRole }),
      });
      loadOverview();
    } catch (err) {
      alert(err.message || 'Could not update role.');
    }
  }

  async function handleDeleteReview(revId) {
    try {
      await apiRequest(`/api/reviews/${revId}`, { method: 'DELETE' });
      loadOverview();
    } catch (err) {
      alert(err.message || 'Could not delete review.');
    }
  }

  if (loading) return <div className="dash-loading">Loading Admin Control Center…</div>;
  if (error) return <div className="dash-alert dash-alert--err">{error}</div>;
  if (!data) return null;

  const { stats, by_category, users, recent_reviews, activities } = data;
  const maxCatCount = Math.max(1, ...by_category.map(c => c.count));

  return (
    <section className="dash-section">
      <div className="dash-header">
        <div>
          <span className="dash-eyebrow">Platform Administration</span>
          <h1 className="dash-title">Admin Control Center</h1>
        </div>
        <button className="dash-tab dash-tab--active" onClick={loadOverview}>
          Refresh Data
        </button>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Total Catalog Models</span>
          <strong className="kpi-value">{stats.total_products}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Inventory Valuation</span>
          <strong className="kpi-value">${Number(stats.inventory_value).toLocaleString()}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Registered Collectors</span>
          <strong className="kpi-value">{stats.total_users}</strong>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Reviews ({stats.avg_rating} ★)</span>
          <strong className="kpi-value">{stats.total_reviews}</strong>
        </div>
      </div>

      <div className="dash-two-col">
        {/* Category Analytics */}
        <div className="dash-panel">
          <div className="panel-head">
            <h2>Catalog by Category</h2>
          </div>
          <div className="bar-chart">
            {by_category.map(c => (
              <div key={c.category} className="bar-row">
                <div className="bar-label">
                  <span>{c.category}</span>
                  <span>{c.count} watches · avg ${Number(c.avg_price).toLocaleString()}</span>
                </div>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{ width: `${Math.round((c.count / maxCatCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* User Management */}
        <div className="dash-panel">
          <div className="panel-head">
            <h2>User Management</h2>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Role</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong></td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        className="role-select"
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        onChange={e => handleRoleChange(u.id, e.target.value)}
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="dash-two-col" style={{ marginTop: '1.5rem' }}>
        {/* Review Moderation */}
        <div className="dash-panel">
          <div className="panel-head">
            <h2>Review Moderation</h2>
          </div>
          {recent_reviews.length === 0 ? (
            <p className="panel-empty">No collector reviews posted yet.</p>
          ) : (
            <div className="mod-list">
              {recent_reviews.map(r => (
                <div key={r.id} className="mod-item">
                  <div>
                    <strong>{r.product_name}</strong> · <span>{r.user_name}</span> · <span className="card-rating">★ {r.rating}</span>
                    <p>{r.comment}</p>
                  </div>
                  <button className="watchlist-remove" onClick={() => handleDeleteReview(r.id)}>Delete</button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity Monitor */}
        <div className="dash-panel">
          <div className="panel-head">
            <h2>System Activity Log</h2>
          </div>
          <ul className="activity-list">
            {activities.map(a => (
              <li key={a.id} className="activity-item">
                <span className="activity-dot" />
                <div>
                  <strong>{a.details || a.action}</strong>
                  <small>{a.user_name || 'Guest'} · {new Date(a.created_at).toLocaleString()}</small>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
