import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Brak zmiennych środowiskowych Supabase w pliku .env');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
