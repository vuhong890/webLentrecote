'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export default function AdminSettings() {
  const [settings, setSettings] = useState({});
  const [token, setToken] = useState('');
  const [saving, setSaving] = useState('');

  async function loadSettings() {
    const res = await fetch('/api/site-settings');
    const data = await res.json();
    setSettings(data);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (session) setToken(session.access_token); });
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);



  async function saveSetting(key) {
    setSaving(key);
    await fetch('/api/site-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ key, value: settings[key] }),
    });
    setSaving('');
  }

  const settingFields = [
    { key: 'notification_email', label: 'Notification Email', desc: 'New reservation notifications will be sent to this email' },
    { key: 'restaurant_phone', label: 'Restaurant Phone' },
    { key: 'restaurant_email', label: 'Restaurant Email' },
    { key: 'facebook_url', label: 'Facebook URL' },
    { key: 'instagram_url', label: 'Instagram URL' },
    { key: 'tiktok_url', label: 'TikTok URL' },
    { key: 'seo_description', label: 'SEO Description', desc: 'Miêu tả Website hiển thị trên kết quả tìm kiếm Google, Facebook, Zalo', type: 'textarea' },
  ];

  const botFields = [
    { 
      key: 'facebook_bot_active', 
      label: 'Kích hoạt AI Chatbot (Facebook & Instagram)', 
      desc: 'Bật: AI Bot tự động đọc tin nhắn và trò chuyện song ngữ với khách. Tắt: Bot im lặng hoàn toàn, nhường cho nhân viên chat tay.', 
      type: 'toggle' 
    },
    { 
      key: 'facebook_auto_reply', 
      label: 'Tự động gửi tin nhắn Facebook Messenger khi bấm "Yes" trên Telegram', 
      desc: 'Bật (Khuyên dùng vì Meta đã duyệt quyền): Khi nhân viên bấm "Yes" trên Telegram, hệ thống tự động gửi tin nhắn Messenger xác nhận + chỉ dẫn gửi xe cho khách.', 
      type: 'toggle' 
    },
    { 
      key: 'facebook_whitelist_only', 
      label: 'Chế độ Thử Nghiệm Giới Hạn (Chỉ Tester & Admin)', 
      desc: 'Bật: Bot CHỈ phản hồi những người dùng có trong danh sách Whitelist dưới đây (dành riêng cho quá trình test nội bộ, tránh ảnh hưởng khách thật). Tắt: Bot phản hồi tất cả mọi người.', 
      type: 'toggle' 
    },
    { 
      key: 'facebook_whitelist_psids', 
      label: 'Danh sách PSID Tester (Người thử nghiệm)', 
      desc: 'Nhập các ID Facebook (PSID) của bạn hoặc nhân viên thử nghiệm, ngăn cách bằng dấu phẩy. Nếu để trống khi bật chế độ Tester, chỉ tài khoản có vai trò Tester/Admin trên Meta App mới nhận được tin nhắn.' 
    },
    {
      key: 'bot_system_prompt',
      label: 'Kịch bản & Hướng dẫn AI Bot (System Prompt)',
      desc: 'Toàn bộ tính cách, vai trò lễ tân, quy tắc xưng hô và quy trình thu thập thông tin đặt bàn của AI Bot. Bạn có thể đọc, chỉnh sửa câu chữ hoặc bổ sung chương trình khuyến mãi bất kỳ lúc nào rồi bấm SAVE bên cạnh.',
      type: 'textarea',
      height: '380px'
    }
  ];

  const branch2Fields = [
    {
      key: 'branch2_enabled',
      label: 'Bật hiển thị Chi nhánh 2 (L\'Entrecôte – Woodfired Meatery)',
      desc: 'Bật: Hiển thị đầy đủ Chi nhánh 2 trên Footer, Contact, Menu, Gallery, Đặt bàn và AI Chatbot. Tắt: Tạm ẩn Chi nhánh 2 (chỉ chạy Chi nhánh 1).',
      type: 'toggle'
    },
    { key: 'branch2_name', label: 'Tên Chi nhánh 2', desc: "Mặc định: L'Entrecôte – Woodfired Meatery" },
    { key: 'branch2_address_vi', label: 'Địa chỉ Chi nhánh 2 (Tiếng Việt)', desc: 'Lầu 2, 18 Thủ Khoa Huân, Phường Bến Thành, TP. Hồ Chí Minh' },
    { key: 'branch2_address_en', label: 'Địa chỉ Chi nhánh 2 (Tiếng Anh)', desc: 'Level 2, 18 Thu Khoa Huan, Ben Thanh, Ho Chi Minh City' },
    { key: 'branch2_address_ja', label: 'Địa chỉ Chi nhánh 2 (Tiếng Nhật)', desc: 'ホーチミン市ベンタイン区トゥコアフアン通り18番地 2階' },
    { key: 'branch2_phone', label: 'Hotline Chi nhánh 2', desc: 'Mặc định: +84 965 718 101' },
    { key: 'branch2_email', label: 'Email Chi nhánh 2', desc: 'Mặc định: booking2@lentrecotevietnam.com (nhận & phản hồi đặt bàn CN2)' },
    { key: 'branch2_hours_vi', label: 'Giờ mở cửa Chi nhánh 2 (VI)', desc: 'Thứ 2 – Thứ 5: 16:00 – 23:00 | Thứ 6 – CN: 11:00 – 14:00 & 16:00 – 23:00' },
    { key: 'branch2_hours_en', label: 'Giờ mở cửa Chi nhánh 2 (EN)', desc: 'Mon – Thu: 16:00 – 23:00 | Fri – Sun: 11:00 – 14:00 & 16:00 – 23:00' },
    { key: 'branch2_map_url', label: 'Google Maps Embed URL (Chi nhánh 2)', desc: 'Dán link iframe src Google Maps chính thức của 18 Thủ Khoa Huân khi đã có pin Maps.' },
    { key: 'branch2_telegram_chat_id', label: 'Telegram Group Chat ID — Chi nhánh 2 (Web Booking Bot)', desc: 'ID Group Telegram nhận thông báo đặt bàn từ Website của Chi nhánh 2 (VD: -100xxxxxxxxxx).' },
    { key: 'branch2_fb_telegram_chat_id', label: 'Telegram Group Chat ID — Chi nhánh 2 (FB/IG Chatbot)', desc: 'ID Group Telegram nhận đơn từ Facebook/Instagram của Chi nhánh 2 (nếu để trống sẽ dùng chung Chat ID Web ở trên).' },
    { key: 'branch2_google_sheet_url', label: 'Google Sheet Webhook URL — Chi nhánh 2', desc: 'Link Web App Apps Script (Booking.gs) của file Google Sheet đặt bàn Chi nhánh 2.' },
  ];

  const testFields = [
    { key: 'facebook_test_mode', label: 'Bật Chế Độ Test Facebook Bot', desc: 'Bật: Khi khách chốt bàn qua Facebook, thông báo đặt bàn sẽ gửi về Group Telegram Test thay vì Group Telegram chính thức của nhà hàng.', type: 'toggle' },
    { key: 'facebook_test_chat_id', label: 'Facebook Test Chat ID (Telegram)', desc: 'ID của Group Telegram dùng để nhận thông báo thử nghiệm (ví dụ: -5508852161)' },
    { key: 'telegram_test_mode', label: 'Bật Chế Độ Test Email Telegram', desc: 'Bật: Việc ấn nút Yes/No trên Tele sẽ gửi email xác nhận vào Test Email thay vì email của khách hàng.', type: 'toggle' },
    { key: 'email_test_mode', label: 'Bật Chế Độ Test Email Đặt Bàn', desc: 'Bật: Đơn đặt bàn mới từ website sẽ gửi email thông báo vào Test Email thay vì email chính của nhà hàng.', type: 'toggle' },
    { key: 'test_email', label: 'Test Email', desc: 'Email nhận các thư liên quan đến Test Mode' },
    { key: 'google_sheet_url', label: 'Real Google Sheet URL', desc: 'Link Webhook của file Google Sheet THẬT của nhà hàng' },
    { key: 'test_google_sheet_url', label: 'Test Google Sheet URL', desc: 'Link Webhook của file Google Sheet TEST (dùng khi bật Test Mode)' },
  ];

  const s = {
    title: { fontFamily: 'var(--font-headline)', fontSize: '1.75rem', color: '#fff' },
    subtitle: { color: 'rgba(255,255,255,0.45)', fontSize: '0.9rem', marginBottom: '2rem' },
    sectionTitle: { fontFamily: 'var(--font-headline)', fontSize: '1.3rem', color: '#F0C75E', marginTop: '2.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(240, 199, 94, 0.2)', paddingBottom: '0.5rem' },
    card: { background: '#1a1a1a', padding: '1.5rem', marginBottom: '1rem', border: '1px solid rgba(255,255,255,0.06)' },
    cardTest: { background: '#1f1604', padding: '1.5rem', marginBottom: '1rem', border: '1px solid rgba(240, 199, 94, 0.2)' },
    label: { fontSize: '0.85rem', fontWeight: 700, color: '#fff', marginBottom: '0.25rem' },
    desc: { fontSize: '0.75rem', color: 'rgba(255,255,255,0.4)', marginBottom: '0.75rem' },
    row: { display: 'flex', gap: '0.75rem', alignItems: 'flex-start' },
    input: { flex: 1, padding: '0.6rem 0.75rem', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.9rem', fontFamily: 'var(--font-body)', outline: 'none' },
    textarea: { flex: 1, padding: '0.6rem 0.75rem', background: '#0a0a0a', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontSize: '0.9rem', fontFamily: 'var(--font-body)', outline: 'none', minHeight: '80px', resize: 'vertical' },
    saveBtn: { padding: '0.6rem 1.25rem', background: '#F0C75E', color: '#1a1a1a', border: 'none', fontWeight: 700, fontSize: '0.75rem', cursor: 'pointer', whiteSpace: 'nowrap' },
  };

  const renderField = (f, isTest) => (
    <div key={f.key} style={isTest ? s.cardTest : s.card}>
      <div style={s.label}>{f.label}</div>
      {f.desc && <div style={s.desc}>{f.desc}</div>}
      <div style={s.row}>
        {f.type === 'toggle' ? (
          <select style={s.input} value={settings[f.key] || 'false'} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })}>
            <option value="true">Bật (True)</option>
            <option value="false">Tắt (False)</option>
          </select>
        ) : f.type === 'textarea' ? (
          <textarea 
            style={{ 
              ...s.textarea, 
              minHeight: f.height || '80px', 
              fontFamily: f.height ? 'Consolas, monospace' : 'inherit',
              lineHeight: '1.5'
            }} 
            value={settings[f.key] || ''} 
            onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} 
          />
        ) : (
          <input style={s.input} value={settings[f.key] || ''} onChange={e => setSettings({ ...settings, [f.key]: e.target.value })} />
        )}
        <button style={s.saveBtn} onClick={() => saveSetting(f.key)} disabled={saving === f.key}>
          {saving === f.key ? '...' : 'SAVE'}
        </button>
      </div>
    </div>
  );

  return (
    <div>
      <h1 style={s.title}>Settings</h1>
      <p style={s.subtitle}>Configure site settings and social links</p>

      <h2 style={s.sectionTitle}>General Settings</h2>
      {settingFields.map(f => renderField(f, false))}

      <h2 style={s.sectionTitle}>Branch 2 Configuration (Woodfired Meatery — 18 Thủ Khoa Huân)</h2>
      {branch2Fields.map(f => renderField(f, false))}

      <h2 style={s.sectionTitle}>Facebook Bot Integration</h2>
      {botFields.map(f => renderField(f, false))}

      <h2 style={{...s.sectionTitle, color: '#ff4d4f', borderBottomColor: 'rgba(255, 77, 79, 0.2)'}}>Test Mode Configurations</h2>
      <p style={{...s.desc, marginBottom: '1.5rem', color: '#ff4d4f'}}>
        Dùng cho việc thử nghiệm hệ thống. Khi bật Test Mode, dữ liệu sẽ được gửi vào Test Email và Test Google Sheet thay vì hệ thống thật.
      </p>
      {testFields.map(f => renderField(f, true))}
    </div>
  );
}
