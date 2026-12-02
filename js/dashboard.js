import { supabase } from './supabase.js';

// ========== 1. ПРОВЕРКА АВТОРИЗАЦИИ ==========
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';

const userId = session.user.id;

// ========== 2. ПРОФИЛЬ ==========
let profile = null;
{
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
  profile = data;
  const chip = document.getElementById('userChip');
  chip.textContent = `${profile.full_name} · ${profile.role}`;
  chip.style.background = profile.role_gradient;
  chip.style.boxShadow = profile.role_glow;
}

// ========== 3. КАТЕГОРИИ ==========
const { data: categories } = await supabase.from('categories').select('*').order('id');
const grid = document.getElementById('cardsGrid');
grid.innerHTML = '';
categories.forEach(c => {
  const div = document.createElement('div');
  div.className = 'card';
  div.style.backgroundImage = `url('${c.bg_image}')`;
  div.innerHTML = `<span>${c.title}</span>`;
  div.onclick = () => openCategory(c);
  grid.appendChild(div);
});

// ========== 4. ЛЕНТА ==========
async function loadFeed() {
  const { data: posts } = await supabase
    .from('posts').select('*')
    .order('created_at', { ascending: false }).limit(15);
  const feed = document.getElementById('feed');
  if (!posts || !posts.length) { feed.innerHTML = '<p style="color:#64748b">Записей пока нет.</p>'; return; }
  feed.innerHTML = posts.map(p => `
    <div class="post-item">
      <h4>${escapeHtml(p.title)}</h4>
      <p>${escapeHtml(p.body || '')}</p>
      <div class="post-meta">${escapeHtml(p.category_slug)} · ${escapeHtml(p.author_name || '—')} · ${new Date(p.created_at).toLocaleString('ru-RU')}</div>
    </div>
  `).join('');
}
loadFeed();

// ========== 5. ВЫХОД ==========
document.getElementById('logoutBtn').onclick = async () => {
  await supabase.auth.signOut();
  window.location.href = 'index.html';
};

// ========== 6. МОДАЛКА / РАЗДЕЛ ==========
const modalBg = document.getElementById('modalBg');
const modalContent = document.getElementById('modalContent');

async function openCategory(cat) {
  modalBg.classList.add('open');
  modalContent.innerHTML = `<h3>${cat.title}</h3><p style="color:#94a3b8">Загрузка...</p>`;

  const { data: posts } = await supabase.from('posts')
    .select('*').eq('category_slug', cat.slug)
    .order('created_at', { ascending: false }).limit(50);

  modalContent.innerHTML = `
    <h3>${cat.title}</h3>
    <div id="catList">
      ${posts && posts.length ? posts.map(p => `
        <div class="post-item">
          <h4>${escapeHtml(p.title)}</h4>
          <p>${escapeHtml(p.body || '')}</p>
          <div class="post-meta">Автор: ${escapeHtml(p.author_name || '—')} · ${new Date(p.created_at).toLocaleString('ru-RU')}</div>
        </div>
      `).join('') : '<p style="color:#64748b">Пока пусто.</p>'}
    </div>
    <hr style="margin:20px 0;border-color:rgba(96,165,250,0.2)">
    <h3>Добавить запись</h3>
    <input id="newTitle" placeholder="Заголовок">
    <textarea id="newBody" placeholder="Текст записи..."></textarea>
    <button class="primary" id="addBtn">Опубликовать</button>
    <button class="close" onclick="document.getElementById('modalBg').classList.remove('open')">Закрыть</button>
  `;

  document.getElementById('addBtn').onclick = async () => {
    const title = document.getElementById('newTitle').value.trim();
    const body  = document.getElementById('newBody').value.trim();
    if (!title) return alert('Введите заголовок');
    const { error } = await supabase.from('posts').insert({
      category_slug: cat.slug, title, body,
      author_id: userId, author_name: profile.full_name
    });
    if (error) return alert('Ошибка: ' + error.message);
    await loadFeed();
    openCategory(cat);
  };
}

modalBg.addEventListener('click', (e) => {
  if (e.target === modalBg) modalBg.classList.remove('open');
});

// утилита
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }