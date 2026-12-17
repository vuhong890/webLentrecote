import { getSupabase } from '@/lib/supabase-server';
import MenusClient from './MenusClient';

const supabase = getSupabase();



export const metadata = {
  title: "Menus | L'Entrecôte",
  description: "Explore our legendary menu featuring the signature entrecôte steak, golden frites, and fine wines.",
};

export default async function Menus() {
  const [
    { data: pageData },
    { data: categories },
    { data: menuItems },
    { data: settingsData }
  ] = await Promise.all([
    supabase.from('page_sections').select('*').eq('page', 'menus').order('sort_order'),
    supabase.from('menu_categories').select('*').order('sort_order'),
    supabase.from('menu_items').select('*, menu_categories(name_en, name_vi, name_ja, slug)').order('sort_order'),
    supabase.from('site_settings').select('key, value')
  ]);

  const ps = {};
  (Array.isArray(pageData) ? pageData : []).forEach(s => { ps[s.section_key] = s; });

  const siteSettings = {};
  (Array.isArray(settingsData) ? settingsData : []).forEach(s => { siteSettings[s.key] = s.value; });

  return (
    <MenusClient 
      pageSections={ps}
      initialCategories={categories || []}
      allMenuItems={menuItems || []}
      siteSettings={siteSettings}
    />
  );
}
