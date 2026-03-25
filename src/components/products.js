import { ProductRepo } from '../supabase.js';
import { toast, showConfirm, skeletonCards, animateChildren } from '../ui.js';
import { startCameraScanner, stopCameraScanner } from './scanner.js';

export async function renderProducts(container) {
  container.innerHTML = `
    <div class="products-view view-enter">
      <div class="page-header animate-child">
        <div>
          <div class="page-title">Productos</div>
          <div class="page-subtitle">Gestiona medicamentos y artículos de la farmacia</div>
        </div>
        <button id="btn-new-product" class="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Nuevo producto
        </button>
      </div>
      <div class="search-bar animate-child">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input id="search-product" class="input" type="text" placeholder="Buscar por nombre o código de barras..." />
      </div>
      <div id="product-grid" class="product-grid animate-child"></div>
    </div>`;

  container.querySelector('#btn-new-product').addEventListener('click', () => openForm(container));
  container.querySelector('#search-product').addEventListener('input', e => loadGrid(container, e.target.value));
  animateChildren(container, '.animate-child', 0, 80);
  await loadGrid(container);
}

async function loadGrid(container, filter = '') {
  const all  = await ProductRepo.getAll();
  const q    = filter.toLowerCase();
  const list = q ? all.filter(p => p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q)) : all;
  const grid = container.querySelector('#product-grid');
  const today = new Date();

  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-msg">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
      </svg>
      <div>${filter ? `Sin resultados para "${filter}"` : 'No hay productos registrados'}</div>
      ${!filter ? '<div style="font-size:12px;margin-top:4px">Haz clic en "Nuevo producto" para agregar uno</div>' : ''}
    </div>`;
    return;
  }

  grid.innerHTML = list.map(p => {
    const expiry     = p.expiryDate ? new Date(p.expiryDate) : null;
    const daysLeft   = expiry ? Math.ceil((expiry - today) / 86400000) : null;
    const expiryBadge = expiry
      ? daysLeft <= 0
        ? `<span class="badge" style="background:#fef2f2;color:#dc2626">Vencido</span>`
        : daysLeft <= 30
          ? `<span class="badge" style="background:#fffbeb;color:#d97706">Vence en ${daysLeft}d</span>`
          : `<span class="badge" style="background:#f0fdf4;color:#16a34a">Vence ${expiry.toLocaleDateString('es-MX')}</span>`
      : '';
    return `
    <div class="product-card animate-child">
      <div class="product-icon">💊</div>
      <div class="product-info">
        <div class="product-name">${p.name} ${expiryBadge}</div>
        <div class="product-meta">
          ${p.barcode ? `<span>📦 ${p.barcode}</span> · ` : ''}
          <span>${p.category || 'General'}</span>
          ${p.stock != null ? ` · Stock: ${p.stock}` : ''}
        </div>
      </div>
      <span class="product-price">$${p.price.toFixed(2)}</span>
      <div class="product-actions">
        <button class="btn btn-secondary btn-sm" data-edit="${p.id}">Editar</button>
        <button class="btn btn-sm" style="background:var(--danger-light);color:var(--danger);border:1.5px solid #fecaca" data-del="${p.id}">Eliminar</button>
      </div>
    </div>`;
  }).join('');

  grid.querySelectorAll('[data-edit]').forEach(btn =>
    btn.addEventListener('click', async () => {
      const p = await ProductRepo.getById(Number(btn.dataset.edit));
      openForm(container, p);
    })
  );
  grid.querySelectorAll('[data-del]').forEach(btn =>
    btn.addEventListener('click', async () => {
      const ok = await showConfirm('¿Eliminar este producto permanentemente?', { danger: true, confirmText: 'Eliminar', title: 'Eliminar producto' });
      if (!ok) return;
      await ProductRepo.delete(Number(btn.dataset.del));
      toast('Producto eliminado', 'info');
      loadGrid(container, filter);
    })
  );
  animateChildren(grid, '.animate-child', 0, 50);
}

function openForm(container, product = null) {
  const existing = document.getElementById('product-modal-global');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'product-modal-global';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">${product ? 'Editar producto' : 'Nuevo producto'}</span>
        <button class="modal-close" id="btn-modal-close" type="button">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <form id="product-form" class="modal-body">
        <label>Nombre del producto *
          <input name="name" class="input" required value="${product?.name || ''}" placeholder="Ej. Paracetamol 500mg" />
        </label>
        <label>Código de barras
          <div style="display:flex;gap:8px">
            <input name="barcode" id="barcode-field" class="input" value="${product?.barcode || ''}" placeholder="Ej. 7501234567890" style="flex:1" />
            <button type="button" id="btn-scan-barcode" class="btn btn-secondary btn-sm" title="Escanear con cámara">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
            </button>
          </div>
          <video id="barcode-video" style="width:100%;border-radius:8px;background:#000;margin-top:6px;display:none" autoplay playsinline muted></video>
        </label>
        <div class="form-row">
          <label>Categoría
            <input name="category" class="input" value="${product?.category || ''}" placeholder="Medicamento, Higiene..." />
          </label>
          <label>Precio de venta *
            <input name="price" class="input" type="number" step="0.01" min="0" required value="${product?.price || ''}" placeholder="0.00" />
          </label>
        </div>
        <div class="form-row">
          <label>Stock disponible
            <input name="stock" class="input" type="number" min="0" value="${product?.stock ?? ''}" placeholder="Opcional" />
          </label>
          <label>Fecha de caducidad
            <input name="expiryDate" class="input" type="date" value="${product?.expiryDate || ''}" />
          </label>
        </div>
        <label>Descripción
          <textarea name="description" class="input" placeholder="Información adicional...">${product?.description || ''}</textarea>
        </label>
        <div class="form-actions">
          <button type="button" id="btn-cancel-form" class="btn btn-secondary">Cancelar</button>
          <button type="submit" class="btn btn-primary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            Guardar
          </button>
        </div>
      </form>
    </div>`;

  document.body.appendChild(modal);

  const close = () => { stopCameraScanner(); modal.remove(); };
  modal.querySelector('#btn-modal-close').addEventListener('click', close);
  modal.querySelector('#btn-cancel-form').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  // Escáner de código de barras en el formulario
  const videoEl    = modal.querySelector('#barcode-video');
  const barcodeField = modal.querySelector('#barcode-field');
  let scanActive   = false;

  modal.querySelector('#btn-scan-barcode').addEventListener('click', () => {
    if (scanActive) {
      stopCameraScanner();
      videoEl.style.display = 'none';
      scanActive = false;
    } else {
      videoEl.style.display = 'block';
      scanActive = true;
      startCameraScanner(videoEl, barcode => {
        barcodeField.value = barcode;
        stopCameraScanner();
        videoEl.style.display = 'none';
        scanActive = false;
        toast(`Código escaneado: ${barcode}`, 'success');
      });
    }
  });

  modal.querySelector('#product-form').addEventListener('submit', async e => {
    e.preventDefault();
    stopCameraScanner();
    const fd = new FormData(e.target);
    await ProductRepo.save({
      ...(product ? { id: product.id } : {}),
      name:        fd.get('name').trim(),
      barcode:     fd.get('barcode').trim() || null,
      category:    fd.get('category').trim() || 'General',
      price:       parseFloat(fd.get('price')),
      stock:       fd.get('stock') !== '' ? parseInt(fd.get('stock')) : null,
      expiryDate:  fd.get('expiryDate') || null,
      description: fd.get('description').trim() || '',
    });
    toast(product ? 'Producto actualizado' : 'Producto guardado', 'success');
    close();
    loadGrid(container);
  });
}
