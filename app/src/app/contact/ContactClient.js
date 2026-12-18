'use client';
import { useState } from 'react';
import Image from 'next/image';
import styles from './contact.module.css';
import { useLanguage, useTranslation } from '@/lib/i18n';
import { getBranchesConfig } from '@/lib/branches';

const BLUR_PLACEHOLDER = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9IiMyYTFhMGEiLz48L3N2Zz4=';

export default function ContactClient({ initialPageSections = {}, siteSettings = {} }) {
  const [formData, setFormData] = useState({
    name: '', email: '', subject: '', message: ''
  });
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeMapBranch, setActiveMapBranch] = useState('branch_1');
  const { lang } = useLanguage();
  const t = useTranslation();
  const pageSections = initialPageSections;
  const { branch_1: b1, branch_2: b2, isBranch2Enabled } = getBranchesConfig(siteSettings);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      
      if (res.ok) {
        setSent(true);
        setFormData({ name: '', email: '', subject: '', message: '' });
        setTimeout(() => setSent(false), 4000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Helper to get field by language from DB sections
  const tf = (section, field, fallback = '') => {
    if (!section) return fallback;
    const val = section[`${field}_${lang}`];
    if (val && val.trim()) return val;
    return section[`${field}_en`] || fallback;
  };
  const tm = (section, key, fallback = '') => {
    if (!section?.metadata) return fallback;
    const val = section.metadata[`${key}_${lang}`];
    if (val && val.trim()) return val;
    return section.metadata[`${key}_en`] || fallback;
  };

  const hero = pageSections.hero || {};
  const details = pageSections.details || {};
  const hoursSection = pageSections.hours || {};
  const hotlineSection = pageSections.hotline || {};
  const emailSection = pageSections.email || {};

  return (
    <>
      {/* Hero */}
      <section 
        className={styles.hero}
      >
        {hero.image_url && (
          <Image src={hero.image_url} alt="Contact" fill sizes="100vw" priority quality={80} placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} style={{ objectFit: 'cover', objectPosition: 'center' }} />
        )}
        <div className={styles.heroOverlay}></div>
        <div className={styles.heroContent}>
          <p className={styles.label}>{tm(hero, 'label', t('contact').toUpperCase())}</p>
          <h1>{tf(hero, 'title', t('contact'))}</h1>
          <div className={`${styles.subtitle} richTextSubtitle`} dangerouslySetInnerHTML={{ __html: tf(hero, 'content', lang === 'vi' ? "Chúng tôi rất mong nhận được phản hồi từ bạn." : "We'd love to hear from you.") }}></div>
        </div>
      </section>

      {/* Contact Content */}
      <section className={styles.contactSection}>
        <div className="container">
          <div className={styles.contactGrid}>
            {/* Contact Info */}
            <div className={styles.infoCol}>
              <h2>{tm(details, 'label', lang === 'vi' ? 'Vị Trí Của Chúng Tôi' : lang === 'ja' ? '所在地・アクセス' : 'Our Location')}</h2>
              <div className={styles.goldDivider}></div>

              {isBranch2Enabled ? (
                <>
                  {/* Branch 1 */}
                  <div className={styles.branchGroup}>
                    <div className={styles.infoBlock}>
                      <h4>📍 {b1.name}</h4>
                      <p>{b1[`address_${lang}`] || b1.address_en}</p>
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>⏰ {t('openingHours')}</h4>
                      <p>{t('openDaily')}</p>
                      <p>11:00 – 14:00 | 16:00 – 22:00</p>
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>📞 {t('hotline')}</h4>
                      <p><a href={`tel:${b1.phone.replace(/[^+\d]/g, '')}`}>{b1.phone}</a></p>
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>📧 {t('email')}</h4>
                      <p><a href={`mailto:${b1.email}`}>{b1.email}</a></p>
                    </div>
                  </div>

                  <div className={styles.branchDivider}></div>

                  {/* Branch 2 */}
                  <div className={styles.branchGroup}>
                    <div className={styles.infoBlock}>
                      <h4>📍 {b2.name}</h4>
                      <p>{b2[`address_${lang}`] || b2.address_en}</p>
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>⏰ {t('openingHours')}</h4>
                      {(b2[`hours_${lang}`] || b2.hours_en).split('|').map((line, idx) => (
                        <p key={idx}>{line.trim()}</p>
                      ))}
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>📞 {t('hotline')}</h4>
                      <p><a href={`tel:${b2.phone.replace(/[^+\d]/g, '')}`}>{b2.phone}</a></p>
                    </div>

                    <div className={styles.infoBlock}>
                      <h4>📧 {t('email')}</h4>
                      <p><a href={`mailto:${b2.email}`}>{b2.email}</a></p>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className={styles.infoBlock}>
                    <h4>📍 {tf(details, 'title', "L'Entrecôte Saigon")}</h4>
                    {tf(details, 'content') ? (
                      <div className={`${styles.contactRichText} richTextContent`} dangerouslySetInnerHTML={{ __html: tf(details, 'content') }} />
                    ) : (
                      <div dangerouslySetInnerHTML={{ __html: lang === 'vi' 
                        ? "<p>L'Entrecôte Social Meating</p><p>Tầng 2, Đồng Du</p><p>Phường Sài Gòn, TP. Hồ Chí Minh</p>" 
                        : lang === 'ja'
                        ? "<p>L'Entrecôte Social Meating</p><p>サイゴン区ドンユー通り 2階</p><p>ホーチミン市</p>"
                        : "<p>L'Entrecôte Social Meating</p><p>Level 2, Dong Du</p><p>Saigon Ward, Ho Chi Minh City</p>" 
                      }}></div>
                    )}
                  </div>

                  <div className={styles.infoBlock}>
                    <h4>⏰ {tf(hoursSection, 'title', t('openingHours'))}</h4>
                    {tf(hoursSection, 'content') ? (
                      <div className={`${styles.contactRichText} richTextContent`} dangerouslySetInnerHTML={{ __html: tf(hoursSection, 'content') }} />
                    ) : (
                      <>
                        <p>{t('openDaily')}</p>
                        <p>11:00 - 14:00 | 16:00 - 22:00</p>
                      </>
                    )}
                  </div>

                  <div className={styles.infoBlock}>
                    <h4>📞 {tf(hotlineSection, 'title', t('hotline'))}</h4>
                    {tf(hotlineSection, 'content') ? (
                      <div className={`${styles.contactRichText} richTextContent`} dangerouslySetInnerHTML={{ __html: tf(hotlineSection, 'content') }} />
                    ) : (
                      <p><a href="tel:+84327157002">(+84) 32 7157 002</a></p>
                    )}
                  </div>

                  <div className={styles.infoBlock}>
                    <h4>📧 {tf(emailSection, 'title', t('email'))}</h4>
                    {tf(emailSection, 'content') ? (
                      <div className={`${styles.contactRichText} richTextContent`} dangerouslySetInnerHTML={{ __html: tf(emailSection, 'content') }} />
                    ) : (
                      <p><a href="mailto:booking@lentrecotevietnam.com">booking@lentrecotevietnam.com</a></p>
                    )}
                  </div>
                </>
              )}

              <div className={styles.socialLinks}>
                <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" className={styles.socialBtn}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  Facebook
                </a>
                <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className={styles.socialBtn}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                  Instagram
                </a>
                <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className={styles.socialBtn}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                  </svg>
                  TikTok
                </a>
              </div>

              {/* Map */}
              {isBranch2Enabled && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                  <button
                    type="button"
                    onClick={() => setActiveMapBranch('branch_1')}
                    style={{ flex: 1, padding: '0.5rem', fontWeight: 700, cursor: 'pointer', border: '1px solid var(--color-gold)', background: activeMapBranch === 'branch_1' ? 'var(--color-gold)' : 'transparent', color: activeMapBranch === 'branch_1' ? '#1a1a1a' : 'inherit' }}
                  >
                    {t('branch1Short')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveMapBranch('branch_2')}
                    style={{ flex: 1, padding: '0.5rem', fontWeight: 700, cursor: 'pointer', border: '1px solid var(--color-gold)', background: activeMapBranch === 'branch_2' ? 'var(--color-gold)' : 'transparent', color: activeMapBranch === 'branch_2' ? '#1a1a1a' : 'inherit' }}
                  >
                    {t('branch2Short')}
                  </button>
                </div>
              )}
              <div className={styles.mapWrap}>
                <iframe
                  src={activeMapBranch === 'branch_2' && isBranch2Enabled ? b2.map_embed_url : b1.map_embed_url}
                  width="100%"
                  height="250"
                  style={{ border: 0 }}
                  allowFullScreen=""
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  title={activeMapBranch === 'branch_2' ? b2.name : b1.name}
                ></iframe>
              </div>
            </div>

            {/* Contact Form */}
            <div className={styles.formCol}>
              <h2>{t('sendMessage')}</h2>
              <div className={styles.goldDivider}></div>
              <p className={styles.formIntro}>
                {t('contactFormIntro')}
              </p>

              {sent ? (
                <div className={styles.successMessage}>
                  <span className={styles.successIcon}>✓</span>
                  <h3>{t('messageSentTitle')}</h3>
                  <p>{t('messageSentDesc')}</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className={styles.form}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('yourName')}</label>
                    <input type="text" name="name" value={formData.name} onChange={handleChange} className={styles.formInput} required placeholder={t('fullNamePlaceholder')} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('email')}</label>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} className={styles.formInput} required placeholder={t('emailPlaceholder')} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('subject')}</label>
                    <input type="text" name="subject" value={formData.subject} onChange={handleChange} className={styles.formInput} placeholder={t('subjectPlaceholder')} />
                  </div>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('message')}</label>
                    <textarea name="message" value={formData.message} onChange={handleChange} className={styles.formInput} rows="5" required placeholder={t('messagePlaceholder')}></textarea>
                  </div>
                  <button type="submit" className="btn btn-dark" style={{ width: '100%' }} disabled={loading}>
                    {loading ? '...' : t('sendBtn')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
