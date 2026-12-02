import { supabase } from './supabase.js';

// ========== 1. АВТОРИЗАЦИЯ И ПРОФИЛЬ ==========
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
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) adminBtn.style.display = 'block';
}

// Заполняем правую колонку профиля
document.getElementById('profName').textContent = profile.full_name;
document.getElementById('profRole').textContent = profile.role;
document.getElementById('profRole').style.background = profile.role_gradient;
document.getElementById('profRole').style.color = '#fff';
document.getElementById('profRole').style.padding = '2px 8px';
document.getElementById('profRole').style.borderRadius = '4px';

// ========== 2. ЗАГРУЗКА КАТЕГОРИЙ ==========
let allCategories = [];
const grid = document.getElementById('cardsGrid');

async function loadCategories() {
  const { data: categories } = await supabase.from('categories').select('*').order('id');
  allCategories = categories || [];
  
  grid.innerHTML = '';
  allCategories.forEach(c => {
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `
      <span>${c.title}</span>
      <small>Перейти в раздел</small>
    `;
    // При клике на карточку переходим в этот раздел
    div.onclick = () => switchView(c.slug);
    grid.appendChild(div);
  });
}
loadCategories();

// ========== 3. ЛЕНТА НА ГЛАВНОЙ ==========
async function loadFeed() {
  const feed = document.getElementById('feed');
  const { data: posts } = await supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(10);
  
  if (!posts || !posts.length) { 
    feed.innerHTML = '<p style="color:#64748b">Записей пока нет.</p>'; 
    return; 
  }
  
  feed.innerHTML = posts.map(p => renderPost(p)).join('');
}
loadFeed();

// Функция отрисовки одной записи (используется везде)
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

// ========== 4. ПЕРЕКЛЮЧЕНИЕ РАЗДЕЛОВ (Навигация) ==========
const navItems = document.querySelectorAll('.nav-item');
const viewDashboard = document.getElementById('view-dashboard');
const viewCategory = document.getElementById('view-category');

navItems.forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    
    // Меняем активный класс
    navItems.forEach(n => n.classList.remove('active'));
    item.classList.add('active');

    const target = item.dataset.target;
    switchView(target);
  });
});

async function switchView(slug) {
  if (slug === 'dashboard' || slug === 'info') {
    viewDashboard.style.display = 'block';
    viewCategory.style.display = 'none';
    return;
  }

  // Показываем раздел
  viewDashboard.style.display = 'none';
  viewCategory.style.display = 'block';

  // Находим категорию по slug
  const cat = allCategories.find(c => c.slug === slug);
  if (!cat) return;

  document.getElementById('catTitle').textContent = cat.title;
  document.getElementById('catDesc').textContent = `Все записи раздела «${cat.title}»`;
  
  const categoryFeed = document.getElementById('categoryFeed');
  categoryFeed.innerHTML = '<p style="color:#94a3b8">Загрузка...</p>';

  const { data: posts } = await supabase.from('posts').select('*').eq('category_slug', cat.slug).order('created_at', { ascending: false });
  
  if (!posts || !posts.length) {
    categoryFeed.innerHTML = '<p style="color:#64748b">В этом разделе пока нет записей.</p>';
  } else {
    categoryFeed.innerHTML = posts.map(p => renderPost(p)).join('');
  }

  // Настраиваем кнопку добавления
  document.getElementById('addPostBtn').onclick = () => openCreateModal(cat);
}

// ========== 5. МОДАЛКА СОЗДАНИЯ ==========
const modalBg = document.getElementById('modalBg');
const modalContent = document.getElementById('modalContent');

function openCreateModal(cat) {
  modalBg.classList.add('open');
  const isTask = cat.slug === 'tasks';

  modalContent.innerHTML = `
    <h3>Добавить в «${cat.title}»</h3>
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
      <button class="close" onclick="document.getElementById('modalBg').classList.remove('open')">Отмена</button>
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
    
    modalBg.classList.remove('open');
    loadFeed(); // Обновляем главную
    switchView(cat.slug); // Обновляем текущий раздел
  };
}

// ========== 6. ВЫХОД ==========
document.getElementById('logoutBtn').onclick = async () => {
  await supabase.auth.signOut();
  window.location.href = 'index.html';
};

modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.classList.remove('open'); });

function escapeHtml(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
