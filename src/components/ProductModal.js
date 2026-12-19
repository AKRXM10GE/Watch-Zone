import React, { useState, useEffect, useCallback } from 'react';
import { apiRequest } from '../api';
import './ProductModal.css';

const PLACEHOLDER = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23231f1a'/%3E%3Ccircle cx='200' cy='200' r='90' stroke='%238b6914' stroke-width='1.5' fill='none' opacity='0.45'/%3E%3Ccircle cx='200' cy='200' r='75' stroke='%238b6914' stroke-width='1' fill='none' stroke-dasharray='4 4' opacity='0.35'/%3E%3Cline x1='200' y1='125' x2='200' y2='202' stroke='%23c9a24b' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='200' y1='200' x2='240' y2='200' stroke='%239c907e' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='200' cy='200' r='4' fill='%23c9a24b'/%3E%3C/svg%3E`;

function PriceSparkline({ history }) {
  if (!history || history.length === 0) return null;
  const prices = history.map(h => h.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const w = 220;
  const h = 44;

  const points = history.map((pt, idx) => {
    const x = history.length === 1 ? w / 2 : (idx / (history.length - 1)) * (w - 16) + 8;
    const y = h - 8 - ((pt.price - min) / span) * (h - 16);
    return `${x},${y}`;
  }).join(' ');

  return (
    <div className="sparkline-box">
      <div className="sparkline-head">
        <span>Price History ({history.length} {history.length === 1 ? 'record' : 'records'})</span>
        <span>${min.toLocaleString()} – ${max.toLocaleString()}</span>
      </div>
      <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} className="sparkline-svg">
        {history.length > 1 && (
          <polyline fill="none" stroke="var(--bronze)" strokeWidth="2" points={points} />
        )}
        {history.map((pt, idx) => {
          const x = history.length === 1 ? w / 2 : (idx / (history.length - 1)) * (w - 16) + 8;
          const y = h - 8 - ((pt.price - min) / span) * (h - 16);
          return <circle key={pt.id} cx={x} cy={y} r="3" fill="var(--bronze-light)" />;
        })}
      </svg>
    </div>
  );
}

export default function ProductModal({
  product,
  user,
  onClose,
  onDeleted,
  onSelectProduct,
  onEditProduct,
  isFavorited,
  onToggleFavorite,
  onOpenAuth,
}) {
  const [detail, setDetail] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [priceHistory, setPriceHistory] = useState([]);
  const [related, setRelated] = useState([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const [imgErr, setImgErr] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const loadDetail = useCallback(async (id) => {
    setLoadingDetail(true);
    try {
      const data = await apiRequest(`/api/products/${id}`);
      setDetail(data.product);
      setReviews(data.reviews || []);
      setPriceHistory(data.price_history || []);
      setRelated(data.related || []);
    } catch {
      setDetail(product);
    } finally {
      setLoadingDetail(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    setImgErr(false);
    setShowConfirm(false);
    setReviewError('');
    setDetail(product);
    loadDetail(product.id);
  }, [product, loadDetail]);

  useEffect(() => {
    if (!product) return;
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [product, onClose]);

  if (!product) return null;

  const active = detail || product;
  const imgSrc = (active.image && !imgErr) ? active.image : PLACEHOLDER;
  const price = Number(active.price).toLocaleString('en-US', { minimumFractionDigits: 2 });
  const addedDate = active.created_at
    ? new Date(active.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  const canModify = user && (user.role === 'admin' || active.created_by === user.id || active.created_by == null);

  async function confirmDelete() {
    setDeleting(true);
    setShowConfirm(false);
    try {
      await apiRequest(`/api/products/${active.id}`, { method: 'DELETE' });
      onDeleted();
      onClose();
    } catch (err) {
      alert(err.message || 'Unable to delete watch.');
    } finally {
      setDeleting(false);
    }
  }

  async function handleReviewSubmit(e) {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    setReviewError('');
    setSubmittingReview(true);
    try {
      await apiRequest(`/api/products/${active.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating, comment }),
      });
      setComment('');
      setRating(5);
      await loadDetail(active.id);
      onDeleted(); // refresh catalog rating counts
    } catch (err) {
      setReviewError(err.message || 'Could not post review.');
    } finally {
      setSubmittingReview(false);
    }
  }

  async function handleDeleteReview(revId) {
    try {
      await apiRequest(`/api/reviews/${revId}`, { method: 'DELETE' });
      await loadDetail(active.id);
      onDeleted();
    } catch (err) {
      alert(err.message || 'Unable to delete review.');
    }
  }

  const stock = active.stock ?? 5;
  const stockLabel = stock <= 0 ? 'Sold Out' : stock <= 2 ? `Low Stock (${stock} left)` : `In Stock (${stock})`;
  const stockClass = stock <= 0 ? 'stock--out' : stock <= 2 ? 'stock--low' : 'stock--in';

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-watch-title"
    >
      <div className="modal-card modal-card--wide" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>

        <div className="modal-top-grid">
          <div className="modal-media">
            <img
              src={imgSrc}
              alt={active.name}
              className="modal-image"
              onError={() => setImgErr(true)}
            />
            <span className="modal-ref">Ref. #{String(active.id).padStart(3, '0')}</span>
            <span className={`stock-pill stock-pill--floating ${stockClass}`}>{stockLabel}</span>
          </div>

          <div className="modal-content">
            <span className="modal-eyebrow">{active.brand || 'Independent'} · {active.category || 'Luxury'}</span>
            <h2 id="modal-watch-title" className="modal-title">{active.name}</h2>

            <div className="modal-price-row">
              <div className="modal-price">${price}</div>
              {active.review_count > 0 && (
                <div className="modal-rating-pill">
                  ★ {active.avg_rating} <span>({active.review_count} {active.review_count === 1 ? 'review' : 'reviews'})</span>
                </div>
              )}
            </div>

            <div className="modal-divider" />

            <p className="modal-desc">{active.description}</p>

            <div className="modal-specs-grid">
              <div className="modal-meta-item">
                <span className="modal-meta-label">Movement</span>
                <span className="modal-meta-value">{active.movement || 'Automatic'}</span>
              </div>
              <div className="modal-meta-item">
                <span className="modal-meta-label">Case Size</span>
                <span className="modal-meta-value">{active.case_size || '40mm'}</span>
              </div>
              <div className="modal-meta-item">
                <span className="modal-meta-label">Category</span>
                <span className="modal-meta-value">{active.category || 'Luxury'}</span>
              </div>
              {addedDate && (
                <div className="modal-meta-item">
                  <span className="modal-meta-label">Listed On</span>
                  <span className="modal-meta-value">{addedDate}</span>
                </div>
              )}
            </div>

            <PriceSparkline history={priceHistory} />

            <div className="modal-actions">
              <button
                className={`modal-fav-btn ${isFavorited ? 'modal-fav-btn--active' : ''}`}
                onClick={() => onToggleFavorite(active.id)}
              >
                {isFavorited ? '♥ Saved in Watchlist' : '♡ Save to Watchlist'}
              </button>

              {canModify && onEditProduct && (
                <button className="modal-edit-btn" onClick={() => { onClose(); onEditProduct(active); }}>
                  Edit
                </button>
              )}

              {canModify && (
                !showConfirm ? (
                  <button
                    className="modal-delete-btn"
                    onClick={() => setShowConfirm(true)}
                    disabled={deleting}
                  >
                    {deleting ? 'Removing…' : 'Remove'}
                  </button>
                ) : (
                  <div className="modal-confirm">
                    <span>Confirm?</span>
                    <button className="confirm-yes" onClick={confirmDelete}>Yes</button>
                    <button className="confirm-no" onClick={() => setShowConfirm(false)}>No</button>
                  </div>
                )
              )}
            </div>
          </div>
        </div>

        {/* Reviews & Related Section */}
        <div className="modal-bottom">
          <div className="modal-reviews">
            <h3 className="modal-subhead">Collector Reviews {loadingDetail && '…'}</h3>

            <form className="review-form" onSubmit={handleReviewSubmit}>
              <div className="review-stars">
                {[1, 2, 3, 4, 5].map(star => (
                  <button
                    key={star}
                    type="button"
                    className={`star-btn ${star <= rating ? 'star-btn--on' : ''}`}
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} stars`}
                  >
                    ★
                  </button>
                ))}
                <span className="star-label">{rating}/5</span>
              </div>
              <div className="review-input-row">
                <input
                  type="text"
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder={user ? 'Share your thoughts on this timepiece…' : 'Sign in to write a review…'}
                />
                <button type="submit" disabled={submittingReview}>
                  {submittingReview ? 'Posting…' : user ? 'Post Review' : 'Sign In'}
                </button>
              </div>
              {reviewError && <p className="review-err">{reviewError}</p>}
            </form>

            {reviews.length === 0 ? (
              <p className="reviews-empty">No reviews yet. Be the first collector to review this timepiece.</p>
            ) : (
              <div className="reviews-list">
                {reviews.map(r => (
                  <div key={r.id} className="review-item">
                    <div className="review-head">
                      <span className="review-avatar" style={{ background: r.avatar_color || '#8b6914' }}>
                        {r.user_name?.charAt(0).toUpperCase()}
                      </span>
                      <strong>{r.user_name}</strong>
                      <span className="review-stars-static">{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span>
                      {user && (user.role === 'admin' || user.id === r.user_id) && (
                        <button className="review-del" onClick={() => handleDeleteReview(r.id)}>Delete</button>
                      )}
                    </div>
                    <p className="review-comment">{r.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {related.length > 0 && (
            <div className="modal-related">
              <h3 className="modal-subhead">Related Timepieces</h3>
              <div className="related-grid">
                {related.map(rel => (
                  <button
                    key={rel.id}
                    className="related-card"
                    onClick={() => onSelectProduct(rel)}
                  >
                    <img src={rel.image || PLACEHOLDER} alt={rel.name} />
                    <div className="related-info">
                      <span className="related-brand">{rel.brand}</span>
                      <strong>{rel.name}</strong>
                      <span className="related-price">${Number(rel.price).toLocaleString()}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
