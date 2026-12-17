'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import styles from './gallery.module.css';
import { useLanguage, useTranslation } from '@/lib/i18n';
import { getBranchesConfig } from '@/lib/branches';

const BLUR_PLACEHOLDER = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9IiMyYTFhMGEiLz48L3N2Zz4=';

// Static fallback
const staticGallery = [
  { id: 1, category: 'food', emoji: '🥩', title_en: 'The Signature Entrecôte', aspect: 'tall' },
  { id: 2, category: 'ambiance', emoji: '🕯️', title_en: 'Evening Ambiance', aspect: 'wide' },
  { id: 3, category: 'food', emoji: '🥗', title_en: 'Fresh Walnut Salad', aspect: 'square' },
  { id: 4, category: 'ambiance', emoji: '🍽️', title_en: 'Table Setting', aspect: 'square' },
  { id: 5, category: 'food', emoji: '🍷', title_en: 'Wine Selection', aspect: 'tall' },
  { id: 6, category: 'ambiance', emoji: '✨', title_en: 'The Dining Room', aspect: 'wide' },
  { id: 7, category: 'food', emoji: '🍟', title_en: 'Golden Frites', aspect: 'square' },
  { id: 8, category: 'food', emoji: '🧁', title_en: 'Dessert Collection', aspect: 'wide' },
  { id: 9, category: 'ambiance', emoji: '🌃', title_en: 'Saigon Nights', aspect: 'tall' },
  { id: 10, category: 'food', emoji: '🥂', title_en: 'Celebration Moments', aspect: 'square' },
  { id: 11, category: 'ambiance', emoji: '🪑', title_en: 'Interior Design', aspect: 'wide' },
  { id: 12, category: 'food', emoji: '🫕', title_en: 'The Secret Sauce', aspect: 'square' },
];

const aspects = ['square', 'tall', 'wide', 'square', 'tall', 'wide'];

const filters = [
  { id: 'all', label_en: 'ALL', label_vi: 'TẤT CẢ', label_ja: 'すべて' },
  { id: 'food', label_en: 'FOOD & DRINKS', label_vi: 'ĐỒ ĂN & THỨC UỐNG', label_ja: '料理＆ドリンク' },
  { id: 'ambiance', label_en: 'AMBIANCE', label_vi: 'KHÔNG GIAN', label_ja: '空間・雰囲気' },
  { id: 'events', label_en: 'EVENTS', label_vi: 'SỰ KIỆN', label_ja: 'イベント' },
];

export default function GalleryClient({ initialImages = [], initialPageSections = {}, siteSettings = {} }) {
  const { lang } = useLanguage();
  const t = useTranslation();
  const { isBranch2Enabled } = getBranchesConfig(siteSettings);
  const [activeBranch, setActiveBranch] = useState('all');
  const [activeFilter, setActiveFilter] = useState('all');
  const [lightbox, setLightbox] = useState(null);
  const [visibleCount, setVisibleCount] = useState(12);

  let images = staticGallery;
  if (initialImages && initialImages.length > 0) {
    images = initialImages.map((img, i) => ({
      ...img,
      aspect: aspects[i % aspects.length],
    }));
  }

  const pageSections = initialPageSections;

  const filtered = images.filter(img => {
    const matchCat = activeFilter === 'all' || img.category === activeFilter;
    if (!isBranch2Enabled || activeBranch === 'all') return matchCat;
    const imgBranch = img.branch || 'all';
    return matchCat && (imgBranch === 'all' || imgBranch === activeBranch);
  });



  const visibleImages = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  const currentIdx = lightbox ? filtered.findIndex(img => img.id === lightbox.id) : -1;

  const showNext = (e) => {
    e.stopPropagation();
    if (currentIdx >= 0) {
      const nextIdx = (currentIdx + 1) % filtered.length;
      setLightbox(filtered[nextIdx]);
    }
  };

  const showPrev = (e) => {
    e.stopPropagation();
    if (currentIdx >= 0) {
      const prevIdx = (currentIdx - 1 + filtered.length) % filtered.length;
      setLightbox(filtered[prevIdx]);
    }
  };

  const tf = (obj, field) => obj ? obj[`${field}_${lang}`] || obj[`${field}_en`] || '' : '';
  const tm = (obj, key) => obj?.metadata ? obj.metadata[`${key}_${lang}`] || obj.metadata[`${key}_en`] || '' : '';

  const hero = pageSections.hero || {};
  const heroMeta = hero.metadata || {};

  return (
    <>
      {/* Hero */}
      <section 
        className={styles.hero}
      >
        {hero.image_url && (
          <Image src={hero.image_url} alt="Gallery" fill sizes="100vw" priority quality={80} placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} style={{ objectFit: 'cover', objectPosition: 'center' }} />
        )}
        <div className={styles.heroOverlay}></div>
        <div className={styles.heroContent}>
          <p className={styles.label}>{tm(hero, 'label') || 'GALLERY'}</p>
          <h1>{tf(hero, 'title') || 'Visual Stories'}</h1>
          <div className={`${styles.subtitle} richTextSubtitle`} dangerouslySetInnerHTML={{ __html: tf(hero, 'content') || 'A curated glimpse into the L\'Entrecôte experience' }}></div>
        </div>
      </section>

      {/* Gallery */}
      <section className={styles.gallerySection}>
        <div className="container">
          {/* Branch Filter */}
          {isBranch2Enabled && (
            <div className={styles.filterBar} style={{ marginBottom: '1rem' }}>
              {[
                { id: 'all', label: t('allBranches') },
                { id: 'branch_1', label: t('branch1Short') },
                { id: 'branch_2', label: t('branch2Short') },
              ].map(b => (
                <button
                  key={b.id}
                  className={`${styles.filterBtn} ${activeBranch === b.id ? styles.filterActive : ''}`}
                  onClick={() => { setActiveBranch(b.id); setVisibleCount(12); }}
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          {/* Filters */}
          <div className={styles.filterBar}>
            {filters.map(f => (
              <button
                key={f.id}
                className={`${styles.filterBtn} ${activeFilter === f.id ? styles.filterActive : ''}`}
                onClick={() => {
                  setActiveFilter(f.id);
                  setVisibleCount(12);
                }}
              >
                {f[`label_${lang}`] || f.label_en}
              </button>
            ))}
          </div>

          {/* Masonry Grid */}
          <div className={styles.masonryGrid}>
            {visibleImages.map((img, i) => (
              <div
                key={img.id}
                className={`${styles.gridItem} ${styles[img.aspect]}`}
                onClick={() => setLightbox(img)}
                style={{ animationDelay: `${i * 0.08}s` }}
              >
                <div className={styles.gridItemInner}>
                  {img.image_url ? (
                    <Image src={img.image_url} alt="Gallery image" fill sizes="(max-width: 768px) 50vw, 33vw" quality={70} placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} style={{ objectFit: 'cover', objectPosition: 'center' }} />
                  ) : (
                    <span className={styles.gridEmoji}>{img.emoji || '📸'}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Load More */}
          {hasMore && (
            <div style={{ textAlign: 'center', marginTop: '2.5rem' }}>
              <button
                className="btn btn-dark"
                onClick={() => setVisibleCount(prev => prev + 8)}
              >
                {lang === 'vi' ? 'TẢI THÊM' : lang === 'ja' ? 'もっと見る' : 'LOAD MORE'} ({filtered.length - visibleCount})
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Lightbox */}
      {lightbox && (
        <div className={styles.lightbox} onClick={() => setLightbox(null)}>
          <button className={styles.lightboxClose} onClick={() => setLightbox(null)}>✕</button>
          {filtered.length > 1 && (
            <>
              <button className={styles.lightboxPrev} onClick={showPrev}>❮</button>
              <button className={styles.lightboxNext} onClick={showNext}>❯</button>
            </>
          )}
          <div className={styles.lightboxContent}>
            <div className={styles.lightboxImage}>
              {lightbox.image_url ? (
                <Image src={lightbox.image_url} alt="Gallery image" fill sizes="90vw" style={{ objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: '8rem' }}>{lightbox.emoji || '📸'}</span>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
