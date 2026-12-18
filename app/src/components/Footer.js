'use client';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { useLanguage, useTranslation } from '@/lib/i18n';
import { getBranchesConfig } from '@/lib/branches';
import styles from './Footer.module.css';

export default function Footer({ settings = {} }) {
  const pathname = usePathname();
  const [formData, setFormData] = useState({ name: '', email: '', message: '' });
  const [sent, setSent] = useState(false);
  const [activeMapBranch, setActiveMapBranch] = useState('branch_1');
  const { lang } = useLanguage();
  const t = useTranslation();
  const { branch_1: b1, branch_2: b2, isBranch2Enabled } = getBranchesConfig(settings);

  const [loading, setLoading] = useState(false);

  if (pathname?.startsWith('/admin')) return null;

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
        setFormData({ name: '', email: '', message: '' });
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

  return (
    <footer id="contact" className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.topSection}>
          {/* Info Column */}
          <div className={styles.infoColumn}>
            <h3 className={styles.mapTitle}>{lang === 'vi' ? 'ĐỊA CHỈ' : lang === 'ja' ? '所在地' : 'OUR ADDRESS'}</h3>
            <div className={styles.details}>
              {isBranch2Enabled ? (
                <>
                  <div className={styles.branchBlock}>
                    <p className={styles.branchName}>{b1.name}</p>
                    <p>{b1[`address_${lang}`] || b1.address_en}</p>
                    <p className={styles.hours}>{b1[`hours_${lang}`] || b1.hours_en}</p>
                    <p className={styles.hotline}>
                      {t('hotline')}: <a href={`tel:${b1.phone.replace(/\s/g, '')}`}>{b1.phone}</a>
                    </p>
                    <p className={styles.emailLine}>
                      Email: <a href={`mailto:${b1.email}`}>{b1.email}</a>
                    </p>
                  </div>
                  <div className={styles.branchBlock}>
                    <p className={styles.branchName}>{b2.name}</p>
                    <p>{b2[`address_${lang}`] || b2.address_en}</p>
                    <p className={styles.hours}>{b2[`hours_${lang}`] || b2.hours_en}</p>
                    <p className={styles.hotline}>
                      {t('hotline')}: <a href={`tel:${b2.phone.replace(/\s/g, '')}`}>{b2.phone}</a>
                    </p>
                    <p className={styles.emailLine}>
                      Email: <a href={`mailto:${b2.email}`}>{b2.email}</a>
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <p>{lang === 'vi' ? 'Tầng 2, Đông Du, Phường Bến Nghé' : lang === 'ja' ? 'サイゴン区ドンユー通り 2階' : 'Level 2, Dong Du, Saigon Ward'}</p>
                  <p>{lang === 'vi' ? 'Thành phố Hồ Chí Minh' : lang === 'ja' ? 'ホーチミン市' : 'Ho Chi Minh City'}</p>
                  <p className={styles.hours}>
                    {t('openDaily')}<br />
                    11:00 - 14:00 | 16:00 - 22:00
                  </p>
                  <p className={styles.hotline}>
                    {t('hotline')}: <a href={`tel:${b1.phone.replace(/\s/g, '')}`}>{b1.phone}</a>
                  </p>
                  <p className={styles.emailLine}>
                    Email: <a href={`mailto:${b1.email}`}>{b1.email}</a>
                  </p>
                </>
              )}
            </div>

            <div className={styles.social}>
              {settings.facebook_url && (
                <a href={settings.facebook_url} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className={styles.socialIcon}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>
              )}
              {settings.instagram_url && (
                <a href={settings.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={styles.socialIcon}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a>
              )}
              {settings.tiktok_url && (
                <a href={settings.tiktok_url} target="_blank" rel="noopener noreferrer" aria-label="TikTok" className={styles.socialIcon}>
                  <svg viewBox="0 0 24 24" fill="currentColor" width="20" height="20">
                    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
                  </svg>
                </a>
              )}
            </div>
          </div>

          {/* Contact Form Column */}
          <div className={styles.contactColumn}>
            <h4 className={styles.contactTitle}>{t('sendMessage').toUpperCase()}</h4>
            {sent ? (
              <div className={styles.successMessage}>
                <span className={styles.successIcon}>✓</span>
                <p>{t('messageSentDesc')}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={styles.contactForm}>
                <div className={styles.formRow}>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    className={styles.formInput}
                    placeholder={t('yourName')}
                    required
                  />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={styles.formInput}
                    placeholder={t('emailPlaceholder')}
                    required
                  />
                </div>
                <textarea
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  className={styles.formTextarea}
                  placeholder={t('messagePlaceholder')}
                  rows="3"
                  required
                ></textarea>
                <button type="submit" className={styles.sendBtn} disabled={loading}>
                  {loading ? '...' : t('sendBtn')}
                </button>
              </form>
            )}

            {/* Restaurant Guru 2026 Award Badge */}
            <div className={styles.awardWrap}>
              <div
                id="rg26-b-rcirc5"
                className="rg26-rg-award-lang-en_US"
                onClick={(e) => {
                  if (e.target.nodeName.toLowerCase() !== 'a') {
                    const link = e.currentTarget.querySelector('.rg26-b-rcirc_bot_title');
                    if (link?.href) window.open(link.href, '_blank', 'noopener,noreferrer');
                  }
                }}
              >
                <div className="rg26-circ_cont">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="rg26-circ_img"
                    src="https://awards.infcdn.net/img/star_red.svg"
                    alt="star"
                    loading="lazy"
                  />
                  <a
                    href="https://restaurantguru.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rg26-b-rcirc_top_title"
                  >
                    Restaurant Guru 2026
                  </a>
                  <p className="rg26-f11 rg26-b-rcirc_ttl">
                    A top 10 best steaks restaurant in Ho Chi Minh City
                  </p>
                  <a
                    href="https://restaurantguru.com/LEntrecote-Social-Meating-Ho-Chi-Minh-City"
                    className="rg26-b-rcirc_bot_title"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    L&apos;Entrecote - Social Meating
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Map Column */}
          <div className={styles.mapColumn}>
            <h4 className={styles.mapTitle}>{lang === 'vi' ? 'TÌM CHÚNG TÔI TẠI' : lang === 'ja' ? 'アクセスマップ' : 'FIND US AT'}</h4>
            {isBranch2Enabled && (
              <div className={styles.mapTabs}>
                <button
                  type="button"
                  className={`${styles.mapTab} ${activeMapBranch === 'branch_1' ? styles.mapTabActive : ''}`}
                  onClick={() => setActiveMapBranch('branch_1')}
                >
                  {t('branch1Short')}
                </button>
                <button
                  type="button"
                  className={`${styles.mapTab} ${activeMapBranch === 'branch_2' ? styles.mapTabActive : ''}`}
                  onClick={() => setActiveMapBranch('branch_2')}
                >
                  {t('branch2Short')}
                </button>
              </div>
            )}
            <div className={styles.mapContainer}>
              <iframe
                src={activeMapBranch === 'branch_2' && isBranch2Enabled ? b2.map_embed_url : b1.map_embed_url}
                width="100%"
                height="280"
                style={{ border: 0 }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title={activeMapBranch === 'branch_2' ? b2.name : b1.name}
              ></iframe>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className={styles.bottomBar}>
          <p>&copy; {new Date().getFullYear()} L&apos;Entrecôte. {lang === 'vi' ? 'Mọi quyền được bảo lưu.' : 'All rights reserved.'}</p>
          <div className={styles.bottomLinks}>
            <a href="#">{lang === 'vi' ? 'Chính sách bảo mật' : 'Privacy Policy'}</a>
            <a href="#">{lang === 'vi' ? 'Điều khoản dịch vụ' : 'Terms of Service'}</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
