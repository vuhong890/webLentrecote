// Shared Multi-Branch configuration & helpers for L'Entrecôte Vietnam

export const BRANCH_KEYS = {
  ALL: 'all',
  BRANCH_1: 'branch_1',
  BRANCH_2: 'branch_2',
};

export const DEFAULT_BRANCHES = {
  branch_1: {
    key: 'branch_1',
    code: 'CN1',
    shortName: 'Đông Du (Q.1)',
    name: "L'Entrecôte – Social Meating",
    label_en: "Branch 1: L'Entrecôte – Social Meating (Dong Du)",
    label_vi: "Chi nhánh 1: L'Entrecôte – Social Meating (Đông Du)",
    label_ja: "1号店：L'Entrecôte – Social Meating（ドンユー通り）",
    address_en: 'Level 2, 63 Dong Du, Ben Nghe Ward, District 1, HCMC',
    address_vi: 'Lầu 2, 63 Đông Du, Phường Bến Nghé, Quận 1, TP.HCM',
    address_ja: 'ホーチミン市1区ベンゲー区ドンユー通り63番地 2階',
    phone: '(+84) 32 7157 002',
    email: 'booking@lentrecotevietnam.com',
    hours_en: 'Open daily: 11:00 – 14:00 | 16:00 – 22:00',
    hours_vi: 'Mở cửa hàng ngày: 11:00 – 14:00 | 16:00 – 22:00',
    hours_ja: '年中無休：11:00 – 14:00 | 16:00 – 22:00',
    map_embed_url:
      'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3919.5!2d106.7041782!3d10.7754419!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31752fbba5c3008f%3A0x6f4e96e3aff8d93!2sL%E2%80%99Entrecote%20-%20Social%20Meating!5e0!3m2!1sen!2s',
    parking_vi: [
      '55 Đông Du: 10.000 VNĐ / xe máy',
      '63 Đông Du: 30.000 VNĐ / xe máy',
      'Ô tô: 63 Đông Du (khoảng 25.000–40.000 VNĐ / giờ)',
    ],
    parking_en: [
      '55 Dong Du: 10,000 VND / motorbike',
      '63 Dong Du: 30,000 VND / motorbike',
      'Car parking: 63 Dong Du (approximately 25,000–40,000 VND / hour)',
    ],
    parking_chat:
      '- Xe máy/Scooter: 55 Đông Du (10k/xe) hoặc 63 Đông Du (30k/xe).\n- Xe hơi/Car: 63 Đông Du (25k/hr).',
  },
  branch_2: {
    key: 'branch_2',
    code: 'CN2',
    shortName: 'Thủ Khoa Huân',
    name: "L'Entrecôte – Woodfired Meatery",
    label_en: "Branch 2: L'Entrecôte – Woodfired Meatery (Thu Khoa Huan)",
    label_vi: "Chi nhánh 2: L'Entrecôte – Woodfired Meatery (Thủ Khoa Huân)",
    label_ja: "2号店：L'Entrecôte – Woodfired Meatery（トゥコアフアン通り）",
    address_en: 'Level 2, 18 Thu Khoa Huan, Ben Thanh, Ho Chi Minh City',
    address_vi: 'Lầu 2, 18 Thủ Khoa Huân, Phường Bến Thành, TP. Hồ Chí Minh',
    address_ja: 'ホーチミン市ベンタイン区トゥコアフアン通り18番地 2階',
    phone: '+84 965 718 101',
    email: 'booking2@lentrecotevietnam.com',
    hours_en: 'Mon – Thu: 16:00 – 23:00 | Fri – Sun: 11:00 – 14:00 & 16:00 – 23:00',
    hours_vi: 'Thứ 2 – Thứ 5: 16:00 – 23:00 | Thứ 6 – CN: 11:00 – 14:00 & 16:00 – 23:00',
    hours_ja: '月〜木：16:00 – 23:00 | 金〜日：11:00 – 14:00・16:00 – 23:00',
    map_embed_url:
      'https://maps.google.com/maps?q=18%20Thu%20Khoa%20Huan,%20Ben%20Thanh,%20Ho%20Chi%20Minh%20City&t=&z=16&ie=UTF8&iwloc=&output=embed',
    parking_vi: [
      'Xe máy / Scooter: Dưới lầu (20.000 VNĐ / xe)',
      'Xe hơi / Ô tô: Đối diện bên đường (25.000 VNĐ / giờ)',
    ],
    parking_en: [
      'Motorbike / Scooter: Downstairs (20,000 VND / vehicle)',
      'Car parking: Across the street (25,000 VND / hour)',
    ],
    parking_chat:
      '- Xe máy/Scooter: Dưới lầu/Downstairs (20k/xe).\n- Xe hơi/Car: Đối diện bên đường/Across the street (25k/hr).',
  },
};

/**
 * Chuẩn hóa chuỗi chi nhánh bất kỳ thành 'branch_1' hoặc 'branch_2'
 */
export function normalizeBranchKey(value) {
  if (!value) return BRANCH_KEYS.BRANCH_1;
  const s = String(value).toLowerCase().trim();
  if (
    s === 'branch_2' ||
    s === 'cn2' ||
    s === '2' ||
    s.includes('woodfired') ||
    s.includes('meatery') ||
    s.includes('thu khoa huan') ||
    s.includes('thủ khoa huân') ||
    s.includes('chi nhánh 2') ||
    s.includes('chi nhanh 2') ||
    s.includes('branch 2') ||
    s.includes('cơ sở 2') ||
    s.includes('co so 2') ||
    s.includes('18 ') ||
    s.includes('bến thành') ||
    s.includes('ben thanh')
  ) {
    return BRANCH_KEYS.BRANCH_2;
  }
  return BRANCH_KEYS.BRANCH_1;
}

/**
 * Gộp thông tin chi nhánh mặc định với cài đặt động từ bảng site_settings
 */
export function getBranchesConfig(settings = {}) {
  const b1 = {
    ...DEFAULT_BRANCHES.branch_1,
    phone: settings.restaurant_phone || DEFAULT_BRANCHES.branch_1.phone,
    email: settings.restaurant_email || DEFAULT_BRANCHES.branch_1.email,
  };

  const b2 = {
    ...DEFAULT_BRANCHES.branch_2,
    name: settings.branch2_name || DEFAULT_BRANCHES.branch_2.name,
    address_en: settings.branch2_address_en || DEFAULT_BRANCHES.branch_2.address_en,
    address_vi: settings.branch2_address_vi || DEFAULT_BRANCHES.branch_2.address_vi,
    address_ja: settings.branch2_address_ja || DEFAULT_BRANCHES.branch_2.address_ja,
    phone: settings.branch2_phone || DEFAULT_BRANCHES.branch_2.phone,
    email: settings.branch2_email || settings.restaurant_email || DEFAULT_BRANCHES.branch_2.email,
    hours_en: settings.branch2_hours_en || DEFAULT_BRANCHES.branch_2.hours_en,
    hours_vi: settings.branch2_hours_vi || DEFAULT_BRANCHES.branch_2.hours_vi,
    hours_ja: settings.branch2_hours_ja || DEFAULT_BRANCHES.branch_2.hours_ja,
    map_embed_url: settings.branch2_map_url || DEFAULT_BRANCHES.branch_2.map_embed_url,
  };

  return {
    branch_1: b1,
    branch_2: b2,
    isBranch2Enabled: settings.branch2_enabled === 'true',
  };
}

export function getBranchInfo(branchValue, settings = {}) {
  const key = normalizeBranchKey(branchValue);
  const cfg = getBranchesConfig(settings);
  return cfg[key] || cfg.branch_1;
}

const LUNCH_SLOTS = [
  { value: '11:00', label: '11:00 AM' },
  { value: '11:30', label: '11:30 AM' },
  { value: '12:00', label: '12:00 PM' },
  { value: '12:30', label: '12:30 PM' },
  { value: '13:00', label: '1:00 PM' },
  { value: '13:30', label: '1:30 PM' },
  { value: '14:00', label: '2:00 PM' },
];

const DINNER_SLOTS_22 = [
  { value: '16:00', label: '4:00 PM' },
  { value: '16:30', label: '4:30 PM' },
  { value: '17:00', label: '5:00 PM' },
  { value: '17:30', label: '5:30 PM' },
  { value: '18:00', label: '6:00 PM' },
  { value: '18:30', label: '6:30 PM' },
  { value: '19:00', label: '7:00 PM' },
  { value: '19:30', label: '7:30 PM' },
  { value: '20:00', label: '8:00 PM' },
  { value: '20:30', label: '8:30 PM' },
  { value: '21:00', label: '9:00 PM' },
  { value: '21:30', label: '9:30 PM' },
  { value: '22:00', label: '10:00 PM' },
];

const DINNER_SLOTS_23 = [
  ...DINNER_SLOTS_22,
  { value: '22:30', label: '10:30 PM' },
  { value: '23:00', label: '11:00 PM' },
];

/**
 * Trả về danh sách khung giờ đặt bàn hợp lệ cách nhau 30 phút theo Chi nhánh & Ngày đặt
 * - CN1: Mọi ngày 11:00 - 14:00 | 16:00 - 22:00
 * - CN2: Thứ 2 - Thứ 5: 16:00 - 23:00 | Thứ 6 - CN: 11:00 - 14:00 | 16:00 - 23:00
 */
export function getAvailableTimeSlots(branchValue, dateStr = '') {
  const key = normalizeBranchKey(branchValue);
  if (key === BRANCH_KEYS.BRANCH_1) {
    return [...LUNCH_SLOTS, ...DINNER_SLOTS_22];
  }

  // Branch 2: kiểm tra thứ trong tuần (0=CN, 1=T2, 2=T3, 3=T4, 4=T5, 5=T6, 6=T7)
  if (dateStr) {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const dayOfWeek = d.getDay();
      const isMonToThu = dayOfWeek >= 1 && dayOfWeek <= 4;
      if (isMonToThu) {
        return [...DINNER_SLOTS_23];
      }
    }
  }
  return [...LUNCH_SLOTS, ...DINNER_SLOTS_23];
}

/**
 * Lấy Chat ID Telegram phù hợp theo chi nhánh (hỗ trợ cả Web Bot & FB/IG Bot)
 */
export function resolveTelegramChatId(branchValue, settings = {}, { isTestMode = false, isFbBot = false } = {}) {
  if (isTestMode && isFbBot && settings.facebook_test_chat_id) {
    return settings.facebook_test_chat_id;
  }
  const key = normalizeBranchKey(branchValue);
  if (key === BRANCH_KEYS.BRANCH_2) {
    if (isFbBot && settings.branch2_fb_telegram_chat_id) {
      return settings.branch2_fb_telegram_chat_id;
    }
    if (settings.branch2_telegram_chat_id) {
      return settings.branch2_telegram_chat_id;
    }
  }
  return process.env.TELEGRAM_CHAT_ID;
}

/**
 * Lấy Link Google Sheet Webhook phù hợp theo chi nhánh
 */
export function resolveGoogleSheetUrl(branchValue, settings = {}, { isTestMode = false } = {}) {
  if (isTestMode) {
    return settings.test_google_sheet_url || process.env.GOOGLE_SHEETS_WEBHOOK_URL || '';
  }
  const key = normalizeBranchKey(branchValue);
  if (key === BRANCH_KEYS.BRANCH_2) {
    return settings.branch2_google_sheet_url || '';
  }
  return settings.google_sheet_url || process.env.GOOGLE_SHEETS_WEBHOOK_URL || '';
}
