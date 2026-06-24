// src/lib/supabaseClient.ts or lib/supabaseClient.ts
import { createClient } from '@supabase/supabase-js';
// Note: If you are on the client-side mobile SDK, use: import { createClient } from '@supabase/supabase-js';

// Replace these with your actual Dantel project credentials
const supabaseUrl = 'https://wevfbtkecayvdgnxxwqg.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndldmZidGtlY2F5dmRnbnh4d3FnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY0MTc1NDEsImV4cCI6MjA4MTk5MzU0MX0.RRIzQLE70kduqxpSs5l6202h16vf67C3x7V7cBkTV5c';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);