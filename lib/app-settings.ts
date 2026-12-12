import { supabaseAdmin } from '@/lib/supabase-admin';

export type AppSettings = {
  schoolName: string;
  logoUrl: string | null;
};

export async function getAppSettings(): Promise<AppSettings> {
  const fallbackName = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'โรงเรียนวิทยาคม';
  try {
    const { data, error } = await supabaseAdmin
      .from('app_settings')
      .select('school_name, logo_url')
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) {
      return { schoolName: fallbackName, logoUrl: null };
    }

    return {
      schoolName: data.school_name?.trim() || fallbackName,
      logoUrl: data.logo_url?.trim() || null,
    };
  } catch {
    return { schoolName: fallbackName, logoUrl: null };
  }
}
