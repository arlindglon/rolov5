import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pabcxefevypgvpomjlor.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBhYmN4ZWZldnlwZ3Zwb21qbG9yIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NjA2NzkwMiwiZXhwIjoyMDkxNjQzOTAyfQ.30MxmheQ_h1klc0W4Rq_g9Dh4lAFwQuI3ZPQTjAbt1s';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
