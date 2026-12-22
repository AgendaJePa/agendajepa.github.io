
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://qstrgpxlrpgeogwfqibr.supabase.co';

const SUPABASE_KEY = 'sb_publishable_pP-O8KPeJ6F6ZNW6irkf7g_Ln9aicdN';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
