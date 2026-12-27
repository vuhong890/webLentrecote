import { createClient } from '@supabase/supabase-js';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút
const menuCache = new Map();

function getServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !serviceKey) return null;
  return createClient(supabaseUrl, serviceKey);
}

/**
 * Lấy danh sách món ăn & giá niêm yết thực tế từ Supabase (bảng menu_items)
 * để nạp vào System Instruction cho AI Chatbot (có cache 5 phút).
 */
export async function getLiveMenuContext({ branch = 'branch_1', forceRefresh = false } = {}) {
  const cacheKey = branch || 'branch_1';
  const cached = menuCache.get(cacheKey);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.text;
  }

  const client = getServiceClient();
  if (!client) return '';

  try {
    const { data, error } = await client
      .from('menu_items')
      .select('name_en, name_vi, price, badge, is_available, branch, sort_order, menu_categories(name_en, slug, sort_order)')
      .eq('is_available', true)
      .order('sort_order', { ascending: true });

    if (error || !Array.isArray(data)) {
      console.error('[menuContext] Lỗi truy vấn menu_items:', error?.message);
      return cached?.text || '';
    }

    // Lọc món ăn hợp lệ (bỏ mục drinks vì drinks là ảnh menu, giữ đúng chi nhánh, giá > 0)
    const foodItems = data.filter(item => {
      const cat = item.menu_categories;
      if (!cat || cat.slug === 'drinks') return false;
      const itemBranch = item.branch || 'all';
      if (itemBranch !== 'all' && itemBranch !== cacheKey) return false;
      return Number(item.price) > 0;
    });

    if (foodItems.length === 0) return '';

    // Nhóm theo danh mục theo đúng thứ tự sort_order của category
    const categoryMap = new Map();
    for (const item of foodItems) {
      const catName = item.menu_categories?.name_en || 'Other';
      const catOrder = item.menu_categories?.sort_order ?? 999;
      if (!categoryMap.has(catName)) {
        categoryMap.set(catName, { order: catOrder, items: [] });
      }
      categoryMap.get(catName).items.push(item);
    }

    const sortedCategories = [...categoryMap.entries()].sort((a, b) => a[1].order - b[1].order);

    const lines = [
      '# THỰC ĐƠN & GIÁ NIÊM YẾT CHÍNH THỨC (DỮ LIỆU LIVE TỪ WEBSITE — CHƯA BAO GỒM VAT):',
      'Lưu ý: Chỉ trích dẫn đúng tên món và đúng con số giá có trong danh sách dưới đây. Nếu món ghi nhiều trọng lượng/size nhưng chỉ có 1 mức giá (VD: 130G & 180G: 430.000 VNĐ), chỉ báo "từ 430.000 VNĐ" và mời xem chi tiết tại Menu — TUYỆT ĐỐI KHÔNG tự đoán giá của size còn lại hay đồ uống.',
    ];

    for (const [catName, group] of sortedCategories) {
      lines.push(`\n## ${catName}:`);
      for (const item of group.items) {
        const priceFormatted = `${Number(item.price).toLocaleString('vi-VN')} VNĐ`;
        const badgeTag = item.badge ? ` [${item.badge}]` : '';
        const viPart = item.name_vi && item.name_vi.trim().toLowerCase() !== (item.name_en || '').trim().toLowerCase()
          ? ` (${item.name_vi.trim()})`
          : '';
        lines.push(`- ${item.name_en}${viPart}${badgeTag}: ${priceFormatted}`);
      }
    }

    const text = lines.join('\n');
    menuCache.set(cacheKey, { text, fetchedAt: Date.now() });
    return text;
  } catch (err) {
    console.error('[menuContext] Lỗi ngoại lệ:', err?.message);
    return cached?.text || '';
  }
}
