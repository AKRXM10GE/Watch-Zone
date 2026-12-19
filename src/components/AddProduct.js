import React, { useState, useRef, useEffect } from 'react';
import { apiRequest } from '../api';
import './AddProduct.css';

const EMPTY = {
  name: '',
  brand: '',
  category: 'Diver',
  movement: 'Automatic',
  case_size: '40mm',
  description: '',
  price: '',
  stock: '5',
  image: '',
};

const CATEGORIES = ['Diver', 'Chronograph', 'Dress', 'GMT', 'Pilot', 'Sport', 'Luxury'];
const MOVEMENTS = ['Automatic', 'Manual', 'Quartz', 'Spring Drive'];

export default function AddProduct({ editingProduct, onSuccess, onCancelEdit }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState(null);
  const [serverError, setServerError] = useState('');
  const fileRef = useRef();

  const isEdit = Boolean(editingProduct);

  useEffect(() => {
    if (editingProduct) {
      setForm({
        name: editingProduct.name || '',
        brand: editingProduct.brand || '',
        category: editingProduct.category || 'Luxury',
        movement: editingProduct.movement || 'Automatic',
        case_size: editingProduct.case_size || '40mm',
        description: editingProduct.description || '',
        price: String(editingProduct.price ?? ''),
        stock: String(editingProduct.stock ?? 5),
        image: editingProduct.image || '',
      });
      setPreview(editingProduct.image || null);
    } else {
      setForm(EMPTY);
      setPreview(null);
    }
    setErrors({});
    setStatus(null);
    setServerError('');
  }, [editingProduct]);

  function validate(data) {
    const e = {};
    if (!data.name.trim()) e.name = 'Watch name is required.';
    else if (data.name.length > 255) e.name = 'Name must be 255 characters or fewer.';
    if (!data.brand.trim()) e.brand = 'Brand is required.';
    if (!data.description.trim()) e.description = 'Description is required.';
    if (!data.price) e.price = 'Price is required.';
    else if (isNaN(data.price) || Number(data.price) < 0) e.price = 'Enter a valid positive price.';
    if (data.stock === '' || isNaN(data.stock) || Number(data.stock) < 0) {
      e.stock = 'Enter a valid stock quantity (0 or more).';
    }
    return e;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
    if (errors[name]) setErrors(ev => ({ ...ev, [name]: undefined }));
  }

  function handleImage(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrors(ev => ({ ...ev, image: 'Please select a valid image file.' }));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const b64 = reader.result;
      setPreview(b64);
      setForm(f => ({ ...f, image: b64 }));
      setErrors(ev => ({ ...ev, image: undefined }));
    };
    reader.readAsDataURL(file);
  }

  function clearImage() {
    setPreview(null);
    setForm(f => ({ ...f, image: '' }));
    if (fileRef.current) fileRef.current.value = '';
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const ve = validate(form);
    if (Object.keys(ve).length) { setErrors(ve); return; }
    setStatus('loading');
    setServerError('');

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      category: form.category,
      movement: form.movement,
      case_size: form.case_size.trim() || '40mm',
      description: form.description.trim(),
      price: parseFloat(form.price),
      stock: parseInt(form.stock, 10),
      image: form.image,
    };

    try {
      if (isEdit) {
        await apiRequest(`/api/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setStatus('success');
      setTimeout(() => {
        setForm(EMPTY);
        setPreview(null);
        setStatus(null);
        onSuccess();
      }, 900);
    } catch (err) {
      if (err.data?.errors) {
        setErrors(err.data.errors);
        setStatus(null);
        return;
      }
      setServerError(err.message || 'Server error');
      setStatus('error');
    }
  }

  return (
    <section className="add-section" aria-labelledby="add-title">
      <div className="add-header">
        <h1 id="add-title" className="section-title">
          {isEdit ? `Edit: ${editingProduct.name}` : 'List a Timepiece'}
        </h1>
        <p className="section-sub">
          {isEdit
            ? 'Update specifications, pricing, or inventory for this watch.'
            : 'Complete the horological specifications to publish a new timepiece.'}
        </p>
      </div>

      {status === 'success' && (
        <div className="alert alert--success" role="alert">
          <span>✓</span> {isEdit ? 'Timepiece updated successfully.' : 'Timepiece added to Watch Zone.'}
        </div>
      )}
      {status === 'error' && (
        <div className="alert alert--error" role="alert">
          <span>✗</span> {serverError || 'Something went wrong. Please try again.'}
        </div>
      )}

      <form className="product-form" onSubmit={handleSubmit} noValidate>
        <div className="form-row-2">
          <div className={`field ${errors.name ? 'field--error' : ''}`}>
            <label className="field-label" htmlFor="name">Model Name</label>
            <input
              id="name" name="name" type="text"
              className="field-input"
              value={form.name}
              onChange={handleChange}
              placeholder="e.g. Submariner Date 126610LN"
              maxLength={255}
            />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className={`field ${errors.brand ? 'field--error' : ''}`}>
            <label className="field-label" htmlFor="brand">Brand / Maison</label>
            <input
              id="brand" name="brand" type="text"
              className="field-input"
              value={form.brand}
              onChange={handleChange}
              placeholder="e.g. Rolex, Omega, Seiko"
              maxLength={100}
            />
            {errors.brand && <span className="field-error">{errors.brand}</span>}
          </div>
        </div>

        <div className="form-row-3">
          <div className="field">
            <label className="field-label" htmlFor="category">Category</label>
            <select id="category" name="category" className="field-input" value={form.category} onChange={handleChange}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="movement">Movement</label>
            <select id="movement" name="movement" className="field-input" value={form.movement} onChange={handleChange}>
              {MOVEMENTS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="case_size">Case Diameter</label>
            <input
              id="case_size" name="case_size" type="text"
              className="field-input"
              value={form.case_size}
              onChange={handleChange}
              placeholder="e.g. 40mm"
            />
          </div>
        </div>

        <div className="form-row-2">
          <div className={`field ${errors.price ? 'field--error' : ''}`}>
            <label className="field-label" htmlFor="price">Price (USD $)</label>
            <input
              id="price" name="price" type="number" step="0.01" min="0"
              className="field-input"
              value={form.price}
              onChange={handleChange}
              placeholder="e.g. 9500.00"
            />
            {errors.price && <span className="field-error">{errors.price}</span>}
          </div>

          <div className={`field ${errors.stock ? 'field--error' : ''}`}>
            <label className="field-label" htmlFor="stock">Available Stock</label>
            <input
              id="stock" name="stock" type="number" min="0"
              className="field-input"
              value={form.stock}
              onChange={handleChange}
              placeholder="e.g. 5"
            />
            {errors.stock && <span className="field-error">{errors.stock}</span>}
          </div>
        </div>

        <div className={`field ${errors.description ? 'field--error' : ''}`}>
          <label className="field-label" htmlFor="description">Description &amp; Provenance</label>
          <textarea
            id="description" name="description"
            className="field-input field-textarea"
            rows="4"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe the dial, bezel, caliber, water resistance, and condition…"
          />
          {errors.description && <span className="field-error">{errors.description}</span>}
        </div>

        <div className="field">
          <label className="field-label">Timepiece Photograph (Optional)</label>
          <div className="upload-area">
            {preview ? (
              <div className="preview-box">
                <img src={preview} alt="Preview" className="preview-img" />
                <button type="button" className="preview-remove" onClick={clearImage}>Remove Image</button>
              </div>
            ) : (
              <label className="upload-label" htmlFor="image-upload">
                <span>Click to upload watch photograph (JPG, PNG, WebP)</span>
              </label>
            )}
            <input
              ref={fileRef}
              id="image-upload"
              type="file"
              accept="image/*"
              onChange={handleImage}
              className="upload-input"
            />
          </div>
          {errors.image && <span className="field-error">{errors.image}</span>}
        </div>

        <div className="form-submit-row">
          {isEdit && (
            <button type="button" className="cancel-edit-btn" onClick={onCancelEdit}>
              Cancel
            </button>
          )}
          <button type="submit" className="submit-btn" disabled={status === 'loading'}>
            {status === 'loading' ? (
              <span className="submit-loading"><span className="spinner" /> Saving…</span>
            ) : (
              isEdit ? 'Save Changes' : 'Publish Timepiece'
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
