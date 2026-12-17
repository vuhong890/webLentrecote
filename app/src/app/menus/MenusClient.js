/* eslint-disable react-hooks/set-state-in-effect */
'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import styles from './menus.module.css';
import { useLanguage, useTranslation } from '@/lib/i18n';
import { getBranchesConfig } from '@/lib/branches';


function formatPrice(price) {
  if (!price || price === 0) return 'Complimentary';
  return `${Number(price).toLocaleString()}₫`;
}

function getEmoji(slug) {
  if (slug === 'drinks') return '🍷';
  if (slug === 'sauces') return '🫕';
  if (slug === 'salads') return '🥗';
  if (slug === 'side-dishes') return '🍟';
  return '🥩';
}

export default function MenusClient({ initialCategories = [], allMenuItems = [], pageSections = {}, siteSettings = {} }) {
  const [activeSlug, setActiveSlug] = useState('small-bites');
  const [activeBranch, setActiveBranch] = useState('branch_1');
  const [items, setItems] = useState([]);
  const [dbLoaded, setDbLoaded] = useState(true);

  const { lang } = useLanguage();
  const t = useTranslation();
  const { branch_1: b1, branch_2: b2, isBranch2Enabled } = getBranchesConfig(siteSettings);
  const categories = initialCategories;

  const tf = (obj, field) => obj ? obj[`${field}_${lang}`] || obj[`${field}_en`] || '' : '';
  const tm = (obj, key) => obj?.metadata ? obj.metadata[`${key}_${lang}`] || obj.metadata[`${key}_en`] || '' : '';

  // Load items when category or branch changes
  useEffect(() => {
    const cat = categories.find(c => c.slug === activeSlug);
    if (cat) {
      const catItems = allMenuItems.filter(item => {
        if (item.category_id !== cat.id) return false;
        if (!isBranch2Enabled) return true;
        const itemBranch = item.branch || 'all';
        return itemBranch === 'all' || itemBranch === activeBranch;
      });
      setItems(catItems);
      setDbLoaded(true);
    } else {
      setItems([]);
      setDbLoaded(true);
    }
  }, [activeSlug, activeBranch, isBranch2Enabled, categories, allMenuItems]);

  const displayCategories = categories.length > 0 ? categories : [
    { slug: 'small-bites', name_en: 'SMALL BITES', name_vi: 'KHAI VỊ NHỎ', name_ja: 'スモールバイト' },
    { slug: 'salads', name_en: 'SALADS', name_vi: 'SALAD', name_ja: 'サラダ' },
    { slug: 'starters', name_en: 'STARTERS', name_vi: 'MÓN KHAI VỊ', name_ja: '前菜' },
    { slug: 'mains', name_en: 'MAINS', name_vi: 'MÓN CHÍNH', name_ja: 'メインディッシュ' },
    { slug: 'beef-selection', name_en: 'BEEF SELECTION', name_vi: 'BÒ TUYỂN CHỌN', name_ja: 'ビーフセレクション' },
    { slug: 'sauces', name_en: 'SAUCES', name_vi: 'NƯỚC SỐT', name_ja: 'ソース' },
    { slug: 'side-dishes', name_en: 'SIDE DISHES', name_vi: 'MÓN ĂN KÈM', name_ja: 'デザート' },
    { slug: 'drinks', name_en: 'DRINK MENU & WINE LIST', name_vi: 'THỨC UỐNG & RƯỢU VANG', name_ja: 'ドリンク＆ワインリスト' },
  ];





  // Get display name/desc/price for item (works for both DB and static data)
  const getName = (item) => tf(item, 'name') || item.name || '';
  const getDesc = (item) => tf(item, 'description') || item.description || '';
  const getPrice = (item) => {
    if (dbLoaded) return formatPrice(item.price);
    if (item.price === 0) return 'Complimentary';
    return formatPrice(item.price);
  };
  const getImage = (item) => item.image_url || '';

  const hero = pageSections.hero || {};
  const heroMeta = hero.metadata || {};

  return (
    <>
      {/* Hero */}
      <section 
        className={styles.hero}
      >
        {hero.image_url && (
          <Image src={hero.image_url} alt="Menu" fill sizes="100vw" priority quality={80} style={{ objectFit: 'cover', objectPosition: 'center' }} />
        )}
        <div className={styles.heroOverlay}></div>
        <div className={styles.heroContent}>
          <p className={styles.label}>{tm(hero, 'label') || 'THE MENU'}</p>
          <h1>{tf(hero, 'title') || 'Signature Selection'}</h1>
          {tf(hero, 'content') && <div className={`${styles.subtitle} richTextSubtitle`} dangerouslySetInnerHTML={{ __html: tf(hero, 'content') }}></div>}
        </div>
      </section>

      {/* Menu Content */}
      <section className={styles.menuSection}>
        <div className="container">
          {/* Branch Switcher */}
          {isBranch2Enabled && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', marginBottom: '1.75rem', flexWrap: 'wrap' }}>
              {[
                { key: 'branch_1', title: b1.name, sub: b1.shortName },
                { key: 'branch_2', title: b2.name, sub: b2.shortName },
              ].map((br) => {
                const isActive = activeBranch === br.key;
                return (
                  <button
                    key={br.key}
                    type="button"
                    onClick={() => setActiveBranch(br.key)}
                    style={{
                      padding: '0.75rem 1.5rem',
                      border: '1px solid var(--color-gold)',
                      background: isActive ? 'var(--color-gold)' : 'transparent',
                      color: isActive ? '#1a1a1a' : 'var(--color-text-primary)',
                      cursor: 'pointer',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      transition: 'all 0.2s',
                    }}
                  >
                    <div>{br.title}</div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 500, opacity: 0.8 }}>{br.sub}</div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Category Buttons */}
          <div className={styles.categoryBar}>
            {displayCategories.map((cat) => (
              <button
                key={cat.slug}
                className={`${styles.categoryBtn} ${activeSlug === cat.slug ? styles.categoryActive : ''}`}
                onClick={() => setActiveSlug(cat.slug)}
              >
                {tf(cat, 'name')}
              </button>
            ))}
          </div>

          {/* Drink Menu — show dynamic images or fallback static image */}
          {activeSlug === 'drinks' ? (
            <div className={styles.drinkMenuImage}>
              {items.length > 0 ? (
                items.map((item, i) => {
                  const parts = (item.image_url || '').split('|');
                  const imgEn = parts[0];
                  const imgVi = parts[1] || parts[0]; // fallback to EN if VI not provided
                  const imgJa = parts[2] || parts[0]; // fallback to EN if JA not provided
                  const imgSrc = lang === 'vi' ? imgVi : lang === 'ja' ? imgJa : imgEn;
                  
                  if (!imgSrc) return null;
                  
                  return (
                    <Image
                      key={item.id || i}
                      src={imgSrc}
                      alt={`Drink Menu & Wine List Page ${i + 1}`}
                      width={1035}
                      height={1300}
                      className={styles.drinkMenuImg}
                      sizes="(max-width: 768px) 100vw, 1035px"
                      quality={95}
                      unoptimized={true}
                      style={{ marginBottom: '2rem' }}
                    />
                  );
                })
              ) : (
                <Image
                  src={lang === 'vi' ? '/drink_vn.png' : '/drink_en.png'}
                  alt="Drink Menu & Wine List"
                  width={1035}
                  height={1300}
                  className={styles.drinkMenuImg}
                  sizes="(max-width: 768px) 100vw, 1035px"
                  quality={80}
                />
              )}
            </div>
          ) : (
            /* Menu Items Grid */
            <div className={styles.menuGrid}>
              {items.map((item, i) => (
                <div key={`${activeSlug}-${i}`} className={styles.menuCard} style={{ animationDelay: `${i * 0.1}s` }}>
                  <div 
                    className={styles.menuCardImage} 
                    style={!getImage(item) ? { background: `linear-gradient(${135 + i * 20}deg, #2a1a0a 0%, #4a2a1a 50%, #3a1a0a 100%)` } : undefined}
                  >
                    {getImage(item) ? (
                      <Image
                        src={getImage(item)}
                        alt={getName(item) || 'Menu Item'}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1080px) 50vw, 384px"
                        quality={85}
                        style={{ objectFit: 'cover', objectPosition: 'center' }}
                      />
                    ) : (
                      <div className={styles.menuEmoji}>{getEmoji(activeSlug)}</div>
                    )}
                    {item.badge && (
                      <span className={styles.menuBadge} style={{ zIndex: 2 }}>{item.badge}</span>
                    )}
                  </div>
                  <div className={styles.menuCardBody}>
                    <div className={styles.menuCardHeader}>
                      <h3>{getName(item)}</h3>
                      <span className={styles.menuPrice}>{getPrice(item)}</span>
                    </div>
                    <p className={styles.menuDesc}>{getDesc(item)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

    </>
  );
}
