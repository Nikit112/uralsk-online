import { supabase } from './supabase.js';

// ========== 1. ПРОФИЛЬ ==========
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';
const userId = session.user.id;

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
  document.getElementById('adminBtn').style.display = 'block';
}

// ========== 2. КАТЕГОРИИ (С ИКОНКАМИ) ==========
const ICONS = {
  'news': '📰',
  'tasks': '📋',
  'meetings': '🤝',
  'info': 'ℹ️',
  'min-justice': '⚖️',
  'min-defense': '🛡️',
  'min-internal': '🚔',
  'min-social': '👥'
};

let allCategories = [];
const grid = document.getElementById('cardsGrid');

async function loadCategories() {
  const { data: categories } = await supabase.from('categories').select('*').order('id');
  allCategories = categories || [];
  grid.innerHTML = '';
  
  allCategories.forEach(c => {
    const div = document.createElement('div');
    div.className = 'card';
    
    // Берем иконку из объекта, если нет — ставим стандартную
    const icon = ICONS[c.slug] || '📄';

    div.innerHTML = `
      <div class="card-icon">${icon}</div>
      <div class="card-text">
        <span>${c.title}</span>
        <small>Перейти в раздел</small>
      </div>
    `;
    div.onclick = () => switchView(c.slug);
    grid.appendChild(div);
  });
}
loadCategories();

// ========== 3. ЛЕНТА ==========
async function loadFeed() {
  const feed = document.getElementById('feed');
  const { data: posts } = await supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(10);
  if (!posts || !posts.length) { feed.innerHTML = '<p style="color:#64748b">Записей пока нет.</p>'; return; }
  feed.innerHTML = posts.map(p => renderPost(p)).join('');
}
loadFeed();

function renderPost(p) {
  let statusBadge = '';
  if (p.status === 'Открыта') statusBadge = '<span class="badge status-open">Открыта</span>';
  if (p.status === 'В работе') statusBadge = '<span class="badge status-progress">В работе</span>';
  if (p.status === 'Выполнена') statusBadge = '<span class="badge status-done">Выполнена</span>';
  let priorityBadge = '';
  if (p.priority === 'Высокий') priorityBadge = '<span class="badge priority-high">Высокий</span>';
  if (p.priority === 'Срочно') priorityBadge = '<span class="badge priority-urgent">Срочно</span>';

  return `
    <div class="post-item">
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
}

// ========== 4. НАВИГАЦИЯ ==========
const navItems = document.querySelectorAll('.nav-item');
const viewDashboard = document.getElementById('view-dashboard');
const viewCategory = document.getElementById('view-category');

navItems.forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');
    switchView(item.dataset.target);
  });
});

async function switchView(slug) {
  if (slug === 'dashboard') {
    viewDashboard.style.display = 'block';
    viewCategory.style.display = 'none';
    return;
  }
  viewDashboard.style.display = 'none';
  viewCategory.style.display = 'block';

  const cat = allCategories.find(c => c.slug === slug);
  if (!cat) return;

  document.getElementById('catTitle').textContent = cat.title;
  document.getElementById('catDesc').textContent = `Все записи раздела «${cat.title}»`;
  
  const categoryFeed = document.getElementById('categoryFeed');
  categoryFeed.innerHTML = '<p style="color:#94a3b8">Загрузка...</p>';

  const { data: posts } = await supabase.from('posts').select('*').eq('category_slug', cat.slug).order('created_at', { ascending: false });
  categoryFeed.innerHTML = (!posts || !posts.length) ? '<p style="color:#64748b">Пока пусто.</p>' : posts.map(p => renderPost(p)).join('');

  document.getElementById('addPostBtn').onclick = () => openCreateModal(cat);
}

// ========== 5. МОДАЛКА ==========
const modalBg = document.getElementById('modalBg');
const modalContent = document.getElementById('modalContent');

function openCreateModal(cat) {
  modalBg.classList.add('open');
  const isTask = cat.slug === 'tasks';

  modalContent.innerHTML = `
    <h3>Добавить в «${cat.title}»</h3>
    <input id="newTitle" placeholder="Заголовок">
    <textarea id="newBody" placeholder="Текст..."></textarea>
    ${isTask ? `
      <div style="display:flex; gap:15px; margin-bottom:15px;">
        <select id="newPriority" style="flex:1;"><option value="Обычный">Обычный</option><option value="Высокий">Высокий</option><option value="Срочно">Срочно</option></select>
        <select id="newStatus" style="flex:1;"><option value="Открыта">Открыта</option><option value="В работе">В работе</option><option value="Выполнена">Выполнена</option></select>
        <input type="date" id="newDueDate" style="flex:1;">
      </div>
    ` : ''}
    <div style="display:flex; justify-content:flex-end; margin-top:25px;">
      <button class="close" onclick="document.getElementById('modalBg').classList.remove('open')">Отмена</button>
      <button class="primary" id="addBtn" style="margin-left:10px;">Опубликовать</button>
    </div>
  `;

  document.getElementById('addBtn').onclick = async () => {
    const title = document.getElementById('newTitle').value.trim();
    const body = document.getElementById('newBody').value.trim();
    if (!title) return alert('Введите заголовок');
    const postData = { category_slug: cat.slug, title, body, author_id: userId, author_name: profile.full_name };
    if (isTask) {
      postData.priority = document.getElementById('newPriority').value;
      postData.status = document.getElementById('newStatus').value;
      postData.due_date = document.getElementById('newDueDate').value || null;
    }
    const { error } = await supabase.from('posts').insert(postData);
    if (error) return alert('Ошибка: ' + error.message);
    modalBg.classList.remove('open');
    loadFeed();
    switchView(cat.slug);
  };
}

document.getElementById('logoutBtn').onclick = async () => { await supabase.auth.signOut(); window.location.href = 'index.html'; };
modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.classList.remove('open'); });
function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
