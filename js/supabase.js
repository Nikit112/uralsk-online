// js/supabase.js
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'tsvcroungdfkypbmjhicL';
const SUPABASE_KEY = 'sb_publishable_Srhn8XvLPgYthbZ1OqUo8Q_M6P-BtAJ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);