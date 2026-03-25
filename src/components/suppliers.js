import { toast, showConfirm, skeletonCards, animateChildren } from '../ui.js';
import { SupplierRepo } from '../supabase.js';

export async function renderSuppliers(container) {
  container.innerHTML = `
    <div class="suppliers-view view-enter">
      <div class="page-header animate-child">
        <div>
          <div class="page-title">Proveedores</div>
          <div class="page-subtitle">Gestiona los proveedores de la farmacia</div>
        </div>
        <button id="btn-new-supplier" class="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nuevo proveedor
        </button>
      </div>
      <div class="search-bar animate-child">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="sup-search" class="input" placeholder="Buscar proveedor..." />
      </div>
      <div id="sup-list" class="product-grid animate-child">${skeletonCards(4,'row')}</div>
      <div id="sup-modal" class="modal hidden"></div>
    </div>`;

  animateChildren(container, '.animate-child', 0, 80);
  await loadSuppliers(container);

  container.querySelector('#btn-new-supplier').addEventListener('click', () => openSupplierForm(container));
  container.querySelector('#sup-search').addEventListener('input', e => loadSuppliers(container, e.target.value));
}

async function loadSuppliers(container, filter = '') {
  const all = await SupplierRepo.getAll();
  const q = filter.toLowerCase();
  const list = q ? all.filter(s => s.name.toLowerCase().includes(q) || (s.contact||'').toLowerCase().includes(q)) : all;
  const el = container.querySelector('#sup-list');

  if (!list.length) {
    el.innerHTML = `<div class="empty-msg">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      <div>${filter ? 'Sin resultados' : 'No hay proveedores registrados'}</div>
    </div>`;
    return;
  }

  el.innerHTML = list.map(s => `
    <div class="product-card animate-child">
      <div class="product-icon" style="background:#f0fdf4;color:#16a34a;font-size:18px">🏭</div>
      <div class="product-info">
        <div class="product-name">${s.name}</div>
        <div class="product-meta">
          ${s.contact ? `📞 ${s.contact}` : ''}
          ${s.email ? ` · ✉️ ${s.email}` : ''}
          ${s.category ? ` · ${s.category}` : ''}
        </div>
      </div>
      <div class="product-actions">
        <button class="btn btn-secondary btn-sm" data-edit="${s.id}">Editar</button>
        <button class="btn btn-sm" style="background:var(--danger-light);color:var(--danger);border:1.5px solid #fecaca" data-del="${s.id}">Eliminar</button>
      </div>
    </div>`).join('');

  animateChildren(el, '.animate-child', 0, 50);

  el.querySelectorAll('[data-edit]').forEach(btn =>
    btn.addEventListener('click', () => {
      const s = list.find(x => x.id === Number(btn.dataset.edit));
      if (s) openSupplierForm(container, s);
    })
  );
  el.querySelectorAll('[data-del]').forEach(btn =>
    btn.addEventListener('click', async () => {
      const ok = await showConfirm('¿Eliminar este proveedor?', { danger: true, confirmText: 'Eliminar' });
      if (!ok) return;
      await SupplierRepo.delete(Number(btn.dataset.del));
      toast('Proveedor eliminado', 'info');
      loadSuppliers(container, filter);
    })
  );
}

function openSupplierForm(container, supplier = null) {
  const existing = document.getElementById('supplier-modal-global');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'supplier-modal-global';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">${supplier ? 'Editar proveedor' : 'Nuevo proveedor'}</span>
        <button class="modal-close" id="sup-modal-close" type="button">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <form id="sup-form" class="modal-body">
        <label>Nombre del proveedor *
          <input name="name" class="input" required value="${supplier?.name||''}" placeholder="Ej. Distribuidora Farma S.A." />
        </label>
        <div class="form-row">
          <label>Teléfono de contacto
            <input name="contact" class="input" value="${supplier?.contact||''}" placeholder="Ej. 555-1234" />
          </label>
          <label>Correo electrónico
            <input name="email" class="input" type="email" value="${supplier?.email||''}" placeholder="proveedor@email.com" />
          </label>
        </div>
        <div class="form-row">
          <label>Categoría de productos
            <input name="category" class="input" value="${supplier?.category||''}" placeholder="Medicamentos, Higiene..." />
          </label>
          <label>Días de entrega
            <input name="deliveryDays" class="input" type="number" min="1" value="${supplier?.deliveryDays||''}" placeholder="Ej. 3" />
          </label>
        </div>
        <label>Notas
          <textarea name="notes" class="input" placeholder="Condiciones, descuentos, etc.">${supplier?.notes||''}</textarea>
        </label>
        <div class="form-actions">
          <button type="button" id="sup-cancel" class="btn btn-secondary">Cancelar</button>
          <button type="submit" class="btn btn-primary">Guardar</button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(modal);

  const close = () => modal.remove();
  modal.querySelector('#sup-modal-close').addEventListener('click', close);
  modal.querySelector('#sup-cancel').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#sup-form').addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await SupplierRepo.save({
      ...(supplier ? { id: supplier.id } : {}),
      name:         fd.get('name').trim(),
      contact:      fd.get('contact').trim() || null,
      email:        fd.get('email').trim() || null,
      category:     fd.get('category').trim() || null,
      deliveryDays: fd.get('deliveryDays') ? parseInt(fd.get('deliveryDays')) : null,
      notes:        fd.get('notes').trim() || '',
    });
    toast(supplier ? 'Proveedor actualizado' : 'Proveedor registrado', 'success');
    close();
    loadSuppliers(container);
  });
}

