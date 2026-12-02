import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.3/+esm';

// Адрес твоего проекта (я его вставил, тут все верно)
const SUPABASE_URL = 'https://tsvcroungdfkypbmjhic.supabase.co'; 

// Вставь сюда ключ. Убедись, что кавычки ' остались по краям!
const SUPABASE_KEY = 'sb_publishable_Srhn8XvLPgYthbZ1OqUo8Q_M6P-BtAJ'; 

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
