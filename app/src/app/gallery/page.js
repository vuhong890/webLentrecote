import { getSupabase } from '@/lib/supabase-server';
import GalleryClient from './GalleryClient';

const supabase = getSupabase();



export const metadata = {
  title: "Gallery | L'Entrecôte",
  description: "A visual journey through the exquisite dishes, warm ambiance, and timeless moments at L'Entrecôte.",
};

export default async function Gallery() {
  const [
    { data: pageData },
    { data: images },
    { data: settingsData }
  ] = await Promise.all([
    supabase.from('page_sections').select('*').eq('page', 'gallery').order('sort_order'),
    supabase.from('gallery_images').select('*').order('sort_order'),
    supabase.from('site_settings').select('key, value')
  ]);

  const ps = {};
  (Array.isArray(pageData) ? pageData : []).forEach(s => { ps[s.section_key] = s; });

  const siteSettings = {};
  (Array.isArray(settingsData) ? settingsData : []).forEach(s => { siteSettings[s.key] = s.value; });

  return (
    <GalleryClient 
      initialPageSections={ps}
      initialImages={images || []}
      siteSettings={siteSettings}
    />
  );
}
