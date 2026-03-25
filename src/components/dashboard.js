import { SaleRepo, ProductRepo } from '../supabase.js';
import { skeletonCards, animateIn, animateChildren } from '../ui.js';

export async function renderDashboard(container) {
  container.innerHTML = `
    <div class="dashboard-view view-enter">
      <div class="page-header animate-child">
        <div>
          <div class="page-title">Panel Principal</div>
          <div class="page-subtitle">${new Date().toLocaleDateString('es-MX', { weekday:'long', year:'numeric', month:'long', day:'numeric' })}</div>
        </div>
      </div>
      <div id="dash-stats" class="stats-row animate-child">${skeletonCards(4, 'stat')}</div>
      <div class="dash-grid">
        <div class="card dash-card animate-child">
          <div class="dash-card-header">
            <span class="section-title" style="margin:0">Ventas recientes</span>
            <span class="badge badge-blue" id="dash-sales-count">—</span>
          </div>
          <div id="dash-recent-sales">${skeletonCards(4, 'row')}</div>
        </div>
        <div class="card dash-card animate-child">
          <div class="dash-card-header">
            <span class="section-title" style="margin:0">Stock bajo</span>
            <span class="badge" style="background:#fef3c7;color:#92400e" id="dash-low-count">—</span>
          </div>
          <div id="dash-low-stock">${skeletonCards(4, 'row')}</div>
        </div>
      </div>
    </div>`;

  animateChildren(container, '.animate-child', 0, 80);

  const today = new Date();
  const weekStart = new Date(today); weekStart.setDate(today.getDate() - today.getDay());
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59).toISOString();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString();

  const [salesWeek, salesMonth, products] = await Promise.all([
    SaleRepo.getByRange(weekStart.toISOString(), endOfDay),
    SaleRepo.getByRange(monthStart, endOfDay),
    ProductRepo.getAll(),
  ]);

  const totalWeek  = salesWeek.reduce((s, v) => s + v.total, 0);
  const totalMonth = salesMonth.reduce((s, v) => s + v.total, 0);
  const lowStock   = products.filter(p => p.stock != null && p.stock <= 5);

  // Alertas de caducidad
  const expiring = products.filter(p => {
    if (!p.expiryDate) return false;
    const days = Math.ceil((new Date(p.expiryDate) - today) / 86400000);
    return days <= 30;
  });
  if (expiring.length > 0) {
    const alertEl = document.createElement('div');
    alertEl.className = 'expiry-alert view-enter';
    alertEl.innerHTML = `⚠️ <strong>${expiring.length} producto${expiring.length > 1 ? 's' : ''}</strong> próximo${expiring.length > 1 ? 's' : ''} a vencer: ${expiring.map(p => {
      const days = Math.ceil((new Date(p.expiryDate) - today) / 86400000);
      return `<strong>${p.name}</strong> (${days <= 0 ? 'vencido' : `${days}d`})`;
    }).join(', ')}`;
    container.querySelector('.dashboard-view').insertBefore(alertEl, container.querySelector('#dash-stats'));
  }

  // Stats
  const statsEl = container.querySelector('#dash-stats');
  statsEl.innerHTML = `
    <div class="stat-card animate-child">
      <div class="stat-label">Ventas hoy</div>
      <div class="stat-value blue">${salesWeek.filter(s => s.date.startsWith(today.toISOString().slice(0,10))).length}</div>
    </div>
    <div class="stat-card animate-child">
      <div class="stat-label">Total semana</div>
      <div class="stat-value blue">$${totalWeek.toFixed(2)}</div>
    </div>
    <div class="stat-card animate-child">
      <div class="stat-label">Total mes</div>
      <div class="stat-value">$${totalMonth.toFixed(2)}</div>
    </div>
    <div class="stat-card animate-child">
      <div class="stat-label">Productos registrados</div>
      <div class="stat-value">${products.length}</div>
    </div>`;
  animateChildren(statsEl, '.animate-child', 0, 70);

  // Ventas recientes
  const recentEl = container.querySelector('#dash-recent-sales');
  const recent = [...salesWeek].reverse().slice(0, 6);
  container.querySelector('#dash-sales-count').textContent = salesWeek.length;
  recentEl.innerHTML = recent.length === 0
    ? '<div class="empty-msg" style="padding:20px 0">Sin ventas esta semana</div>'
    : recent.map(s => `
      <div class="dash-list-item animate-child">
        <div class="dash-item-icon" style="background:#eff6ff;color:#2563eb">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>
        </div>
        <div class="dash-item-info">
          <div class="dash-item-title">${s.items.map(i=>i.name).join(', ').slice(0,40)}${s.items.map(i=>i.name).join(', ').length > 40 ? '…' : ''}</div>
          <div class="dash-item-sub">${new Date(s.date).toLocaleString('es-MX',{timeStyle:'short',dateStyle:'short'})}</div>
        </div>
        <span class="dash-item-value">$${s.total.toFixed(2)}</span>
      </div>`).join('');
  animateChildren(recentEl, '.animate-child', 0, 50);

  // Stock bajo
  const lowEl = container.querySelector('#dash-low-stock');
  container.querySelector('#dash-low-count').textContent = lowStock.length;
  lowEl.innerHTML = lowStock.length === 0
    ? '<div class="empty-msg" style="padding:20px 0">Todo el stock está bien 👍</div>'
    : lowStock.map(p => `
      <div class="dash-list-item animate-child">
        <div class="dash-item-icon" style="background:#fef3c7;color:#92400e">💊</div>
        <div class="dash-item-info">
          <div class="dash-item-title">${p.name}</div>
          <div class="dash-item-sub">${p.category || 'General'}</div>
        </div>
        <span class="dash-item-value" style="color:${p.stock === 0 ? '#dc2626' : '#d97706'}">${p.stock} uds.</span>
      </div>`).join('');
  animateChildren(lowEl, '.animate-child', 0, 50);
}
