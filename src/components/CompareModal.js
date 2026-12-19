import React, { useEffect } from 'react';
import './CompareModal.css';

export default function CompareModal({ isOpen, items, onClose, onRemove, onClear }) {
  useEffect(() => {
    if (!isOpen) return;
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="cmp-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="cmp-title">
      <div className="cmp-card" onClick={e => e.stopPropagation()}>
        <div className="cmp-head">
          <div>
            <span className="cmp-eyebrow">Side-by-Side Analysis</span>
            <h2 id="cmp-title" className="cmp-title">Compare Timepieces ({items.length}/3)</h2>
          </div>
          <div className="cmp-head-actions">
            {items.length > 0 && (
              <button className="cmp-clear-btn" onClick={onClear}>Clear All</button>
            )}
            <button className="cmp-close" onClick={onClose} aria-label="Close">×</button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className="cmp-empty">
            <p>Select up to 3 watches using the <strong>⚖</strong> button on any card to compare specifications side by side.</p>
          </div>
        ) : (
          <div className="cmp-table-wrap">
            <table className="cmp-table">
              <thead>
                <tr>
                  <th>Specification</th>
                  {items.map(w => (
                    <th key={w.id}>
                      <div className="cmp-watch-head">
                        <span>{w.name}</span>
                        <button onClick={() => onRemove(w)} title="Remove">×</button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Brand / Maison</td>
                  {items.map(w => <td key={w.id}>{w.brand || 'Independent'}</td>)}
                </tr>
                <tr>
                  <td>Price</td>
                  {items.map(w => (
                    <td key={w.id} className="cmp-price">
                      ${Number(w.price).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Category</td>
                  {items.map(w => <td key={w.id}>{w.category || 'Luxury'}</td>)}
                </tr>
                <tr>
                  <td>Movement</td>
                  {items.map(w => <td key={w.id}>{w.movement || 'Automatic'}</td>)}
                </tr>
                <tr>
                  <td>Case Size</td>
                  {items.map(w => <td key={w.id}>{w.case_size || '40mm'}</td>)}
                </tr>
                <tr>
                  <td>Availability</td>
                  {items.map(w => (
                    <td key={w.id}>
                      {w.stock <= 0 ? 'Sold Out' : w.stock <= 2 ? `Low Stock (${w.stock})` : `In Stock (${w.stock})`}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td>Rating</td>
                  {items.map(w => (
                    <td key={w.id}>
                      {w.review_count > 0 ? `★ ${w.avg_rating} (${w.review_count})` : 'No reviews'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
