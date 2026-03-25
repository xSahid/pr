import { getState, subscribe, updateCartQty, clearCart, cartTotal, cartSubtotal, discountAmount, setDiscount } from '../store.js';
import { SaleRepo } from '../supabase.js';
import { toast, showConfirm } from '../ui.js';

export function renderCart(container) {
  subscribe('cart', () => updateCartUI(container));
  updateCartUI(container);
}

function updateCartUI(container) {
  const { cart, discount } = getState();
  const subtotal  = cartSubtotal();
  const total     = cartTotal();
  const discAmt   = discountAmount();
  const count     = cart.reduce((s, i) => s + i.qty, 0);

  container.innerHTML = `
    <div class="cart-header">
      <span class="section-title" style="margin:0">Carrito de venta</span>
      ${count > 0 ? `<span class="badge badge-blue">${count} artículo${count !== 1 ? 's' : ''}</span>` : ''}
    </div>
    <div class="cart-items">
      ${cart.length === 0
        ? `<div class="empty-msg">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom:8px">
              <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
            </svg>
            <div>Sin productos agregados</div>
            <div style="font-size:12px;margin-top:4px">Escanea o busca un producto arriba</div>
           </div>`
        : cart.map(item => `
          <div class="cart-item" data-id="${item.product.id}">
            <div class="cart-item-info">
              <div class="cart-item-name">${item.product.name}</div>
              <div class="cart-item-price">$${item.product.price.toFixed(2)} c/u</div>
            </div>
            <div class="cart-item-controls">
              <button class="btn-qty" data-action="dec" data-id="${item.product.id}">−</button>
              <input class="qty-input" type="number" min="1" value="${item.qty}" data-id="${item.product.id}" />
              <button class="btn-qty" data-action="inc" data-id="${item.product.id}">+</button>
              <span class="cart-item-sub">$${item.subtotal.toFixed(2)}</span>
              <button class="btn-remove" data-id="${item.product.id}" title="Eliminar">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6"/><path d="M14 11v6"/>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
              </button>
            </div>
          </div>`).join('')}
    </div>
    ${cart.length > 0 ? `
    <div class="cart-discount-row">
      <button id="btn-discount" class="btn btn-ghost btn-sm" style="color:var(--primary);font-size:13px">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>
        ${discount ? `Descuento: -$${discAmt.toFixed(2)}` : 'Agregar descuento'}
      </button>
      ${discount ? `<button id="btn-remove-discount" class="btn btn-ghost btn-sm" style="color:var(--danger);font-size:12px">✕ Quitar</button>` : ''}
    </div>
    <div class="cart-footer">
      <div class="cart-totals">
        ${discAmt > 0 ? `<div class="cart-subtotal">Subtotal: <span>$${subtotal.toFixed(2)}</span></div>` : ''}
        ${discAmt > 0 ? `<div class="cart-discount-line">Descuento: <span style="color:var(--success)">-$${discAmt.toFixed(2)}</span></div>` : ''}
        <div class="cart-total">Total: <span>$${total.toFixed(2)}</span></div>
      </div>
      <div class="cart-actions">
        <button id="btn-clear-cart" class="btn btn-secondary btn-sm">Limpiar</button>
        <button id="btn-checkout" class="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          Cobrar $${total.toFixed(2)}
        </button>
      </div>
    </div>` : ''}`;

  bindCartEvents(container);
}

function bindCartEvents(container) {
  container.querySelectorAll('.btn-qty').forEach(btn => {
    btn.addEventListener('click', () => {
      const id   = Number(btn.dataset.id);
      const item = getState().cart.find(i => i.product.id === id);
      if (!item) return;
      updateCartQty(id, item.qty + (btn.dataset.action === 'inc' ? 1 : -1));
    });
  });

  container.querySelectorAll('.qty-input').forEach(input => {
    input.addEventListener('change', () => {
      updateCartQty(Number(input.dataset.id), Math.max(1, parseInt(input.value) || 1));
    });
  });

  container.querySelectorAll('.btn-remove').forEach(btn => {
    btn.addEventListener('click', () => updateCartQty(Number(btn.dataset.id), 0));
  });

  container.querySelector('#btn-clear-cart')?.addEventListener('click', async () => {
    const ok = await showConfirm('¿Limpiar todos los productos del carrito?', { danger: true, confirmText: 'Limpiar', title: 'Limpiar carrito' });
    if (ok) clearCart();
  });

  container.querySelector('#btn-discount')?.addEventListener('click', () => openDiscountModal());
  container.querySelector('#btn-remove-discount')?.addEventListener('click', () => { setDiscount(null); toast('Descuento eliminado', 'info'); });
  container.querySelector('#btn-checkout')?.addEventListener('click', () => openCheckoutModal());
}

// ── Modal de descuento ────────────────────────────────────────
function openDiscountModal() {
  const existing = document.getElementById('discount-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'discount-modal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">Agregar descuento</span>
        <button class="modal-close" type="button" id="disc-close">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div style="display:flex;gap:8px;margin-bottom:4px">
          <button class="btn btn-filter active" id="disc-pct-btn" type="button">% Porcentaje</button>
          <button class="btn btn-filter" id="disc-fixed-btn" type="button">$ Monto fijo</button>
        </div>
        <label id="disc-label">Porcentaje de descuento
          <div style="position:relative">
            <input id="disc-value" class="input" type="number" min="0" max="100" placeholder="Ej. 10" style="padding-right:36px" />
            <span id="disc-unit" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);font-weight:600">%</span>
          </div>
        </label>
        <div class="form-actions">
          <button class="btn btn-secondary" type="button" id="disc-cancel">Cancelar</button>
          <button class="btn btn-primary" type="button" id="disc-apply">Aplicar descuento</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  let discType = 'pct';
  const close = () => modal.remove();

  modal.querySelector('#disc-close').addEventListener('click', close);
  modal.querySelector('#disc-cancel').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#disc-pct-btn').addEventListener('click', () => {
    discType = 'pct';
    modal.querySelector('#disc-pct-btn').classList.add('active');
    modal.querySelector('#disc-fixed-btn').classList.remove('active');
    modal.querySelector('#disc-label').firstChild.textContent = 'Porcentaje de descuento';
    modal.querySelector('#disc-unit').textContent = '%';
    modal.querySelector('#disc-value').max = 100;
    modal.querySelector('#disc-value').placeholder = 'Ej. 10';
  });

  modal.querySelector('#disc-fixed-btn').addEventListener('click', () => {
    discType = 'fixed';
    modal.querySelector('#disc-fixed-btn').classList.add('active');
    modal.querySelector('#disc-pct-btn').classList.remove('active');
    modal.querySelector('#disc-label').firstChild.textContent = 'Monto a descontar';
    modal.querySelector('#disc-unit').textContent = '$';
    modal.querySelector('#disc-value').removeAttribute('max');
    modal.querySelector('#disc-value').placeholder = 'Ej. 20.00';
  });

  modal.querySelector('#disc-apply').addEventListener('click', () => {
    const val = parseFloat(modal.querySelector('#disc-value').value);
    if (isNaN(val) || val <= 0) { toast('Ingresa un valor válido', 'error'); return; }
    if (discType === 'pct' && val > 100) { toast('El porcentaje no puede ser mayor a 100', 'error'); return; }
    if (discType === 'fixed' && val >= cartSubtotal()) { toast('El descuento no puede ser mayor al total', 'error'); return; }
    setDiscount({ type: discType, value: val });
    toast(`Descuento de ${discType === 'pct' ? val + '%' : '$' + val.toFixed(2)} aplicado`, 'success');
    close();
  });
}

// ── Modal de cobro ────────────────────────────────────────────
function openCheckoutModal() {
  const { cart, discount } = getState();
  if (!cart.length) return;
  const total = cartTotal();

  const existing = document.getElementById('checkout-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'checkout-modal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">Cobrar venta</span>
        <button class="modal-close" type="button" id="co-close">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div class="checkout-summary">
          ${cart.map(i => `
            <div class="co-item">
              <span>${i.product.name} x${i.qty}</span>
              <span>$${i.subtotal.toFixed(2)}</span>
            </div>`).join('')}
          ${discountAmount() > 0 ? `<div class="co-item" style="color:var(--success)"><span>Descuento</span><span>-$${discountAmount().toFixed(2)}</span></div>` : ''}
          <div class="co-total"><span>Total a cobrar</span><span>$${total.toFixed(2)}</span></div>
        </div>
        <label>Monto recibido del cliente
          <div style="position:relative">
            <span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted);font-weight:600">$</span>
            <input id="co-received" class="input" type="number" min="${total.toFixed(2)}" step="0.50"
              placeholder="${total.toFixed(2)}" style="padding-left:28px;font-size:18px;font-weight:700" />
          </div>
        </label>
        <div id="co-change-box" class="co-change hidden">
          <span>Cambio a regresar</span>
          <span id="co-change-val" class="co-change-amount">$0.00</span>
        </div>
        <div style="display:flex;gap:8px;margin-top:4px">
          <button class="btn btn-secondary" style="flex:1" type="button" id="co-cancel">Cancelar</button>
          <button class="btn btn-primary" style="flex:2" type="button" id="co-confirm" disabled>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            Confirmar cobro
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const receivedInput = modal.querySelector('#co-received');
  const changeBox     = modal.querySelector('#co-change-box');
  const changeVal     = modal.querySelector('#co-change-val');
  const confirmBtn    = modal.querySelector('#co-confirm');
  const close         = () => modal.remove();

  modal.querySelector('#co-close').addEventListener('click', close);
  modal.querySelector('#co-cancel').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  receivedInput.addEventListener('input', () => {
    const received = parseFloat(receivedInput.value) || 0;
    const change   = received - total;
    if (received >= total) {
      changeBox.classList.remove('hidden');
      changeVal.textContent = `$${change.toFixed(2)}`;
      changeVal.style.color = change === 0 ? 'var(--text)' : 'var(--success)';
      confirmBtn.disabled = false;
    } else {
      changeBox.classList.add('hidden');
      confirmBtn.disabled = true;
    }
  });

  confirmBtn.addEventListener('click', async () => {
    const received = parseFloat(receivedInput.value) || 0;
    const change   = received - total;
    const sale = await SaleRepo.save({
      date:     new Date().toISOString(),
      items:    cart.map(i => ({
        productId: i.product.id,
        name:      i.product.name,
        qty:       i.qty,
        price:     i.product.price,
        subtotal:  i.subtotal,
      })),
      subtotal:  cartSubtotal(),
      discount:  discount || null,
      discountAmt: discountAmount(),
      total,
      received,
      change,
    });
    close();
    clearCart();
    showTicket({ ...getState(), items: cart, total, subtotal: cartSubtotal(), discountAmt: discountAmount(), received, change, date: new Date() });
  });

  // Focus automático
  setTimeout(() => receivedInput.focus(), 100);
}

// ── Ticket de venta ───────────────────────────────────────────
function showTicket(data) {
  const existing = document.getElementById('ticket-modal');
  if (existing) existing.remove();

  const dateStr = data.date.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  const ticketHTML = `
    <div id="ticket-print" style="font-family:monospace;font-size:13px;max-width:300px;margin:0 auto;padding:16px;line-height:1.6">
      <div style="text-align:center;margin-bottom:12px">
        <div style="font-size:18px;font-weight:700">FarmaPos</div>
        <div style="font-size:11px;color:#666">${dateStr}</div>
        <div style="border-top:1px dashed #ccc;margin:8px 0"></div>
      </div>
      ${data.items.map(i => `
        <div style="display:flex;justify-content:space-between;gap:8px">
          <span>${i.product.name} x${i.qty}</span>
          <span>$${i.subtotal.toFixed(2)}</span>
        </div>`).join('')}
      <div style="border-top:1px dashed #ccc;margin:8px 0"></div>
      ${data.discountAmt > 0 ? `
        <div style="display:flex;justify-content:space-between"><span>Subtotal</span><span>$${data.subtotal.toFixed(2)}</span></div>
        <div style="display:flex;justify-content:space-between;color:green"><span>Descuento</span><span>-$${data.discountAmt.toFixed(2)}</span></div>` : ''}
      <div style="display:flex;justify-content:space-between;font-weight:700;font-size:15px"><span>TOTAL</span><span>$${data.total.toFixed(2)}</span></div>
      <div style="display:flex;justify-content:space-between"><span>Recibido</span><span>$${data.received.toFixed(2)}</span></div>
      <div style="display:flex;justify-content:space-between;font-weight:600"><span>Cambio</span><span>$${data.change.toFixed(2)}</span></div>
      <div style="border-top:1px dashed #ccc;margin:8px 0"></div>
      <div style="text-align:center;font-size:11px;color:#666">¡Gracias por su compra!</div>
    </div>`;

  const modal = document.createElement('div');
  modal.id = 'ticket-modal';
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-box modal-enter">
      <div class="modal-header">
        <span class="modal-title">Ticket de venta</span>
        <button class="modal-close" type="button" id="tk-close">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>
      <div class="modal-body">
        <div style="background:#f8fafc;border:1px solid var(--border);border-radius:8px;padding:4px">
          ${ticketHTML}
        </div>
        <div style="display:flex;gap:8px;margin-top:4px">
          <button class="btn btn-secondary" style="flex:1" type="button" id="tk-print">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            Imprimir
          </button>
          <button class="btn btn-secondary" style="flex:1" type="button" id="tk-whatsapp">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            WhatsApp
          </button>
          <button class="btn btn-primary" style="flex:1" type="button" id="tk-close2">Cerrar</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(modal);

  const close = () => modal.remove();
  modal.querySelector('#tk-close').addEventListener('click', close);
  modal.querySelector('#tk-close2').addEventListener('click', close);
  modal.addEventListener('click', e => { if (e.target === modal) close(); });

  modal.querySelector('#tk-print').addEventListener('click', () => {
    const win = window.open('', '_blank', 'width=400,height=600');
    win.document.write(`<html><head><title>Ticket FarmaPos</title><style>body{margin:0;padding:16px}</style></head><body>${ticketHTML}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
    win.close();
  });

  modal.querySelector('#tk-whatsapp').addEventListener('click', () => {
    const lines = [
      '🏥 *FarmaPos — Ticket de venta*',
      `📅 ${dateStr}`,
      '─────────────────',
      ...data.items.map(i => `• ${i.product.name} x${i.qty}  $${i.subtotal.toFixed(2)}`),
      '─────────────────',
      ...(data.discountAmt > 0 ? [`Subtotal: $${data.subtotal.toFixed(2)}`, `Descuento: -$${data.discountAmt.toFixed(2)}`] : []),
      `*TOTAL: $${data.total.toFixed(2)}*`,
      `Recibido: $${data.received.toFixed(2)}`,
      `Cambio: $${data.change.toFixed(2)}`,
      '─────────────────',
      '¡Gracias por su compra!',
    ];
    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank');
  });

  toast('Venta registrada correctamente', 'success');
}
