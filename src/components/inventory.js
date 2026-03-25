import { ProductRepo } from '../supabase.js';
import { toast, showConfirm, skeletonCards, animateChildren } from '../ui.js';

export async function renderInventory(container) {
  container.innerHTML = `
    <div class="inventory-view view-enter">
      <div class="page-header animate-child">
        <div>
          <div class="page-title">Inventario</div>
          <div class="page-subtitle">Control de stock y existencias</div>
        </div>
        <div style="display:flex;gap:8px">
          <select id="inv-filter" class="input" style="width:auto">
            <option value="all">Todos</option>
            <option value="low">Stock bajo (≤5)</option>
            <option value="out">Sin stock</option>
            <option value="ok">Stock normal</option>
          </select>
        </div>
      </div>
      <div id="inv-stats" class="stats-row animate-child">${skeletonCards(3,'stat')}</div>
      <div id="inv-table-wrap" class="card animate-child" style="overflow:hidden">
        <div style="padding:16px 18px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
          <span class="section-title" style="margin:0">Productos</span>
          <input id="inv-search" class="input" style="max-width:220px" placeholder="Buscar..." />
        </div>
        <div id="inv-list" style="padding:0 18px">${skeletonCards(6,'row')}</div>
      </div>
    </div>`;

  animateChildren(container, '.animate-child', 0, 80);

  let allProducts = await ProductRepo.getAll();
  renderStats(container, allProducts);
  renderList(container, allProducts);

  container.querySelector('#inv-filter').addEventListener('change', e => {
    applyFilters(container, allProducts);
  });
  container.querySelector('#inv-search').addEventListener('input', () => {
    applyFilters(container, allProducts);
  });
}

function applyFilters(container, products) {
  const filter = container.querySelector('#inv-filter').value;
  const search = container.querySelector('#inv-search').value.toLowerCase();
  let list = products;
  if (search) list = list.filter(p => p.name.toLowerCase().includes(search) || (p.barcode||'').includes(search));
  if (filter === 'low')  list = list.filter(p => p.stock != null && p.stock > 0 && p.stock <= 5);
  if (filter === 'out')  list = list.filter(p => p.stock != null && p.stock === 0);
  if (filter === 'ok')   list = list.filter(p => p.stock == null || p.stock > 5);
  renderList(container, list);
}

function renderStats(container, products) {
  const total   = products.length;
  const low     = products.filter(p => p.stock != null && p.stock > 0 && p.stock <= 5).length;
  const out     = products.filter(p => p.stock != null && p.stock === 0).length;
  container.querySelector('#inv-stats').innerHTML = `
    <div class="stat-card animate-child">
      <div class="stat-label">Total productos</div>
      <div class="stat-value">${total}</div>
    </div>
    <div class="stat-card animate-child">
      <div class="stat-label">Stock bajo</div>
      <div class="stat-value" style="color:#d97706">${low}</div>
    </div>
    <div class="stat-card animate-child">
      <div class="stat-label">Sin stock</div>
      <div class="stat-value" style="color:#dc2626">${out}</div>
    </div>`;
  animateChildren(container.querySelector('#inv-stats'), '.animate-child', 0, 60);
}

function renderList(container, products) {
  const el = container.querySelector('#inv-list');
  if (!products.length) {
    el.innerHTML = '<div class="empty-msg">Sin productos que coincidan</div>';
    return;
  }
  el.innerHTML = products.map(p => {
    const stock = p.stock ?? null;
    const stockColor = stock === null ? '#94a3b8' : stock === 0 ? '#dc2626' : stock <= 5 ? '#d97706' : '#16a34a';
    const stockLabel = stock === null ? 'N/A' : stock === 0 ? 'Agotado' : `${stock} uds.`;
    return `
      <div class="inv-row animate-child" data-id="${p.id}">
        <div class="product-icon" style="flex-shrink:0">💊</div>
        <div class="product-info" style="flex:1">
          <div class="product-name">${p.name}</div>
          <div class="product-meta">${p.barcode || 'Sin código'} · ${p.category || 'General'}</div>
        </div>
        <span class="product-price" style="margin-right:8px">$${p.price.toFixed(2)}</span>
        <span class="inv-stock-badge" style="color:${stockColor};background:${stockColor}18;padding:3px 10px;border-radius:20px;font-size:12px;font-weight:600;min-width:72px;text-align:center">${stockLabel}</span>
        <div style="display:flex;gap:6px;margin-left:10px">
          <button class="btn btn-secondary btn-sm" data-adj="${p.id}" title="Ajustar stock">Ajustar</button>
        </div>
      </div>`;
  }).join('');

  animateChildren(el, '.animate-child', 0, 40);

  el.querySelectorAll('[data-adj]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const p = products.find(x => x.id === Number(btn.dataset.adj));
      if (!p) return;
      openAdjustModal(container, p, async () => {
        const updated = await ProductRepo.getAll();
        renderStats(container, updated);
        applyFilters(container, updated);
        // update local ref
        updated.forEach(u => { const idx = products.findIndex(x=>x.id===u.id); if(idx>-1) products[idx]=u; });
      });
    });
  });
}

function openAdjustModal(container, product, onSave) {
  const existing = document.getElementById('inv-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'inv-modal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">Ajustar stock — ${product.name}</span>
        <button class="modal-close" id="inv-modal-close" type="button">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div style="display:flex;gap:12px;align-items:center;background:var(--surface2);padding:12px;border-radius:8px">
          <span style="font-size:28px">💊</span>
          <div>
            <div style="font-weight:600">${product.name}</div>
            <div style="font-size:12px;color:var(--text-muted)">Stock actual: <strong>${product.stock ?? 'No definido'}</strong></div>
          </div>
        </div>
        <label>Nuevo stock
          <input id="inv-new-stock" class="input" type="number" min="0" value="${product.stock ?? 0}" placeholder="Cantidad" />
        </label>
        <label>Motivo del ajuste
          <select id="inv-reason" class="input">
            <option>Recepción de mercancía</option>
            <option>Corrección de inventario</option>
            <option>Merma / caducidad</option>
            <option>Devolución</option>
            <option>Otro</option>
          </select>
        </label>
        <div class="form-actions">
          <button class="btn btn-secondary" id="inv-cancel" type="button">Cancelar</button>
          <button class="btn btn-primary" id="inv-save" type="button">Guardar ajuste</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);
  requestAnimationFrame(() => modal.classList.add('modal-show'));

  const close = () => { modal.remove(); };
  modal.querySelector('#inv-modal-close').addEventListener('click', close);
  modal.querySelector('#inv-cancel').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#inv-save').addEventListener('click', async () => {
    const newStock = parseInt(modal.querySelector('#inv-new-stock').value);
    if (isNaN(newStock) || newStock < 0) { toast('Ingresa una cantidad válida', 'error'); return; }
    await ProductRepo.save({ ...product, stock: newStock });
    toast(`Stock de "${product.name}" actualizado a ${newStock} uds.`, 'success');
    close();
    onSave();
  });
}

