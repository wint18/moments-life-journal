import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const gate = document.getElementById('auth-gate');
const form = document.getElementById('login-form');
const errorBox = document.getElementById('auth-error');
const loginButton = document.getElementById('login-button');
const emailLabel = document.getElementById('signed-in-email');
const logoutButton = document.getElementById('logout-button');

function setMigrationStatus(message, isError = false) {
  const el = document.getElementById('cloud-migration-status');
  if (el) {
    el.textContent = message;
    el.style.color = isError ? '#a4473d' : '#6f765e';
  }
}

// Stable UUID derived from legacy type + numeric/string local ID.
// Re-running the migration produces the same IDs, so upsert will not duplicate rows.
function legacyUuid(type, oldId) {
  const input = `${type}:${String(oldId)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b) >>> 0;
  }
  const hex = (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0') +
    (h1 ^ h2).toString(16).padStart(8, '0') + (h2 ^ 0xa5a5a5a5).toString(16).padStart(8, '0')).slice(0, 32);
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-4${hex.slice(13,16)}-8${hex.slice(17,20)}-${hex.slice(20,32)}`;
}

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
      setMigrationStatus('已登入。正在讀取雲端日記…');
      try {
        const results = await Promise.allSettled([
          window.momentsDiaryCloud.list(),
          window.momentsRecordsCloud.listAll()
        ]);
        const diaryResult = results[0], otherResult = results[1];
        const messages = [];
        if (diaryResult.status === 'fulfilled') {
          const diaryRows = diaryResult.value;
          if (typeof window.momentsOnCloudDiaryLoaded === 'function') window.momentsOnCloudDiaryLoaded(diaryRows);
          messages.push(`日記 ${diaryRows.length} 筆`);
        } else {
          if (typeof window.momentsOnCloudDiaryError === 'function') window.momentsOnCloudDiaryError(diaryResult.reason);
          messages.push(`日記讀取失敗：${diaryResult.reason.message}`);
        }
        if (otherResult.status === 'fulfilled') {
          const otherRows = otherResult.value;
          if (typeof window.momentsOnCloudRecordsLoaded === 'function') window.momentsOnCloudRecordsLoaded(otherRows);
          messages.push(`旅行 ${otherRows.filter(r => r.type === 'travel').length} 筆、人物 ${otherRows.filter(r => r.type === 'person').length} 筆、重要時刻 ${otherRows.filter(r => r.type === 'event').length} 筆`);
        } else {
          if (typeof window.momentsOnCloudRecordsError === 'function') window.momentsOnCloudRecordsError(otherResult.reason);
          messages.push(`其他生活記錄讀取失敗：${otherResult.reason.message}`);
        }
        const hasError = results.some(r => r.status === 'rejected');
        setMigrationStatus(`雲端同步結果：${messages.join('；')}。本機資料仍保留。`, hasError);
      } catch (e) {
        setMigrationStatus(`雲端資料讀取失敗：${e.message}。本機資料仍保留，請先不要清除瀏覽器資料。`, true);
        if (typeof window.momentsOnCloudDiaryError === 'function') window.momentsOnCloudDiaryError(e);
        if (typeof window.momentsOnCloudRecordsError === 'function') window.momentsOnCloudRecordsError(e);
      }
    }
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) errorBox.textContent = error.message;
  // Defer until the cloud CRUD APIs below have been attached to window.
  queueMicrotask(() => showSession(session));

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

  // Manual, repeat-safe migration. It never deletes or modifies localStorage.
  window.momentsCloudMigrate = async function () {
    setMigrationStatus('正在檢查登入狀態與本機資料…');
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) throw new Error('目前沒有有效的登入帳號，請重新登入後再試。');

    let records;
    try { records = JSON.parse(localStorage.getItem('moments_archive_v1') || '[]'); }
    catch { throw new Error('本機資料格式無法讀取。原始資料沒有被修改。'); }
    if (!Array.isArray(records)) throw new Error('本機資料不是有效的記錄清單。');
    if (!records.length) throw new Error('目前瀏覽器沒有找到 moments_archive_v1 記錄。請勿清除瀏覽器資料。');

    const groups = {
      diary: [], travel: [], person: [], event: []
    };
    let skipped = 0;
    for (const r of records) {
      if (!r || !groups[r.type]) { skipped++; continue; }
      const id = legacyUuid(r.type, r.id ?? `${r.created ?? ''}:${r.title ?? ''}`);
      const base = { id, user_id: user.id, share: Boolean(r.share), created_at: r.created || new Date().toISOString() };
      if (r.type === 'diary') groups.diary.push({ ...base, title: r.title || '未命名日記', content: r.body || '', mood: r.mood || null, entry_date: r.date || null });
      if (r.type === 'travel') groups.travel.push({ ...base, title: r.title || '未命名旅程', location: r.place || null, start_date: r.date || null, end_date: null, description: r.body || '' });
      if (r.type === 'person') groups.person.push({ ...base, title: r.title || '未命名人物', relation: r.relation || null, description: r.body || '', event_date: r.date || null });
      if (r.type === 'event') groups.event.push({ ...base, title: r.title || '未命名時刻', description: r.body || '', event_date: r.date || null });
    }

    const tasks = [
      ['diary', 'journal_entries', groups.diary],
      ['travel', 'trips', groups.travel],
      ['person', 'people', groups.person],
      ['event', 'important_events', groups.event]
    ];
    const result = {};
    for (const [label, table, rows] of tasks) {
      if (!rows.length) { result[label] = 0; continue; }
      const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
      if (error) throw new Error(`${table} 匯入失敗：${error.message}`);
      const ids = rows.map(x => x.id);
      const { data, error: verifyError } = await supabase.from(table).select('id').in('id', ids);
      if (verifyError) throw new Error(`${table} 核對失敗：${verifyError.message}`);
      if ((data || []).length !== rows.length) throw new Error(`${table} 核對筆數不一致，請先不要刪除本機資料。`);
      result[label] = rows.length;
    }
    return { result, skipped, sourceCount: records.length };
  };

  window.momentsSupabase = supabase;

  // Phase 3: cloud-first diary CRUD. LocalStorage is never cleared or rewritten here.
  window.momentsDiaryCloud = {
    async list() {
      const { data, error } = await supabase.from('journal_entries')
        .select('id,user_id,title,content,mood,entry_date,share,created_at')
        .order('entry_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    async create(record) {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('登入狀態已失效，請重新登入。');
      const { data, error } = await supabase.from('journal_entries').insert({
        user_id: user.id, title: record.title, content: record.body || '',
        mood: record.mood || null, entry_date: record.date || null,
        share: Boolean(record.share)
      }).select('id,user_id,title,content,mood,entry_date,share,created_at').single();
      if (error) throw error;
      return data;
    },
    async update(id, record) {
      const { data, error } = await supabase.from('journal_entries').update({
        title: record.title, content: record.body || '',
        mood: record.mood || null, entry_date: record.date || null,
        share: Boolean(record.share)
      }).eq('id', id)
        .select('id,user_id,title,content,mood,entry_date,share,created_at').single();
      if (error) throw error;
      return data;
    },
    async remove(id) {
      const { error } = await supabase.from('journal_entries').delete().eq('id', id);
      if (error) throw error;
    }
  };

  // Phase 4: cloud CRUD for trips, people, and important events.
  // All reads/writes are scoped by Supabase RLS to the signed-in user.
  window.momentsRecordsCloud = {
    async listAll() {
      const specs = [
        ['travel', 'trips', 'id,user_id,title,location,start_date,end_date,description,share,created_at'],
        ['person', 'people', 'id,user_id,title,relation,event_date,description,share,created_at'],
        ['event', 'important_events', 'id,user_id,title,event_date,description,share,created_at']
      ];
      const results = await Promise.all(specs.map(async ([type, table, columns]) => {
        const { data, error } = await supabase.from(table).select(columns);
        if (error) throw new Error(`${table} 讀取失敗：${error.message}`);
        return (data || []).map(row => ({
          id: row.id, type, title: row.title,
          date: type === 'travel' ? (row.start_date || '') : (row.event_date || ''),
          place: type === 'travel' ? (row.location || '') : '',
          relation: row.relation || '', body: row.description || '',
          share: Boolean(row.share), created: row.created_at, _cloud: true
        }));
      }));
      return results.flat().sort((a,b) => String(b.date || b.created || '').localeCompare(String(a.date || a.created || '')));
    },
    async create(record) {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('登入狀態已失效，請重新登入。');
      const common = { user_id: user.id, title: record.title, share: Boolean(record.share) };
      let table, payload;
      if (record.type === 'travel') { table = 'trips'; payload = { ...common, location: record.place || null, start_date: record.date || null, description: record.body || '', end_date: null }; }
      else if (record.type === 'person') { table = 'people'; payload = { ...common, relation: record.relation || null, event_date: record.date || null, description: record.body || '' }; }
      else if (record.type === 'event') { table = 'important_events'; payload = { ...common, event_date: record.date || null, description: record.body || '' }; }
      else throw new Error('不支援的記錄類型。');
      const { data, error } = await supabase.from(table).insert(payload).select('*').single();
      if (error) throw error;
      return this.mapRow(record.type, data);
    },
    async update(type, id, record) {
      let table, payload;
      if (type === 'travel') { table = 'trips'; payload = { title: record.title, location: record.place || null, start_date: record.date || null, description: record.body || '', share: Boolean(record.share) }; }
      else if (type === 'person') { table = 'people'; payload = { title: record.title, relation: record.relation || null, event_date: record.date || null, description: record.body || '', share: Boolean(record.share) }; }
      else if (type === 'event') { table = 'important_events'; payload = { title: record.title, event_date: record.date || null, description: record.body || '', share: Boolean(record.share) }; }
      else throw new Error('不支援的記錄類型。');
      const { data, error } = await supabase.from(table).update(payload).eq('id', id).select('*').single();
      if (error) throw error;
      return this.mapRow(type, data);
    },
    async remove(type, id) {
      const table = type === 'travel' ? 'trips' : type === 'person' ? 'people' : type === 'event' ? 'important_events' : null;
      if (!table) throw new Error('不支援的記錄類型。');
      const { error } = await supabase.from(table).delete().eq('id', id);
      if (error) throw error;
    },
    mapRow(type, row) {
      return { id: row.id, type, title: row.title,
        date: type === 'travel' ? (row.start_date || '') : (row.event_date || ''),
        place: type === 'travel' ? (row.location || '') : '', relation: row.relation || '',
        body: row.description || '', share: Boolean(row.share), created: row.created_at, _cloud: true };
    }
  };

}

window.runMomentsMigration = async function () {
  const button = document.getElementById('cloud-migration-button');
  if (button) { button.disabled = true; button.textContent = '正在遷移…'; }
  try {
    if (!window.momentsCloudMigrate) throw new Error('雲端遷移模組尚未載入，請重新整理頁面。');
    const r = await window.momentsCloudMigrate();
    const x = r.result;
    const msg = `遷移及核對成功：日記 ${x.diary} 筆、旅行 ${x.travel} 筆、人物 ${x.person} 筆、重要時刻 ${x.event} 筆。略過 ${r.skipped} 筆非文字／不支援記錄。原始本機資料仍完整保留。`;
    setMigrationStatus(msg);
    alert(msg);
  } catch (e) {
    setMigrationStatus(`遷移未完成：${e.message}。本機資料未刪除。`, true);
    alert(`遷移未完成：${e.message}\n\n請保留本機資料與備份，將錯誤訊息回報。`);
  } finally {
    if (button) { button.disabled = false; button.textContent = '遷移本機文字記錄到雲端'; }
  }
};
