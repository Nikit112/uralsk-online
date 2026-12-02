import { supabase } from './supabase.js';

// ========== 1. АВТОРИЗАЦИЯ ==========
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';
const userId = session.user.id;

// ========== 2. ПРОФИЛЬ ==========
let profile = { full_name: 'Сотрудник', role: 'Сотрудник', role_gradient: 'linear-gradient(135deg,#1e3a8a,#3b82f6)', role_glow: 'none' };
try {
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).limit(1);
  if (data && data.length > 0) profile = data[0];
} catch (e) { console.error(e); }

const chip = document.getElementById('userChip');
chip.textContent = `${profile.full_name} · ${profile.role}`;
chip.style.background = profile.role_gradient;
chip.style.boxShadow = profile.role_glow;

if (['Сис админ', 'Главный администратор', 'Губернатор'].includes(profile.role)) {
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
      if (c.bg_image) div.style.backgroundImage = `url('${c.bg_image}')`;
      div.innerHTML = `<span>${c.title}</span>`;
      div.onclick = () => openCategory(c);
      grid.appendChild(div);
    });
  }
} catch (e) { console.error(e); }

// ========== 4. ЛЕНТА ==========
async function loadFeed() {
  const feed = document.getElementById('feed');
  const { data: posts } = await supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(15);
  if (!posts || !posts.length) { feed.innerHTML = '<p style="color:#64748b">Записей пока нет.</p>'; return; }
  
  feed.innerHTML = posts.map(p => {
    // Определяем цвета для статусов
    let statusBadge = '';
    if (p.status === 'Открыта') statusBadge = '<span class="badge status-open">Открыта</span>';
    if (p.status === 'В работе') statusBadge = '<span class="badge status-progress">В работе</span>';
    if (p.status === 'Выполнена') statusBadge = '<span class="badge status-done">Выполнена</span>';

    let priorityBadge = '';
    if (p.priority === 'Высокий') priorityBadge = '<span class="badge priority-high">Высокий</span>';
    if (p.priority === 'Срочно') priorityBadge = '<span class="badge priority-urgent">Срочно</span>';

    return `
      <div class="post-item" style="border-left-color: ${p.priority === 'Срочно' ? '#ef4444' : p.priority === 'Высокий' ? '#f59e0b' : '#3b82f6'}">
        <h4>${escapeHtml(p.title)}</h4>
        <p>${escapeHtml(p.body || '')}</p>
        <div class="post-meta">
          ${priorityBadge} ${statusBadge}
          ${p.due_date ? `· Срок: <b>${p.due_date}</b>` : ''}
          · Автор: ${escapeHtml(p.author_name || '—')}
          · ${new Date(p.created_at).toLocaleString('ru-RU')}
        </div>
      </div>
    `;
  }).join('');
}
loadFeed();

// ========== 5. ВЫХОД ==========
document.getElementById('logoutBtn').onclick = async () => {
  await supabase.auth.signOut();
  window.location.href = 'index.html';
};

// ========== 6. МОДАЛКА ==========
const modalBg = document.getElementById('modalBg');
const modalContent = document.getElementById('modalContent');

async function openCategory(cat) {
  modalBg.classList.add('open');
  modalContent.innerHTML = `<h3>${cat.title}</h3><p style="color:#94a3b8">Загрузка...</p>`;

  const { data: posts } = await supabase.from('posts').select('*').eq('category_slug', cat.slug).order('created_at', { ascending: false });
  const isTask = cat.slug === 'tasks';

  let postsHtml = posts && posts.length ? posts.map(p => {
    let statusBadge = '';
    if (p.status === 'Открыта') statusBadge = '<span class="badge status-open">Открыта</span>';
    if (p.status === 'В работе') statusBadge = '<span class="badge status-progress">В работе</span>';
    if (p.status === 'Выполнена') statusBadge = '<span class="badge status-done">Выполнена</span>';

    let priorityBadge = '';
    if (p.priority === 'Высокий') priorityBadge = '<span class="badge priority-high">Высокий</span>';
    if (p.priority === 'Срочно') priorityBadge = '<span class="badge priority-urgent">Срочно</span>';

    return `
      <div class="post-item" style="border-left-color: ${p.priority === 'Срочно' ? '#ef4444' : p.priority === 'Высокий' ? '#f59e0b' : '#3b82f6'}">
        <h4>${escapeHtml(p.title)}</h4>
        <p>${escapeHtml(p.body || '')}</p>
        <div class="post-meta">
          ${priorityBadge} ${statusBadge}
          ${p.due_date ? `· Срок: <b>${p.due_date}</b>` : ''}
        </div>
      </div>
    `;
  }).join('') : '<p style="color:#64748b">Пока пусто.</p>';

  modalContent.innerHTML = `
    <h3>${cat.title}</h3>
    <div id="catList" style="display:flex; flex-direction:column; gap:12px; margin-bottom:20px;">
      ${postsHtml}
    </div>
    <hr style="border-color:rgba(96,165,250,0.2); margin-bottom:20px;">
    <h3>Добавить запись</h3>
    <input id="newTitle" placeholder="Заголовок">
    <textarea id="newBody" placeholder="Текст записи..."></textarea>
    
    ${isTask ? `
      <div style="display:flex; gap:12px; margin-bottom:12px;">
        <select id="newPriority" style="flex:1;">
          <option value="Обычный">Обычный приоритет</option>
          <option value="Высокий">Высокий приоритет</option>
          <option value="Срочно">Срочно!</option>
        </select>
        <select id="newStatus" style="flex:1;">
          <option value="Открыта">Открыта</option>
          <option value="В работе">В работе</option>
          <option value="Выполнена">Выполнена</option>
        </select>
        <input type="date" id="newDueDate" style="flex:1;">
      </div>
    ` : ''}

    <div style="display:flex; justify-content:flex-end; margin-top:20px;">
      <button class="close" onclick="document.getElementById('modalBg').classList.remove('open')">Закрыть</button>
      <button class="primary" id="addBtn">Опубликовать</button>
    </div>
  `;

  document.getElementById('addBtn').onclick = async () => {
    const title = document.getElementById('newTitle').value.trim();
    const body = document.getElementById('newBody').value.trim();
    if (!title) return alert('Введите заголовок');

    const postData = {
      category_slug: cat.slug, title, body,
      author_id: userId, author_name: profile.full_name
    };

    if (isTask) {
      postData.priority = document.getElementById('newPriority').value;
      postData.status = document.getElementById('newStatus').value;
      postData.due_date = document.getElementById('newDueDate').value || null;
    }

    const { error } = await supabase.from('posts').insert(postData);
    if (error) return alert('Ошибка: ' + error.message);
    
    await loadFeed();
    openCategory(cat);
  };
}

modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.classList.remove('open'); });
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
