'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import imageCompression from 'browser-image-compression';
import Image from 'next/image';

export default function AdminMenus() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeCat, setActiveCat] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [form, setForm] = useState({ name_en: '', name_vi: '', name_ja: '', description_en: '', description_vi: '', description_ja: '', price: '', image_url: '', image_vi: '', image_ja: '', badge: '', category_id: '', is_available: true, branch: 'all' });
  const [branchFilter, setBranchFilter] = useState('all');
  const [uploading, setUploading] = useState(null);
  const [token, setToken] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState(null);
  
  const [showCatManager, setShowCatManager] = useState(false);
  const [catForm, setCatForm] = useState({ id: null, name_en: '', name_vi: '', name_ja: '' });
  const [deleteCatId, setDeleteCatId] = useState(null);

  async function loadCategories() {
    const res = await fetch('/api/menu-categories');
    const data = await res.json();
    if (Array.isArray(data)) {
      setCategories(data);
      if (data.length > 0 && !activeCat) setActiveCat(data[0].id);
    }
  }

  async function loadItems() {
    if (!activeCat) return;
    const url = `/api/menu-items?category_id=${activeCat}`;
    const res = await fetch(url);
    const data = await res.json();
    if (Array.isArray(data)) setItems(data);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setToken(session.access_token);
    });
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadItems(); }, [activeCat]);

  const activeCategoryObj = categories.find(c => c.id === activeCat);
  const isDrinks = activeCategoryObj?.slug === 'drinks';

  const branchLabel = (b) => {
    if (b === 'branch_1') return 'CN1 (Đông Du)';
    if (b === 'branch_2') return 'CN2 (Thủ Khoa Huân)';
    return 'All Branches';
  };

  const displayedItems = branchFilter === 'all'
    ? items
    : items.filter(item => (item.branch || 'all') === 'all' || item.branch === branchFilter);

  function openNew() {
    setEditItem(null);
    setForm({ name_en: '', name_vi: '', name_ja: '', description_en: '', description_vi: '', description_ja: '', price: '', image_url: '', image_vi: '', image_ja: '', badge: '', category_id: activeCat || '', is_available: true, branch: branchFilter === 'all' ? 'all' : branchFilter });
    setShowForm(true);
  }

  function openEdit(item) {
    setEditItem(item);
    let imageEn = item.image_url || '';
    let imageVi = '';
    let imageJa = '';
    if (isDrinks && imageEn.includes('|')) {
      const parts = imageEn.split('|');
      imageEn = parts[0];
      imageVi = parts[1] || '';
      imageJa = parts[2] || '';
    }
    setForm({
      name_en: item.name_en || '', name_vi: item.name_vi || '', name_ja: item.name_ja || '',
      description_en: item.description_en || '', description_vi: item.description_vi || '', description_ja: item.description_ja || '',
      price: item.price, image_url: imageEn, image_vi: imageVi, image_ja: imageJa, badge: item.badge || '',
      category_id: item.category_id, is_available: item.is_available, branch: item.branch || 'all',
    });
    setShowForm(true);
  }

  async function handleUpload(e, field = 'image_url') {
    let file = e.target.files[0];
    if (!file) return;
    setUploading(field);
    try {
      const isDrinkCategory = isDrinks || categories.find(c => c.id === form.category_id)?.slug === 'drinks';
      const options = isDrinkCategory
        ? { maxSizeMB: 3, maxWidthOrHeight: 2560, useWebWorker: true, fileType: 'image/webp' }
        : { maxSizeMB: 0.8, maxWidthOrHeight: 1400, useWebWorker: true, fileType: 'image/webp' };
      file = await imageCompression(file, options);
    } catch (err) {
      console.warn('Compression error:', err);
    }
    const fd = new FormData();
    fd.append('file', file);
    fd.append('bucket', 'menu-images');
    const res = await fetch('/api/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
    if (!res.ok) {
      let errDesc = `Server error (${res.status})`;
      try {
        const errData = await res.json();
        if (errData.error) errDesc = errData.error;
      } catch {}
      alert('Upload failed: ' + errDesc);
      setUploading(null);
      return;
    }
    const data = await res.json();
    if (data.url) {
      setForm(prev => ({ ...prev, [field]: data.url }));
    } else {
      alert('Upload failed: ' + (data.error || 'Unknown error'));
    }
    setUploading(null);
  }

  async function handleSave() {
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    
    let finalImageUrl = form.image_url;
    if (isDrinks) {
      finalImageUrl = `${form.image_url || ''}|${form.image_vi || ''}|${form.image_ja || ''}`;
      if (finalImageUrl === '||' || finalImageUrl === '|') finalImageUrl = ''; 
    }

    const payload = { 
      ...form, 
      price: Number(form.price) || 0,
      image_url: finalImageUrl 
    };
    
    if (isDrinks) {
      payload.name_en = form.name_en || `Drink Menu Page ${items.length + (editItem ? 0 : 1)}`;
      payload.name_vi = form.name_vi || `Drink Menu Page ${items.length + (editItem ? 0 : 1)}`;
      payload.name_ja = form.name_ja || `Drink Menu Page ${items.length + (editItem ? 0 : 1)}`;
    }
    delete payload.image_vi;
    delete payload.image_ja;

    if (editItem) {
      await fetch('/api/menu-items', { method: 'PUT', headers, body: JSON.stringify({ id: editItem.id, ...payload }) });
    } else {
      await fetch('/api/menu-items', { method: 'POST', headers, body: JSON.stringify(payload) });
    }
    setShowForm(false);
    loadItems();
  }

  function confirmDelete(id) {
    setDeleteConfirmId(id);
  }

  async function executeDelete() {
    if (!deleteConfirmId) return;
    const res = await fetch(`/api/menu-items?id=${deleteConfirmId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const data = await res.json();
      alert('Delete failed: ' + (data.error || 'Unknown error'));
    }
    setDeleteConfirmId(null);
    loadItems();
  }

  async function saveCategory() {
    if (!catForm.name_en || !catForm.name_vi) return alert('Please enter English and Vietnamese names');
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    
    if (catForm.id) {
      const res = await fetch('/api/menu-categories', { method: 'PUT', headers, body: JSON.stringify({ id: catForm.id, name_en: catForm.name_en, name_vi: catForm.name_vi, name_ja: catForm.name_ja || '' }) });
      if (!res.ok) return alert('Failed to update: ' + (await res.json()).error);
    } else {
      const maxOrder = categories.reduce((max, c) => Math.max(max, c.sort_order || 0), 0);
      const slug = catForm.name_en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const res = await fetch('/api/menu-categories', { method: 'POST', headers, body: JSON.stringify({ name_en: catForm.name_en, name_vi: catForm.name_vi, name_ja: catForm.name_ja || '', sort_order: maxOrder + 1, slug }) });
      if (!res.ok) return alert('Failed to add: ' + (await res.json()).error);
    }
    setCatForm({ id: null, name_en: '', name_vi: '', name_ja: '' });
    loadCategories();
  }

  async function swapOrder(index, direction) {
    const newCategories = [...categories];
    const temp = newCategories[index];
    newCategories[index] = newCategories[index + direction];
    newCategories[index + direction] = temp;
    
    const updatedCats = newCategories.map((c, i) => ({ ...c, sort_order: i + 1 }));
    setCategories(updatedCats);
    
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    await Promise.all(updatedCats.map(c => 
      fetch('/api/menu-categories', { method: 'PUT', headers, body: JSON.stringify({ id: c.id, sort_order: c.sort_order }) })
    ));
  }

  async function swapItemOrder(index, direction) {
    const newItems = [...items];
    const temp = newItems[index];
    newItems[index] = newItems[index + direction];
    newItems[index + direction] = temp;
    
    const updatedItems = newItems.map((c, i) => ({ ...c, sort_order: i + 1 }));
    setItems(updatedItems);
    
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    await Promise.all(updatedItems.map(c => 
      fetch('/api/menu-items', { method: 'PUT', headers, body: JSON.stringify({ id: c.id, sort_order: c.sort_order }) })
    ));
  }

  async function executeDeleteCategory() {
    if (!deleteCatId) return;
    const res = await fetch(`/api/menu-categories?id=${deleteCatId}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) {
      const data = await res.json();
      alert('Delete failed: ' + (data.error || 'Unknown error'));
    }
    setDeleteCatId(null);
    loadCategories();
    if (activeCat === deleteCatId) setActiveCat(null);
  }

  const s = {
    page: { color: '#fff' },
    header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' },
    title: { fontFamily: 'var(--font-headline)', fontSize: '1.75rem' },
    addBtn: { padding: '0.6rem 1.25rem', background: '#F0C75E', color: '#1a1a1a', border: 'none', fontWeight: 700, fontSize: '0.8rem', letterSpacing: '0.1em', cursor: 'pointer' },
    catBar: { display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' },
    catBtn: { padding: '0.5rem 1rem', background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', textTransform: 'uppercase', letterSpacing: '0.1em' },
    catActive: { background: '#F0C75E', color: '#1a1a1a', border: '1px solid #F0C75E' },
    table: { width: '100%', borderCollapse: 'collapse' },
    th: { textAlign: 'left', padding: '0.75rem', fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.1em', borderBottom: '1px solid rgba(255,255,255,0.06)' },
    td: { padding: '0.75rem', fontSize: '0.875rem', borderBottom: '1px solid rgba(255,255,255,0.06)' },
    img: { width: 50, height: 50, objectFit: 'cover', background: '#2a1a0a' },
    actions: { display: 'flex', gap: '0.5rem' },
    editBtn: { padding: '0.3rem 0.75rem', background: 'rgba(96,165,250,0.15)', color: '#60a5fa', border: 'none', fontSize: '0.75rem', cursor: 'pointer' },
    delBtn: { padding: '0.3rem 0.75rem', background: 'rgba(239,68,68,0.15)', color: '#ef4444', border: 'none', fontSize: '0.75rem', cursor: 'pointer' },
    price: { color: '#F0C75E', fontWeight: 700 },
    badge: { padding: '0.15rem 0.5rem', background: 'rgba(240,199,94,0.15)', color: '#F0C75E', fontSize: '0.7rem', fontWeight: 700 },
    avail: { color: '#22c55e' }, unavail: { color: '#ef4444' },
    // Modal
    overlay: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
    modal: { background: '#1a1a1a', padding: '2rem', maxWidth: 600, width: '90vw', maxHeight: '85vh', overflowY: 'auto' },
    formTitle: { fontSize: '1.25rem', fontFamily: 'var(--font-headline)', marginBottom: '1.5rem' },
    field: { marginBottom: '1rem' },
    label: { display: 'block', fontSize: '0.7rem', fontWeight: 700, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '0.3rem' },
    input: { width: '100%', padding: '0.6rem 0.75rem', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.9rem', fontFamily: 'var(--font-body)', outline: 'none' },
    textarea: { width: '100%', padding: '0.6rem 0.75rem', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.9rem', fontFamily: 'var(--font-body)', outline: 'none', minHeight: 80, resize: 'vertical' },
    row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' },
    imgPrev: { width: 120, height: 160, objectFit: 'contain', marginTop: '0.5rem', background: '#2a1a0a' },
    formActions: { display: 'flex', gap: '0.75rem', marginTop: '1.5rem' },
    saveBtn: { flex: 1, padding: '0.75rem', background: '#F0C75E', color: '#1a1a1a', border: 'none', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer' },
    cancelBtn: { flex: 1, padding: '0.75rem', background: 'rgba(255,255,255,0.06)', color: '#fff', border: 'none', fontSize: '0.8rem', cursor: 'pointer' },
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <h1 style={s.title}>Menu Management</h1>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button style={{ ...s.addBtn, background: '#1a1a1a', color: '#F0C75E', border: '1px solid #F0C75E' }} onClick={() => setShowCatManager(true)}>MANAGE CATEGORIES</button>
          <button style={s.addBtn} onClick={openNew}>{isDrinks ? '+ ADD MENU PAGE' : '+ ADD ITEM'}</button>
        </div>
      </div>

      {/* Branch filter */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: '0.1em', marginRight: '0.25rem' }}>Branch:</span>
        {[
          { key: 'all', label: 'All Branches' },
          { key: 'branch_1', label: 'CN1 - Đông Du' },
          { key: 'branch_2', label: 'CN2 - Thủ Khoa Huân' },
        ].map(b => (
          <button key={b.key} style={{ ...s.catBtn, ...(branchFilter === b.key ? { background: 'rgba(240,199,94,0.2)', color: '#F0C75E', border: '1px solid #F0C75E' } : {}) }} onClick={() => setBranchFilter(b.key)}>
            {b.label}
          </button>
        ))}
      </div>

      {/* Category filter */}
      <div style={s.catBar}>
        {categories.map(cat => (
          <button key={cat.id} style={{ ...s.catBtn, ...(activeCat === cat.id ? s.catActive : {}) }} onClick={() => setActiveCat(cat.id)}>
            {cat.name_en}
          </button>
        ))}
      </div>

      {/* Items table */}
      {!isDrinks ? (
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>Image</th>
              <th style={s.th}>Name (EN)</th>
              <th style={s.th}>Name (VI)</th>
              <th style={s.th}>Name (JA)</th>
              <th style={s.th}>Branch</th>
              <th style={s.th}>Price</th>
              <th style={s.th}>Badge</th>
              <th style={s.th}>Status</th>
              <th style={s.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedItems.map(item => (
              <tr key={item.id}>
                <td style={s.td}>{item.image_url ? <Image src={item.image_url} width={50} height={50} style={s.img} alt="" /> : <div style={{ ...s.img, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🥩</div>}</td>
                <td style={s.td}>{item.name_en}</td>
                <td style={s.td}>{item.name_vi}</td>
                <td style={s.td}>{item.name_ja || <span style={{ color: 'rgba(255,255,255,0.3)' }}>-</span>}</td>
                <td style={s.td}><span style={{ ...s.badge, background: item.branch === 'branch_2' ? 'rgba(96,165,250,0.15)' : item.branch === 'branch_1' ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.08)', color: item.branch === 'branch_2' ? '#60a5fa' : item.branch === 'branch_1' ? '#22c55e' : 'rgba(255,255,255,0.7)' }}>{branchLabel(item.branch)}</span></td>
                <td style={{ ...s.td, ...s.price }}>{Number(item.price).toLocaleString()}₫</td>
                <td style={s.td}>{item.badge && <span style={s.badge}>{item.badge}</span>}</td>
                <td style={s.td}><span style={item.is_available ? s.avail : s.unavail}>{item.is_available ? '● Active' : '● Hidden'}</span></td>
                <td style={s.td}>
                  <div style={s.actions}>
                    <button style={s.editBtn} onClick={() => openEdit(item)}>Edit</button>
                    <button style={s.delBtn} onClick={() => confirmDelete(item.id)}>Delete</button>
                  </div>
                </td>
              </tr>
            ))}
            {displayedItems.length === 0 && <tr><td colSpan={9} style={{ ...s.td, color: 'rgba(255,255,255,0.4)', textAlign: 'center' }}>No items in this category</td></tr>}
          </tbody>
        </table>
      ) : (
        <table style={s.table}>
          <thead>
            <tr>
              <th style={s.th}>Page #</th>
              <th style={s.th}>Branch</th>
              <th style={s.th}>Image (EN)</th>
              <th style={s.th}>Image (VI)</th>
              <th style={s.th}>Image (JA)</th>
              <th style={s.th}>Order</th>
              <th style={s.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedItems.map((item, index) => {
              const parts = (item.image_url || '').split('|');
              const imgEn = parts[0];
              const imgVi = parts[1] || '';
              const imgJa = parts[2] || '';
              return (
                <tr key={item.id}>
                  <td style={s.td}>Page {index + 1}</td>
                  <td style={s.td}><span style={{ ...s.badge, background: item.branch === 'branch_2' ? 'rgba(96,165,250,0.15)' : item.branch === 'branch_1' ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.08)', color: item.branch === 'branch_2' ? '#60a5fa' : item.branch === 'branch_1' ? '#22c55e' : 'rgba(255,255,255,0.7)' }}>{branchLabel(item.branch)}</span></td>
                  <td style={s.td}>{imgEn ? <Image src={imgEn} width={50} height={70} style={{width: 50, height: 70, objectFit: 'cover'}} alt="EN" /> : '-'}</td>
                  <td style={s.td}>{imgVi ? <Image src={imgVi} width={50} height={70} style={{width: 50, height: 70, objectFit: 'cover'}} alt="VI" /> : '-'}</td>
                  <td style={s.td}>{imgJa ? <Image src={imgJa} width={50} height={70} style={{width: 50, height: 70, objectFit: 'cover'}} alt="JA" /> : '-'}</td>
                  <td style={s.td}>
                    <div style={{ display: 'flex', gap: '0.25rem' }}>
                      <button disabled={index === 0} onClick={() => swapItemOrder(index, -1)} style={{ padding: '0.2rem 0.5rem', cursor: index === 0 ? 'not-allowed' : 'pointer', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', opacity: index === 0 ? 0.3 : 1 }}>↑</button>
                      <button disabled={index === displayedItems.length - 1} onClick={() => swapItemOrder(index, 1)} style={{ padding: '0.2rem 0.5rem', cursor: index === displayedItems.length - 1 ? 'not-allowed' : 'pointer', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', opacity: index === displayedItems.length - 1 ? 0.3 : 1 }}>↓</button>
                    </div>
                  </td>
                  <td style={s.td}>
                    <div style={s.actions}>
                      <button style={s.editBtn} onClick={() => openEdit(item)}>Edit</button>
                      <button style={s.delBtn} onClick={() => confirmDelete(item.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {displayedItems.length === 0 && <tr><td colSpan={7} style={{ ...s.td, color: 'rgba(255,255,255,0.4)', textAlign: 'center' }}>No images uploaded yet</td></tr>}
          </tbody>
        </table>
      )}

      {/* Form modal */}
      {showForm && (
        <div style={s.overlay} onClick={() => setShowForm(false)}>
          <div style={s.modal} onClick={e => e.stopPropagation()}>
            <h2 style={s.formTitle}>{editItem ? (isDrinks ? 'Edit Menu Page' : 'Edit Item') : (isDrinks ? 'Add Menu Page' : 'Add New Item')}</h2>

            {!isDrinks ? (
              <>
                <div style={s.row}>
                  <div style={s.field}>
                    <label style={s.label}>Name (English)</label>
                    <input style={s.input} value={form.name_en} onChange={e => setForm({ ...form, name_en: e.target.value })} />
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Name (Vietnamese)</label>
                    <input style={s.input} value={form.name_vi} onChange={e => setForm({ ...form, name_vi: e.target.value })} />
                  </div>
                </div>
                <div style={s.field}>
                  <label style={s.label}>Name (Japanese / 日本語)</label>
                  <input style={s.input} value={form.name_ja || ''} onChange={e => setForm({ ...form, name_ja: e.target.value })} placeholder="例：プライムフィレステーキ" />
                </div>

                <div style={s.field}>
                  <label style={s.label}>Description (English)</label>
                  <textarea style={s.textarea} value={form.description_en} onChange={e => setForm({ ...form, description_en: e.target.value })} />
                </div>
                <div style={s.field}>
                  <label style={s.label}>Description (Vietnamese)</label>
                  <textarea style={s.textarea} value={form.description_vi} onChange={e => setForm({ ...form, description_vi: e.target.value })} />
                </div>
                <div style={s.field}>
                  <label style={s.label}>Description (Japanese / 日本語)</label>
                  <textarea style={s.textarea} value={form.description_ja || ''} onChange={e => setForm({ ...form, description_ja: e.target.value })} placeholder="日本語のメニュー説明を入力してください..." />
                </div>

                <div style={s.row}>
                  <div style={s.field}>
                    <label style={s.label}>Price (VND)</label>
                    <input style={s.input} type="number" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Badge</label>
                    <input style={s.input} value={form.badge} onChange={e => setForm({ ...form, badge: e.target.value })} placeholder="e.g. Signature, Chef's Pick" />
                  </div>
                </div>

                <div style={s.row}>
                  <div style={s.field}>
                    <label style={s.label}>Category</label>
                    <select style={s.input} value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}>
                      <option value="">Select...</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name_en}</option>)}
                    </select>
                  </div>
                  <div style={s.field}>
                    <label style={s.label}>Branch / Chi nhánh</label>
                    <select style={s.input} value={form.branch || 'all'} onChange={e => setForm({ ...form, branch: e.target.value })}>
                      <option value="all">All Branches (Cả 2 chi nhánh)</option>
                      <option value="branch_1">CN1 - Social Meating (Đông Du)</option>
                      <option value="branch_2">CN2 - Woodfired Meatery (Thủ Khoa Huân)</option>
                    </select>
                  </div>
                </div>

                <div style={s.field}>
                  <label style={s.label}>Image</label>
                  <input type="file" accept="image/*" onChange={e => handleUpload(e, 'image_url')} style={{ color: '#fff', fontSize: '0.85rem' }} />
                  {uploading === 'image_url' && <p style={{ color: '#F0C75E', fontSize: '0.8rem' }}>Uploading...</p>}
                  {form.image_url && <Image src={form.image_url} width={80} height={80} style={{...s.imgPrev, width: 80, height: 80, objectFit: 'cover'}} alt="" />}
                </div>

                <div style={s.field}>
                  <label style={{ ...s.label, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <input type="checkbox" checked={form.is_available} onChange={e => setForm({ ...form, is_available: e.target.checked })} />
                    Available on menu
                  </label>
                </div>
              </>
            ) : (
              // Specialized Form for Drink Menu
              <>
                <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                  Upload images for this menu page. You can upload an English version and a Vietnamese version.<br/>
                  If you only upload one, it will be shown for both languages.
                </p>

                <div style={s.field}>
                  <label style={s.label}>Branch / Chi nhánh</label>
                  <select style={s.input} value={form.branch || 'all'} onChange={e => setForm({ ...form, branch: e.target.value })}>
                    <option value="all">All Branches (Cả 2 chi nhánh)</option>
                    <option value="branch_1">CN1 - Social Meating (Đông Du)</option>
                    <option value="branch_2">CN2 - Woodfired Meatery (Thủ Khoa Huân)</option>
                  </select>
                </div>

                <div style={s.row}>
                  <div style={{...s.field, background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', position: 'relative'}}>
                    <label style={{...s.label, color: '#F0C75E'}}>Image (English)</label>
                    <input type="file" accept="image/*" onChange={e => handleUpload(e, 'image_url')} style={{ color: '#fff', fontSize: '0.8rem', width: '100%', marginBottom: '0.5rem' }} />
                    {uploading === 'image_url' && <p style={{ color: '#F0C75E', fontSize: '0.8rem', marginTop: '0.5rem' }}>Uploading...</p>}
                    {form.image_url && <Image src={form.image_url} width={200} height={200} style={s.imgPrev} alt="EN" />}
                    {form.image_url && <button onClick={() => setForm({...form, image_url: ''})} style={{...s.delBtn, marginTop: '0.5rem', display: 'block', width: '120px'}}>Remove</button>}
                  </div>

                  <div style={{...s.field, background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', position: 'relative'}}>
                    <label style={{...s.label, color: '#F0C75E'}}>Image (Vietnamese)</label>
                    <input type="file" accept="image/*" onChange={e => handleUpload(e, 'image_vi')} style={{ color: '#fff', fontSize: '0.8rem', width: '100%', marginBottom: '0.5rem' }} />
                    {uploading === 'image_vi' && <p style={{ color: '#F0C75E', fontSize: '0.8rem', marginTop: '0.5rem' }}>Uploading...</p>}
                    {form.image_vi && <Image src={form.image_vi} width={200} height={200} style={s.imgPrev} alt="VI" />}
                    {form.image_vi && <button onClick={() => setForm({...form, image_vi: ''})} style={{...s.delBtn, marginTop: '0.5rem', display: 'block', width: '120px'}}>Remove</button>}
                  </div>
                </div>

                <div style={{...s.field, background: 'rgba(255,255,255,0.03)', padding: '1rem', borderRadius: '8px', position: 'relative'}}>
                  <label style={{...s.label, color: '#F0C75E'}}>Image (Japanese / 日本語 - Optional)</label>
                  <input type="file" accept="image/*" onChange={e => handleUpload(e, 'image_ja')} style={{ color: '#fff', fontSize: '0.8rem', width: '100%', marginBottom: '0.5rem' }} />
                  {uploading === 'image_ja' && <p style={{ color: '#F0C75E', fontSize: '0.8rem', marginTop: '0.5rem' }}>Uploading...</p>}
                  {form.image_ja && <Image src={form.image_ja} width={200} height={200} style={s.imgPrev} alt="JA" />}
                  {form.image_ja && <button onClick={() => setForm({...form, image_ja: ''})} style={{...s.delBtn, marginTop: '0.5rem', display: 'block', width: '120px'}}>Remove</button>}
                </div>
              </>
            )}

            <div style={s.formActions}>
              <button style={s.saveBtn} onClick={handleSave}>SAVE</button>
              <button style={s.cancelBtn} onClick={() => setShowForm(false)}>CANCEL</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmId && (
        <div style={s.overlay} onClick={() => setDeleteConfirmId(null)}>
          <div style={{ ...s.modal, maxWidth: '400px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontFamily: 'var(--font-headline)', color: '#fff', marginBottom: '1rem' }}>Delete Item?</h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '2rem', fontSize: '0.9rem' }}>This action cannot be undone. Are you sure you want to delete this menu item?</p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => setDeleteConfirmId(null)} style={{ flex: 1, padding: '0.75rem', background: '#333', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>CANCEL</button>
              <button onClick={executeDelete} style={{ flex: 1, padding: '0.75rem', background: '#ef4444', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>DELETE</button>
            </div>
          </div>
        </div>
      )}

      {/* Category Manager Modal */}
      {showCatManager && (
        <div style={s.overlay} onClick={() => setShowCatManager(false)}>
          <div style={{ ...s.modal, maxWidth: 700 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
              <h2 style={s.formTitle}>Manage Categories</h2>
              <button onClick={() => setShowCatManager(false)} style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>

            <div style={{ background: 'rgba(255,255,255,0.05)', padding: '1rem', marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '0.9rem', marginBottom: '1rem', color: '#F0C75E' }}>{catForm.id ? 'Edit Category' : 'Add New Category'}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                <div style={s.field}>
                  <label style={s.label}>Name (EN)</label>
                  <input style={s.input} value={catForm.name_en} onChange={e => setCatForm({...catForm, name_en: e.target.value})} />
                </div>
                <div style={s.field}>
                  <label style={s.label}>Name (VI)</label>
                  <input style={s.input} value={catForm.name_vi} onChange={e => setCatForm({...catForm, name_vi: e.target.value})} />
                </div>
                <div style={s.field}>
                  <label style={s.label}>Name (JA / 日本語)</label>
                  <input style={s.input} value={catForm.name_ja || ''} onChange={e => setCatForm({...catForm, name_ja: e.target.value})} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button style={{ padding: '0.5rem 1rem', background: '#F0C75E', color: '#000', border: 'none', fontWeight: 'bold', cursor: 'pointer' }} onClick={saveCategory}>
                  {catForm.id ? 'UPDATE' : 'ADD CATEGORY'}
                </button>
                {catForm.id && (
                  <button style={{ padding: '0.5rem 1rem', background: '#333', color: '#fff', border: 'none', cursor: 'pointer' }} onClick={() => setCatForm({ id: null, name_en: '', name_vi: '', name_ja: '' })}>CANCEL EDIT</button>
                )}
              </div>
            </div>

            <table style={s.table}>
              <thead>
                <tr>
                  <th style={s.th}>Name (EN)</th>
                  <th style={s.th}>Name (VI)</th>
                  <th style={s.th}>Name (JA)</th>
                  <th style={s.th}>Order</th>
                  <th style={s.th}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat, index) => (
                  <tr key={cat.id}>
                    <td style={s.td}>{cat.name_en}</td>
                    <td style={s.td}>{cat.name_vi}</td>
                    <td style={s.td}>{cat.name_ja || '-'}</td>
                    <td style={s.td}>
                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                        <button disabled={index === 0} onClick={() => swapOrder(index, -1)} style={{ padding: '0.2rem 0.5rem', cursor: index === 0 ? 'not-allowed' : 'pointer', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', opacity: index === 0 ? 0.3 : 1 }}>↑</button>
                        <button disabled={index === categories.length - 1} onClick={() => swapOrder(index, 1)} style={{ padding: '0.2rem 0.5rem', cursor: index === categories.length - 1 ? 'not-allowed' : 'pointer', background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', opacity: index === categories.length - 1 ? 0.3 : 1 }}>↓</button>
                      </div>
                    </td>
                    <td style={s.td}>
                      <div style={s.actions}>
                        <button style={s.editBtn} onClick={() => setCatForm(cat)}>Edit</button>
                        <button style={s.delBtn} onClick={() => setDeleteCatId(cat.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Category Confirmation */}
      {deleteCatId && (
        <div style={{...s.overlay, zIndex: 1100}} onClick={() => setDeleteCatId(null)}>
          <div style={{ ...s.modal, maxWidth: '400px', textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h2 style={{ fontFamily: 'var(--font-headline)', color: '#ef4444', marginBottom: '1rem' }}>Warning!</h2>
            <p style={{ color: 'rgba(255,255,255,0.7)', marginBottom: '2rem', fontSize: '0.9rem' }}>
              Deleting this category will <strong>PERMANENTLY DELETE</strong> all menu items inside it. This cannot be undone! Are you absolutely sure?
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button onClick={() => setDeleteCatId(null)} style={{ flex: 1, padding: '0.75rem', background: '#333', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>CANCEL</button>
              <button onClick={executeDeleteCategory} style={{ flex: 1, padding: '0.75rem', background: '#ef4444', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 700 }}>YES, DELETE</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
