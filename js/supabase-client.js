// js/supabase-client.js

// Replace these with your actual Supabase project URL and Anon Key
const SUPABASE_URL = 'https://uzeivroviumjuamptgbr.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6ZWl2cm92aXVtanVhbXB0Z2JyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5OTE3MzUsImV4cCI6MjA5MjU2NzczNX0.K9FjTZi3B5eV1RBGXxVqBgQJrIkiSRtvfloCNURr48s';

// Initialize the Supabase client
// We assume the Supabase library is loaded globally via CDN in the HTML files
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Helper to get current session and profile
async function getCurrentUser() {
    const { data: { session }, error } = await supabaseClient.auth.getSession();
    if (error || !session) return null;

    // Fetch profile data
    const { data: profile } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();

    return { ...session.user, profile };
}

window.supabaseClient = supabaseClient;
window.getCurrentUser = getCurrentUser;
