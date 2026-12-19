import React, { useState } from 'react';
import { apiRequest } from '../api';
import './ProductCard.css';

const PLACEHOLDER = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23231f1a'/%3E%3Ccircle cx='200' cy='200' r='90' stroke='%238b6914' stroke-width='1.5' fill='none' opacity='0.45'/%3E%3Ccircle cx='200' cy='200' r='75' stroke='%238b6914' stroke-width='1' fill='none' stroke-dasharray='4 4' opacity='0.35'/%3E%3Cline x1='200' y1='125' x2='200' y2='202' stroke='%23c9a24b' stroke-width='2.5' stroke-linecap='round'/%3E%3Cline x1='200' y1='200' x2='240' y2='200' stroke='%239c907e' stroke-width='2' stroke-linecap='round'/%3E%3Ccircle cx='200' cy='200' r='4' fill='%23c9a24b'/%3E%3C/svg%3E`;

function getStockBadge(stock) {
  if (stock <= 0) return { label: 'Sold Out', cls: 'stock--out' };
  if (stock <= 2) return { label: `Low Stock (${stock})`, cls: 'stock--low' };
  return { label: 'In Stock', cls: 'stock--in' };
}

export default function ProductCard({
  product,
  searchQuery,
  layout,
  index,
  onDeleted,
  onSelect,
  isFavorited,
  onToggleFavorite,
  isCompared,
  onToggleCompare,
  canDelete,
}) {
  const [deleting, setDeleting] = useState(false);
  const [imgErr, setImgErr] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const isMatch = searchQuery &&
    product.name.toLowerCase().startsWith(searchQuery.toLowerCase());

  const stockInfo = getStockBadge(product.stock ?? 5);
  const imgSrc = (product.image && !imgErr) ? product.image : PLACEHOLDER;
  const price = Number(product.price).toLocaleString('en-US', { minimumFractionDigits: 2 });

  async function confirmDelete() {
    setDeleting(true);
    setShowConfirm(false);
    try {
      await apiRequest(`/api/products/${product.id}`, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      alert(err.message || 'Unable to remove watch.');
    } finally {
      setDeleting(false);
    }
  }

  function handleCardClick() {
    if (onSelect) onSelect(product);
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleCardClick();
    }
  }

  if (layout === 'list') {
    return (
      <article
        className={`product-card product-card--list ${isMatch ? 'product-card--match' : ''}`}
        style={{ animationDelay: `${index * 0.04}s` }}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="button"
        aria-label={`View details for ${product.name}`}
      >
        <div className="list-image-wrap">
          <img src={imgSrc} alt={product.name} className="list-image" loading="lazy" onError={() => setImgErr(true)} />
        </div>
        <div className="list-body">
          <div className="card-meta-row">
            <span className="card-brand-tag">{product.brand || 'Independent'} · {product.category || 'Luxury'}</span>
            <span className={`stock-pill ${stockInfo.cls}`}>{stockInfo.label}</span>
          </div>
          <h2 className="list-name">{product.name}</h2>
          <p className="list-desc">{product.description}</p>
          <div className="card-specs-inline">
            <span>{product.movement || 'Automatic'}</span>
            <span>·</span>
            <span>{product.case_size || '40mm'}</span>
            {product.review_count > 0 && (
              <>
                <span>·</span>
                <span className="card-rating">★ {product.avg_rating} ({product.review_count})</span>
              </>
            )}
          </div>
        </div>
        <div className="list-footer" onClick={e => e.stopPropagation()}>
          <span className="list-price">${price}</span>
          <div className="list-action-btns">
            <button
              className={`mini-icon-btn ${isFavorited ? 'mini-icon-btn--active' : ''}`}
              onClick={() => onToggleFavorite(product.id)}
              title={isFavorited ? 'Remove from Watchlist' : 'Save to Watchlist'}
              aria-label="Toggle Watchlist"
            >
              ♥
            </button>
            <button
              className={`mini-icon-btn ${isCompared ? 'mini-icon-btn--active' : ''}`}
              onClick={() => onToggleCompare(product)}
              title={isCompared ? 'Remove from Compare' : 'Add to Compare'}
              aria-label="Toggle Compare"
            >
              ⚖
            </button>
            {canDelete && (
              !showConfirm ? (
                <button className="card-delete" onClick={() => setShowConfirm(true)} disabled={deleting}>
                  {deleting ? '…' : 'Remove'}
                </button>
              ) : (
                <div className="confirm-wrap">
                  <button className="confirm-yes" onClick={confirmDelete}>Yes</button>
                  <button className="confirm-no" onClick={() => setShowConfirm(false)}>No</button>
                </div>
              )
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`product-card ${isMatch ? 'product-card--match' : ''}`}
      style={{ animationDelay: `${index * 0.04}s` }}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="button"
      aria-label={`View details for ${product.name}`}
    >
      {isMatch && <span className="match-badge">Top Match</span>}

      <div className="card-image-wrap">
        <img src={imgSrc} alt={product.name} className="card-image" loading="lazy" onError={() => setImgErr(true)} />
        <span className={`stock-pill stock-pill--floating ${stockInfo.cls}`}>{stockInfo.label}</span>

        <div className="card-quick-actions" onClick={e => e.stopPropagation()}>
          <button
            className={`quick-action-btn ${isFavorited ? 'quick-action-btn--fav' : ''}`}
            onClick={() => onToggleFavorite(product.id)}
            title={isFavorited ? 'Remove from Watchlist' : 'Save to Watchlist'}
            aria-label="Toggle Watchlist"
          >
            ♥
          </button>
          <button
            className={`quick-action-btn ${isCompared ? 'quick-action-btn--cmp' : ''}`}
            onClick={() => onToggleCompare(product)}
            title={isCompared ? 'Remove from Compare' : 'Add to Compare'}
            aria-label="Toggle Compare"
          >
            ⚖
          </button>
        </div>

        {canDelete && (
          <div className="card-overlay" onClick={e => e.stopPropagation()}>
            {!showConfirm ? (
              <button className="overlay-delete" onClick={() => setShowConfirm(true)} disabled={deleting}>
                {deleting ? '…' : 'Remove from Catalog'}
              </button>
            ) : (
              <div className="confirm-overlay">
                <span>Confirm removal?</span>
                <div className="confirm-btns">
                  <button className="confirm-yes" onClick={confirmDelete}>Yes</button>
                  <button className="confirm-no" onClick={() => setShowConfirm(false)}>Cancel</button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card-body">
        <div className="card-meta-row">
          <span className="card-brand-tag">{product.brand || 'Independent'} · {product.category || 'Luxury'}</span>
          {product.review_count > 0 && (
            <span className="card-rating">★ {product.avg_rating} ({product.review_count})</span>
          )}
        </div>
        <h2 className="card-name">{product.name}</h2>
        <p className="card-desc">{product.description}</p>
        <div className="card-footer">
          <span className="card-price">${price}</span>
          <span className="card-arrow">Details →</span>
        </div>
      </div>
    </article>
  );
}
