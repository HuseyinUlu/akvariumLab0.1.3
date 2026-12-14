import {
  createClient as createSupabaseClient,
  SupabaseClient,
} from '@supabase/supabase-js';

let supabaseInstance: SupabaseClient | null = null;

export const createClient = (): SupabaseClient | null => {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return null;
  }

  supabaseInstance = createSupabaseClient(supabaseUrl, supabaseKey);
  return supabaseInstance;
};

export const supabase: SupabaseClient | null = createClient();