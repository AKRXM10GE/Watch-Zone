import React, { useState, useEffect, useRef, useCallback } from 'react';
import $ from 'jquery';
import { API_BASE } from '../api';
import ProductCard from './ProductCard';
import ProductModal from './ProductModal';
import './ViewProducts.css';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'top_rated', label: 'Top Rated' },
  { value: 'price_asc', label: 'Price: Low → High' },
  { value: 'price_desc', label: 'Price: High → Low' },
  { value: 'alpha', label: 'A → Z' },
];

const CATEGORIES = ['All', 'Diver', 'Chronograph', 'Dress', 'GMT', 'Pilot', 'Sport', 'Luxury'];
const MOVEMENTS = ['All', 'Automatic', 'Manual', 'Quartz', 'Spring Drive'];

export default function ViewProducts({
  user,
  favoriteIds,
  onToggleFavorite,
  compareList,
  onToggleCompare,
  onEditProduct,
  onOpenAuth,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [movement, setMovement] = useState('All');
  const [availability, setAvailability] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');
  const [layout, setLayout] = useState('grid');

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('wz_recent') || '[]');
    } catch {
      return [];
    }
  });

  const xhrRef = useRef(null);

  const fetchProducts = useCallback(() => {
    if (xhrRef.current) xhrRef.current.abort();
    setLoading(true);
    setError('');

    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'All') params.set('category', category);
    if (movement !== 'All') params.set('movement', movement);
    if (availability !== 'all') params.set('availability', availability);
    if (maxPrice) params.set('max_price', maxPrice);
    if (sort) params.set('sort', sort);

    const qs = params.toString();
    const url = qs ? `${API_BASE}/api/products?${qs}` : `${API_BASE}/api/products`;

    xhrRef.current = $.ajax({
      url,
      method: 'GET',
      success: (data) => {
        if (data.success) {
          setProducts(data.products);
        } else {
          setError(data.error || 'Failed to load catalog.');
        }
        setLoading(false);
      },
      error: (_xhr, status) => {
        if (status !== 'abort') {
          setError('Unable to reach Watch Zone API. Ensure the Flask backend is running on port 5000.');
          setLoading(false);
        }
      },
    });
  }, [search, category, movement, availability, maxPrice, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, search ? 180 : 0);
    return () => clearTimeout(timer);
  }, [fetchProducts, search]);

  function handleSelectProduct(prod) {
    setSelectedProduct(prod);
    setRecentlyViewed(prev => {
      const filtered = prev.filter(item => item.id !== prod.id);
      const next = [
        { id: prod.id, name: prod.name, brand: prod.brand, price: prod.price, image: prod.image, category: prod.category },
        ...filtered,
      ].slice(0, 6);
      try {
        localStorage.setItem('wz_recent', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }

  function resetFilters() {
    setSearch('');
    setCategory('All');
    setMovement('All');
    setAvailability('all');
    setMaxPrice('');
    setSort('newest');
  }

  const hasActiveFilters = search || category !== 'All' || movement !== 'All' || availability !== 'all' || maxPrice;

  return (
    <section className="catalog-section">
      {/* Editorial Hero */}
      <div className="catalog-hero">
        <div className="hero-eyebrow">Watch Zone · Curated Horology</div>
        <h1 className="hero-title">Exceptional Timepieces</h1>
        <p className="hero-sub">
          Discover mechanical mastery, track live pricing, compare specifications, and curate your personal watchlist.
        </p>

        <div className="search-wrap">
          <svg className="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.4" />
            <line x1="11" y1="11" x2="14.5" y2="14.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="search-input"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by model, brand, or complication…"
            aria-label="Search watches"
          />
          {search && (
            <button className="search-clear" onClick={() => setSearch('')} aria-label="Clear search">
              ×
            </button>
          )}
        </div>
      </div>

      {/* Category Chips */}
      <div className="filter-chips" role="group" aria-label="Categories">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            className={`filter-chip ${category === cat ? 'filter-chip--active' : ''}`}
            onClick={() => setCategory(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Toolbar & Smart Filters */}
      <div className="catalog-toolbar">
        <span className="result-count">
          {loading ? 'Loading…' : `${products.length} timepiece${products.length !== 1 ? 's' : ''}`}
        </span>

        <div className="toolbar-right">
          <select
            className="filter-select"
            value={movement}
            onChange={e => setMovement(e.target.value)}
            aria-label="Movement"
          >
            {MOVEMENTS.map(m => (
              <option key={m} value={m}>{m === 'All' ? 'All Movements' : m}</option>
            ))}
          </select>

          <select
            className="filter-select"
            value={availability}
            onChange={e => setAvailability(e.target.value)}
            aria-label="Availability"
          >
            <option value="all">All Availability</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Sold Out</option>
          </select>

          <select
            className="filter-select"
            value={maxPrice}
            onChange={e => setMaxPrice(e.target.value)}
            aria-label="Max Price"
          >
            <option value="">Any Price</option>
            <option value="1000">Under $1,000</option>
            <option value="5000">Under $5,000</option>
            <option value="10000">Under $10,000</option>
          </select>

          <div className="sort-wrap">
            <select
              className="sort-select"
              value={sort}
              onChange={e => setSort(e.target.value)}
              aria-label="Sort by"
            >
              {SORT_OPTIONS.map(o => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            <span className="sort-arrow" aria-hidden="true">↕</span>
          </div>

          <div className="layout-toggle" role="group" aria-label="Layout">
            <button
              className={`layout-btn ${layout === 'grid' ? 'layout-btn--active' : ''}`}
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <rect x="1" y="1" width="5" height="5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8" y="1" width="5" height="5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="1" y="8" width="5" height="5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8" y="8" width="5" height="5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </button>
            <button
              className={`layout-btn ${layout === 'list' ? 'layout-btn--active' : ''}`}
              onClick={() => setLayout('list')}
              aria-label="List view"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <line x1="1" y1="3" x2="13" y2="3" stroke="currentColor" strokeWidth="1.2" />
                <line x1="1" y1="7" x2="13" y2="7" stroke="currentColor" strokeWidth="1.2" />
                <line x1="1" y1="11" x2="13" y2="11" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <span>⚠</span> {error}
        </div>
      )}

      {loading ? (
        <div className={`product-grid product-grid--${layout}`}>
          {[1, 2, 3, 4, 5, 6].map(n => (
            <div key={n} className={`skeleton-card skeleton-card--${layout}`} aria-hidden="true" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <div className="empty-watch-icon">⌚</div>
          <p className="empty-title">No timepieces match your criteria</p>
          <p className="empty-sub">Try adjusting your filters or search query.</p>
          {hasActiveFilters && (
            <button className="reset-filters-btn" onClick={resetFilters}>
              Reset All Filters
            </button>
          )}
        </div>
      ) : (
        <div className={`product-grid product-grid--${layout}`}>
          {products.map((p, i) => (
            <ProductCard
              key={p.id}
              product={p}
              searchQuery={search}
              layout={layout}
              index={i}
              onSelect={handleSelectProduct}
              onDeleted={fetchProducts}
              isFavorited={favoriteIds.includes(p.id)}
              onToggleFavorite={onToggleFavorite}
              isCompared={compareList.some(c => c.id === p.id)}
              onToggleCompare={onToggleCompare}
              canDelete={Boolean(user && (user.role === 'admin' || p.created_by === user.id || p.created_by == null))}
            />
          ))}
        </div>
      )}

      {/* Recently Viewed Strip */}
      {recentlyViewed.length > 0 && (
        <div className="recent-strip">
          <div className="recent-head">
            <h3>Recently Viewed</h3>
            <button
              className="recent-clear"
              onClick={() => {
                setRecentlyViewed([]);
                localStorage.removeItem('wz_recent');
              }}
            >
              Clear
            </button>
          </div>
          <div className="recent-row">
            {recentlyViewed.map(item => (
              <button
                key={item.id}
                className="recent-item"
                onClick={() => handleSelectProduct(item)}
              >
                <span className="recent-brand">{item.brand || 'Independent'}</span>
                <strong>{item.name}</strong>
                <span className="recent-price">${Number(item.price).toLocaleString()}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ProductModal
        product={selectedProduct}
        user={user}
        onClose={() => setSelectedProduct(null)}
        onDeleted={fetchProducts}
        onSelectProduct={handleSelectProduct}
        onEditProduct={onEditProduct}
        isFavorited={selectedProduct ? favoriteIds.includes(selectedProduct.id) : false}
        onToggleFavorite={onToggleFavorite}
        onOpenAuth={onOpenAuth}
      />
    </section>
  );
}
