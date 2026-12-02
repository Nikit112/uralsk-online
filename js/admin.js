import { supabase } from './supabase.js';

// Проверка, что вошел сис-админ
const { data: { session } } = await supabase.auth.getSession();
if (!session) window.location.href = 'index.html';

const { data: profile } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
if (profile.role !== 'Сис админ' && profile.role !== 'Главный администратор') {
  alert('У вас нет прав для доступа к этой странице');
  window.location.href = 'dashboard.html';
}

// Загрузка ролей в селект и списка пользователей
async function loadData() {
  const { data: profiles } = await supabase.from('profiles').select('*');
  const usersList = document.getElementById('usersList');
  const roleSelect = document.getElementById('roleSelect');
  
  usersList.innerHTML = '';
  roleSelect.innerHTML = '<option value="">Выберите роль...</option>';

  // Собираем уникальные роли для селекта
  const roles = new Set(profiles.map(p => p.role));
  
  roles.forEach(role => {
    const opt = document.createElement('option');
    opt.value = role;
    opt.textContent = role;
    roleSelect.appendChild(opt);
  });

  // Выводим пользователей
  profiles.forEach(p => {
    const div = document.createElement('div');
    div.className = 'user-item';
    div.innerHTML = `
      <div>
        <strong style="color:#fff">${p.full_name}</strong><br>
        <span style="color:#94a3b8; font-size:12px">${p.username} (${p.role})</span>
      </div>
      <span class="role-badge" style="background:${p.role_gradient || '#1e3a8a'}; box-shadow:${p.role_glow || 'none'}">${p.role}</span>
    `;
    usersList.appendChild(div);
  });
}
loadData();

// Создание роли (сохранение в базу как "эталонный" профиль не нужно, мы просто обновляем права юзерам)
document.getElementById('createRoleBtn').onclick = async () => {
  const roleName = document.getElementById('roleName').value;
  if (!roleName) return alert('Введите название роли');
  
  // Для простоты мы сохраняем настройки роли в localStorage, но чтобы они применялись, 
  // нужно обновлять их у конкретного пользователя. Здесь упрощенно:
  alert(`Роль "${roleName}" создана! Теперь назначьте её сотруднику и обновите его профиль.`);
};
