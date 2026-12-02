import { supabase } from './supabase.js';

// ========== 1. ПРОВЕРКА АВТОРИЗАЦИИ ==========
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';

const userId = session.user.id;

// ========== 2. ПРОФИЛЬ (безопасная загрузка) ==========
let profile = { 
  full_name: 'Сотрудник', 
  role: 'Сотрудник', 
  role_gradient: 'linear-gradient(135deg,#1e3a8a,#3b82f6)', 
  role_glow: '0 0 20px rgba(59,130,246,0.6)' 
};

try {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).limit(1);
  if (data && data.length > 0) {
    profile = data[0];
  } else if (error) {
    console.error("Ошибка загрузки профиля:", error);
  }
} catch (e) {
  console.error("Сбой при загрузке профиля:", e);
}

// Выводим плашку профиля (даже если загрузилась заглушка)
const chip = document.getElementById('userChip');
chip.textContent = `${profile.full_name} · ${profile.role}`;
chip.style.background = profile.role_gradient;
chip.style.boxShadow = profile.role_glow;

// Показываем кнопку "Управление", если роль позволяет
if (profile.role === 'Сис админ' || profile.role === 'Главный администратор') {
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) adminBtn.style.display = 'block';
}

// ========== 3. КАТЕГОРИИ ==========
const grid = document.getElementById('cardsGrid');
try {
  const { data: categories } = await supabase.from('categories').select('*').order('id');
  if (categories && categories.length > 0) {
    grid.innerHTML = '';
    categories.forEach(c => {
      const div = document.createElement('div');
      div.className = 'card';
      div.style.backgroundImage = `url('${c.bg_image}')`;
      div.innerHTML = `<span>${c.title}</span>`;
      div.onclick = () => openCategory(c);
      grid.appendChild(div);
    });
  } else {
    grid.innerHTML = '<p style="color:#64748b">Разделы не найдены в базе.</p>';
  }
} catch (e) {
  grid.innerHTML = '<p style="color:#f87171">Ошибка загрузки разделов.</p>';
}

// ========== 4. ЛЕНТА (ПОСЛЕДНИЕ ЗАПИСИ) ==========
async function loadFeed() {
  const feed = document.getElementById('feed');
  try {
    const { data: posts } = await supabase
      .from('posts').select('*')
      .order('created_at', { ascending: false }).limit(15);
      
    if (!posts || !posts.length) { 
      feed.innerHTML = '<p style="color:#64748b">Записей пока нет.</p>'; 
      return; 
    }
    
    feed.innerHTML = posts.map(p => `
      <div class="post-item">
        <h4>${escapeHtml(p.title)}</h4>
        <p>${escapeHtml(p.body || '')}</p>
        <div class="post-meta">${escapeHtml(p.category_slug)} · ${escapeHtml(p.author_name || '—')} · ${new Date(p.created_at).toLocaleString('ru-RU')}</div>
      </div>
    `).join('');
  } catch (e) {
    feed.innerHTML = '<p style="color:#f87171">Ошибка загрузки ленты.</p>';
  }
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

  try {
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
  } catch (e) {
    modalContent.innerHTML = `<h3>${cat.title}</h3><p style="color:#f87171">Ошибка загрузки данных.</p>`;
  }
}

modalBg.addEventListener('click', (e) => {
  if (e.target === modalBg) modalBg.classList.remove('open');
});

// Утилита для защиты от XSS
function escapeHtml(s){ 
  return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); 
}
