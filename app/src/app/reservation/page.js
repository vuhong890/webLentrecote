import { getSupabase } from '@/lib/supabase-server';
import ReservationClient from './ReservationClient';

const supabase = getSupabase();



export const metadata = {
  title: "Reservation | L'Entrecôte",
  description: "Secure your table at L'Entrecôte. An unforgettable dining experience awaits.",
};

export default async function Reservation() {
  const [{ data: pageData }, { data: settingsData }] = await Promise.all([
    supabase
      .from('page_sections')
      .select('*')
      .eq('page', 'reservation')
      .order('sort_order'),
    supabase
      .from('site_settings')
      .select('key, value'),
  ]);

  const ps = {};
  (Array.isArray(pageData) ? pageData : []).forEach(s => { ps[s.section_key] = s; });

  const settings = {};
  (Array.isArray(settingsData) ? settingsData : []).forEach(s => { settings[s.key] = s.value; });

  return (
    <ReservationClient initialPageSections={ps} siteSettings={settings} />
  );
}
