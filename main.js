import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const gate = document.getElementById('auth-gate');
const form = document.getElementById('login-form');
const errorBox = document.getElementById('auth-error');
const loginButton = document.getElementById('login-button');
const emailLabel = document.getElementById('signed-in-email');
const logoutButton = document.getElementById('logout-button');

if (!supabaseUrl || !supabaseKey) {
  errorBox.textContent = '尚未設定 Supabase 環境變數。請在 Vercel 加入 VITE_SUPABASE_URL 與 VITE_SUPABASE_PUBLISHABLE_KEY，然後重新部署。';
  form.querySelectorAll('input,button').forEach(el => el.disabled = true);
} else {
  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });

  async function showSession(session) {
    const signedIn = Boolean(session?.user);
    gate.style.display = signedIn ? 'none' : 'grid';
    document.querySelector('.shell').style.visibility = signedIn ? 'visible' : 'hidden';
    emailLabel.textContent = signedIn ? session.user.email : '';
    if (signedIn) {
      // The legacy prototype still stores records locally. Cloud CRUD is the next migration step.
      await window.momentsLoad?.();
    }
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) errorBox.textContent = error.message;
  await showSession(session);

  supabase.auth.onAuthStateChange((_event, nextSession) => {
    queueMicrotask(() => showSession(nextSession));
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.textContent = '';
    loginButton.disabled = true;
    loginButton.textContent = '登入中…';
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) errorBox.textContent = '登入失敗：' + error.message;
    loginButton.disabled = false;
    loginButton.textContent = '登入拾光';
  });

  logoutButton.addEventListener('click', async () => {
    const { error } = await supabase.auth.signOut();
    if (error) alert('登出失敗：' + error.message);
  });

  // Expose only the authenticated client for the next migration modules.
  window.momentsSupabase = supabase;
}

// Keep the existing prototype's local UI behavior for this first authentication milestone.
// It is deliberately not presented as cloud-synced until CRUD and Storage are migrated.
