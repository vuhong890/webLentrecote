'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import styles from './reservation.module.css';
import { useLanguage, useTranslation } from '@/lib/i18n';
import { getBranchesConfig, getAvailableTimeSlots, BRANCH_KEYS } from '@/lib/branches';

// Tiny blur placeholder for hero images
const BLUR_PLACEHOLDER = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9IiMyYTFhMGEiLz48L3N2Zz4=';

export default function ReservationClient({ initialPageSections = {}, siteSettings = {} }) {
  const { lang } = useLanguage();
  const t = useTranslation();
  const { branch_1: b1, branch_2: b2, isBranch2Enabled } = getBranchesConfig(siteSettings);
  
  const tf = (obj, field) => obj ? obj[`${field}_${lang}`] || obj[`${field}_en`] || '' : '';
  const tm = (obj, key) => obj?.metadata ? obj.metadata[`${key}_${lang}`] || obj.metadata[`${key}_en`] || '' : '';
  
  const getTodayLocal = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const [formData, setFormData] = useState({
    name: '', email: '', phone: '', date: '', time: '', guests: '', requests: '', branch: BRANCH_KEYS.BRANCH_1
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPopup, setShowPopup] = useState(false);
  const [popupType, setPopupType] = useState('success');
  const [popupMessage, setPopupMessage] = useState('');

  const pageSections = initialPageSections;
  const activeBranchInfo = formData.branch === BRANCH_KEYS.BRANCH_2 ? b2 : b1;
  const timeSlots = getAvailableTimeSlots(formData.branch, formData.date);

  // Reset selected time if it is no longer valid after changing branch or date
  useEffect(() => {
    if (formData.time && !timeSlots.some(slot => slot.value === formData.time)) {
      setFormData(prev => ({ ...prev, time: '' }));
    }
  }, [formData.branch, formData.date, formData.time, timeSlots]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Custom Validation
    if (formData.name.trim().length < 2) {
      setPopupType('error');
      setPopupMessage(lang === 'vi' ? 'Tên quá ngắn. Vui lòng nhập đầy đủ tên của bạn.' : lang === 'ja' ? 'お名前が短すぎます。フルネームを入力してください。' : 'Name is too short. Please enter your full name.');
      setShowPopup(true);
      setLoading(false);
      return;
    }

    const phoneRegex = /^[+]?[0-9\s\-()]{8,20}$/;
    if (!phoneRegex.test(formData.phone)) {
      setPopupType('error');
      setPopupMessage(lang === 'vi' ? 'Số điện thoại không hợp lệ. Vui lòng nhập từ 8-20 số.' : lang === 'ja' ? '電話番号が無効です。8〜20桁の数字を入力してください。' : 'Invalid phone number. Please enter 8-20 digits.');
      setShowPopup(true);
      setLoading(false);
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(formData.email)) {
      setPopupType('error');
      setPopupMessage(lang === 'vi' ? 'Email không hợp lệ. Vui lòng nhập đúng định dạng (VD: name@gmail.com).' : lang === 'ja' ? 'メールアドレスが無効です。正しい形式で入力してください。' : 'Invalid email. Please enter a valid format (e.g. name@gmail.com).');
      setShowPopup(true);
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: formData.name,
          phone: formData.phone,
          email: formData.email,
          guests: Number(formData.guests),
          date: formData.date,
          time: formData.time,
          branch: formData.branch || BRANCH_KEYS.BRANCH_1,
          note: formData.requests,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit');
      
      setPopupType('success');
      setPopupMessage(lang === 'vi' ? 'Đặt bàn thành công! Chúng tôi sẽ liên hệ lại với bạn sớm nhất.' : lang === 'ja' ? 'ご予約を受け付けました！追って担当者よりご連絡いたします。' : 'Reservation successful! We will contact you shortly.');
      setShowPopup(true);
      
      // Reset form
      setFormData({
        name: '', phone: '', email: '', date: '', time: '', guests: '', requests: '', branch: formData.branch || BRANCH_KEYS.BRANCH_1
      });
    } catch (err) {
      setError(err.message);
      setPopupType('error');
      setPopupMessage(lang === 'vi' ? 'Lỗi: Không thể gửi yêu cầu đặt bàn lúc này. Vui lòng thử lại.' : lang === 'ja' ? 'エラー：予約を送信できませんでした。もう一度お試しください。' : 'Error: Failed to submit reservation. Please try again.');
      setShowPopup(true);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const hero = pageSections.hero || {};
  const heroMeta = hero.metadata || {};
  const bookingInfo = pageSections.booking_info || {};

  return (
    <>
      {/* Hero */}
      <section 
        className={styles.hero}
      >
        {hero.image_url && (
          <Image src={hero.image_url} alt="Reservation" fill sizes="100vw" priority quality={80} placeholder="blur" blurDataURL={BLUR_PLACEHOLDER} style={{ objectFit: 'cover', objectPosition: 'center' }} />
        )}
        <div className={styles.heroOverlay}></div>
        <div className={styles.heroContent}>
          <p className={styles.label}>{tm(hero, 'label') || 'RESERVATION'}</p>
          <h1>{tf(hero, 'title') || 'Secure Your Table'}</h1>
          <div className={`${styles.subtitle} richTextSubtitle`} dangerouslySetInnerHTML={{ __html: tf(hero, 'content') || 'An unforgettable evening begins with a single step' }}></div>
        </div>
      </section>

      {/* Booking Section */}
      <section className={styles.bookingSection}>
        <div className="container">
          <div className={styles.bookingGrid}>
            {/* Form */}
            <div className={styles.formCol}>
              <h2>{t('bookATable')}</h2>
              <div className={styles.goldDivider}></div>
              <p className={styles.formIntro}>
                {t('reservationFormIntro')} <a href={`tel:${activeBranchInfo.phone.replace(/[^+\d]/g, '')}`}>{activeBranchInfo.phone}</a>.
              </p>

              <form onSubmit={handleSubmit} className={styles.form}>
                {isBranch2Enabled && (
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('selectBranch')}</label>
                    <select name="branch" value={formData.branch} onChange={handleChange} className={styles.formInput} required>
                      <option value={BRANCH_KEYS.BRANCH_1}>{b1[`label_${lang}`] || b1.label_en}</option>
                      <option value={BRANCH_KEYS.BRANCH_2}>{b2[`label_${lang}`] || b2.label_en}</option>
                    </select>
                  </div>
                )}

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('name')}</label>
                      <input type="text" name="name" value={formData.name} onChange={handleChange} className={styles.formInput} required minLength={2} placeholder={t('fullNamePlaceholder') || "Your name"} title={lang === 'vi' ? 'Vui lòng nhập tối thiểu 2 ký tự' : 'Please enter at least 2 characters'} />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>{t('phone')}</label>
                      <input type="tel" name="phone" value={formData.phone} onChange={handleChange} className={styles.formInput} required pattern="^[+]?[0-9\s\-()]{8,20}$" title={lang === 'vi' ? 'Vui lòng nhập từ 8-20 số' : 'Please enter 8-20 digits'} placeholder="+84 ..." />
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('email')}</label>
                    <input type="email" name="email" value={formData.email} onChange={handleChange} className={styles.formInput} required pattern="^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$" title={lang === 'vi' ? 'Vui lòng nhập email hợp lệ (VD: name@gmail.com)' : 'Please enter a valid email'} placeholder={t('emailPlaceholder') || "your@email.com"} />
                  </div>

                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>{t('date')}</label>
                      <input type="date" name="date" value={formData.date} onChange={handleChange} className={styles.formInput} required min={getTodayLocal()} />
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>{t('time')}</label>
                      <select name="time" value={formData.time} onChange={handleChange} className={styles.formInput} required>
                        <option value="">{t('selectTime')}</option>
                        {timeSlots.map(slot => (
                          <option key={slot.value} value={slot.value}>{slot.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>{t('guestsLabel')}</label>
                      <select name="guests" value={formData.guests} onChange={handleChange} className={styles.formInput} required>
                        <option value="">{lang === 'vi' ? 'Chọn số khách' : lang === 'ja' ? '人数を選択' : 'Select guests'}</option>
                        {[1,2,3,4,5,6,7,8].map(n => (
                          <option key={n} value={n}>{n} {n === 1 ? t('guest') : t('guests')}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.formLabel}>{t('specialRequests')}</label>
                    <textarea name="requests" value={formData.requests} onChange={handleChange} className={styles.formInput} rows="3" placeholder={t('allergiesPlaceholder')}></textarea>
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem' }} disabled={loading}>
                    {loading ? t('submitting') : t('confirmReservation')}
                  </button>
                </form>
            </div>

            {/* Info Side */}
            <div className={styles.infoCol}>
              <div className={styles.infoCard}>
                <div className={styles.infoImagePlaceholder}>
                  {bookingInfo.image_url ? (
                    <Image src={bookingInfo.image_url} alt="Booking" fill sizes="(max-width: 768px) 100vw, 400px" quality={75} style={{ objectFit: 'cover', objectPosition: 'center' }} />
                  ) : (
                    <span style={{fontSize: '4rem'}}>🕯️</span>
                  )}
                </div>
                <div className={styles.infoCardBody}>
                  <h3>{isBranch2Enabled ? activeBranchInfo.name : (tf(bookingInfo, 'title') || 'The Bistro Experience')}</h3>
                  <div className={styles.goldDivider}></div>
                  {!isBranch2Enabled && tf(bookingInfo, 'content') ? (
                    <div className={`${styles.bistroRichText} richTextContent`} dangerouslySetInnerHTML={{ __html: tf(bookingInfo, 'content') }} />
                  ) : (
                    <>
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>{t('openingHours').toUpperCase()}</span>
                        <span>{activeBranchInfo[`hours_${lang}`] || activeBranchInfo.hours_en}</span>
                      </div>
                      <div className={styles.infoDivider}></div>
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>{t('dressCode').toUpperCase()}</span>
                        <span>{t('smartCasual')}</span>
                      </div>
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>{t('location').toUpperCase()}</span>
                        <span>{activeBranchInfo[`address_${lang}`] || activeBranchInfo.address_en}</span>
                      </div>
                      <div className={styles.infoItem}>
                        <span className={styles.infoLabel}>HOTLINE</span>
                        <span>{activeBranchInfo.phone}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* POPUP MODAL */}
      {showPopup && (
        <div className={styles.popupOverlay}>
          <div className={`${styles.popupBox} ${popupType === 'success' ? styles.popupSuccess : styles.popupError}`}>
            <button className={styles.popupClose} onClick={() => setShowPopup(false)}>×</button>
            <div className={styles.popupIcon}>
              {popupType === 'success' ? '✓' : '✕'}
            </div>
            <h3>{popupType === 'success' ? (lang === 'vi' ? 'Thành công' : 'Success') : (lang === 'vi' ? 'Đã xảy ra lỗi' : 'Error')}</h3>
            <p>{popupMessage}</p>
            <button type="button" className={`btn btn-primary ${styles.popupBtn}`} onClick={() => setShowPopup(false)}>
              {lang === 'vi' ? 'Đóng' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
