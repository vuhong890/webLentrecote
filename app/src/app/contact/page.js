import { getSupabase } from '@/lib/supabase-server';
import ContactClient from './ContactClient';

const supabase = getSupabase();



export const metadata = {
  title: "Contact | L'Entrecôte",
  description: "Get in touch with L'Entrecôte for reservations, private events, and general inquiries.",
};

export default async function Contact() {
  const [
    { data: pageData },
    { data: settingsData }
  ] = await Promise.all([
    supabase.from('page_sections').select('*').eq('page', 'contact').order('sort_order'),
    supabase.from('site_settings').select('key, value')
  ]);

  const ps = {};
  (Array.isArray(pageData) ? pageData : []).forEach(s => { ps[s.section_key] = s; });

  const siteSettings = {};
  (Array.isArray(settingsData) ? settingsData : []).forEach(s => { siteSettings[s.key] = s.value; });

  return (
    <ContactClient initialPageSections={ps} siteSettings={siteSettings} />
  );
}
