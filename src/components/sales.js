import { SaleRepo } from '../supabase.js';
import { skeletonCards, animateChildren } from '../ui.js';

export async function renderSales(container) {
  container.innerHTML = `
    <div class="sales-view view-enter">
      <div class="page-header">
        <div>
          <div class="page-title">Historial de Ventas</div>
          <div class="page-subtitle">Consulta y filtra las ventas realizadas</div>
        </div>
      </div>
      <div class="filter-bar">
        <button class="btn btn-filter active" data-range="week">Esta semana</button>
        <button class="btn btn-filter" data-range="month">Este mes</button>
        <button class="btn btn-filter" data-range="custom">Personalizado</button>
      </div>
      <div id="custom-range" class="custom-range hidden">
        <input type="date" id="date-from" class="input" />
        <span>hasta</span>
        <input type="date" id="date-to" class="input" />
        <button id="btn-apply-range" class="btn btn-primary btn-sm">Aplicar</button>
      </div>
      <div id="stats-row" class="stats-row"></div>
      <div id="sales-list" class="sales-list"></div>
    </div>`;

  const today = new Date();
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59).toISOString();
  const weekStart = new Date(today); weekStart.setDate(today.getDate() - today.getDay());

  const load = async (from, to) => {
    const sales = await SaleRepo.getByRange(from, to);
    renderStats(container, sales);
    renderList(container, sales);
  };

  container.querySelectorAll('.btn-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('.btn-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const cr = container.querySelector('#custom-range');
      if (btn.dataset.range === 'custom') { cr.classList.remove('hidden'); return; }
      cr.classList.add('hidden');
      const t = new Date();
      const end = new Date(t.getFullYear(), t.getMonth(), t.getDate(), 23, 59, 59).toISOString();
      if (btn.dataset.range === 'week') {
        const ws = new Date(t); ws.setDate(t.getDate() - t.getDay());
        load(ws.toISOString(), end);
      } else {
        load(new Date(t.getFullYear(), t.getMonth(), 1).toISOString(), end);
      }
    });
  });

  container.querySelector('#btn-apply-range').addEventListener('click', () => {
    const from = container.querySelector('#date-from').value;
    const to   = container.querySelector('#date-to').value;
    if (from && to) load(new Date(from).toISOString(), new Date(to + 'T23:59:59').toISOString());
  });

  await load(weekStart.toISOString(), endOfDay);
}

function renderStats(container, sales) {
  const total = sales.reduce((s, v) => s + v.total, 0);
  const items = sales.reduce((s, v) => s + v.items.reduce((a, i) => a + i.qty, 0), 0);
  const avg   = sales.length ? total / sales.length : 0;

  container.querySelector('#stats-row').innerHTML = `
    <div class="stat-card">
      <div class="stat-label">Ventas</div>
      <div class="stat-value">${sales.length}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Total recaudado</div>
      <div class="stat-value blue">$${total.toFixed(2)}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Artículos vendidos</div>
      <div class="stat-value">${items}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Ticket promedio</div>
      <div class="stat-value">$${avg.toFixed(2)}</div>
    </div>`;
}

function renderList(container, sales) {
  const list = container.querySelector('#sales-list');
  if (!sales.length) {
    list.innerHTML = `<div class="empty-msg">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
      <div>Sin ventas en este período</div>
    </div>`;
    return;
  }

  list.innerHTML = [...sales].reverse().map(sale => `
    <details class="sale-record">
      <summary>
        <div>
          <div class="sale-date">${new Date(sale.date).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</div>
          <div class="sale-items-count">${sale.items.length} producto${sale.items.length !== 1 ? 's' : ''}</div>
        </div>
        <span class="sale-amount">$${sale.total.toFixed(2)}</span>
      </summary>
      <table class="sale-table">
        <thead><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Subtotal</th></tr></thead>
        <tbody>
          ${sale.items.map(i => `
            <tr>
              <td>${i.name}</td>
              <td>${i.qty}</td>
              <td>$${i.price.toFixed(2)}</td>
              <td>$${i.subtotal.toFixed(2)}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </details>`).join('');
}
