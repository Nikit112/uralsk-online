import { supabase } from './supabase.js';

// 1. Проверка авторизации и прав
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';

const { data: myProfile } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();

if (!myProfile || !['Сис админ', 'Главный администратор'].includes(myProfile.role)) {
  alert('У вас нет прав для доступа к этой странице');
  window.location.href = 'dashboard.html';
}

// 2. Предпросмотр роли в реальном времени
const gradientInput = document.getElementById('roleGradient');
const glowInput = document.getElementById('roleGlow');
const roleNameInput = document.getElementById('roleName');
const previewBadge = document.getElementById('previewBadge');

function updatePreview() {
  previewBadge.style.background = gradientInput.value;
  previewBadge.style.boxShadow = glowInput.value;
  previewBadge.textContent = roleNameInput.value || 'Название';
}
roleNameInput.addEventListener('input', updatePreview);
gradientInput.addEventListener('input', updatePreview);
glowInput.addEventListener('input', updatePreview);

// 3. Загрузка данных
let allRoles = [];
let allUsers = [];

async function loadData() {
  // Загружаем кастомные роли
  const { data: roles } = await supabase.from('custom_roles').select('*').order('name');
  allRoles = roles || [];
  
  // Загружаем сотрудников
  const { data: users } = await supabase.from('profiles').select('*').order('full_name');
  allUsers = users || [];

  renderRoles();
  renderUsers();
}

function renderRoles() {
  const container = document.getElementById('rolesList');
  if (!allRoles.length) {
    container.innerHTML = '<p style="color:#64748b; font-size:13px;">Пока нет созданных ролей</p>';
    return;
  }
  
  container.innerHTML = allRoles.map(r => `
    <div style="display:flex; justify-content:space-between; align-items:center; background:#020617; padding:10px; border-radius:8px; margin-bottom:6px;">
      <span class="role-badge" style="background:${r.gradient}; box-shadow:${r.glow}">${r.name}</span>
    </div>
  `).join('');
}

function renderUsers() {
  const tbody = document.getElementById('usersList');
  tbody.innerHTML = '';

  // Объединяем стандартные роли и кастомные из БД для селекта
  const standardRoles = ['Сис админ', 'Главный администратор', 'Руководство', 'Губернатор', 'Министр Юстиции', 'Пресс-секретарь'];
  const roleOptions = [...new Set([...standardRoles, ...allRoles.map(r => r.name)])];

  allUsers.forEach(u => {
    const tr = document.createElement('tr');
    
    // Бейдж текущей роли
    const roleBadge = `<span class="role-badge" style="background:${u.role_gradient || '#1e3a8a'}; box-shadow:${u.role_glow || 'none'}">${u.role}</span>`;
    
    // Селект выбора роли
    const optionsHtml = roleOptions.map(role => 
      `<option value="${role}" ${role === u.role ? 'selected' : ''}>${role}</option>`
    ).join('');

    tr.innerHTML = `
      <td>
        <strong style="color:#fff; display:block; margin-bottom:2px;">${u.full_name}</strong>
        <span style="color:#64748b; font-size:12px;">${u.username}</span>
      </td>
      <td>${roleBadge}</td>
      <td>
        <div style="display:flex; align-items:center;">
          <select class="role-select" id="select-${u.id}">
            ${optionsHtml}
          </select>
          <button class="save-btn" data-id="${u.id}">OK</button>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });

  // Обработчики кнопок "OK"
  document.querySelectorAll('.save-btn').forEach(btn => {
    btn.onclick = () => updateUserRole(btn.dataset.id);
  });
}

// 4. Создание новой роли
document.getElementById('createRoleBtn').onclick = async () => {
  const name = roleNameInput.value.trim();
  const gradient = gradientInput.value.trim();
  const glow = glowInput.value.trim();

  if (!name) return alert('Введите название роли!');
  
  const { error } = await supabase.from('custom_roles').insert({
    name, gradient, glow
  });

  if (error) return alert('Ошибка: ' + error.message);

  alert('Роль успешно создана!');
  roleNameInput.value = '';
  updatePreview();
  loadData();
};

// 5. Обновление роли пользователя
async function updateUserRole(userId) {
  const select = document.getElementById(`select-${userId}`);
  const newRoleName = select.value;
  
  // Находим настройки этой роли в кастомных или берем дефолтные
  const customRole = allRoles.find(r => r.name === newRoleName);
  
  const roleGradient = customRole ? customRole.gradient : 'linear-gradient(135deg,#1e3a8a,#3b82f6)';
  const roleGlow = customRole ? customRole.glow : '0 0 20px rgba(59,130,246,0.6)';

  const { error } = await supabase.from('profiles').update({
    role: newRoleName,
    role_gradient: roleGradient,
    role_glow: roleGlow
  }).eq('id', userId);

  if (error) return alert('Ошибка обновления: ' + error.message);
  
  alert('Роль сотрудника обновлена!');
  loadData(); // Перерисовываем список
}

// Запуск
loadData();
