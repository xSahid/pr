/* ============================================================
   UI Utilities — Alerts, Toasts, Skeleton, Animations
   ============================================================ */

// ── Toast notifications ──────────────────────────────────────
const toastQueue = [];
let toastContainer = null;

function getToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    document.body.appendChild(toastContainer);
  }
  return toastContainer;
}

export function toast(msg, type = 'success', duration = 3500) {
  const icons = {
    success: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
    error:   `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info:    `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  };
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span class="toast-icon">${icons[type]}</span><span class="toast-msg">${msg}</span><button class="toast-close">✕</button>`;
  getToastContainer().appendChild(el);
  requestAnimationFrame(() => el.classList.add('toast-show'));

  const remove = () => {
    el.classList.remove('toast-show');
    el.classList.add('toast-hide');
    setTimeout(() => el.remove(), 300);
  };
  el.querySelector('.toast-close').addEventListener('click', remove);
  setTimeout(remove, duration);
}

// ── Modal de confirmación (reemplaza confirm()) ───────────────
export function showConfirm(msg, opts = {}) {
  return new Promise(resolve => {
    const { title = '¿Confirmar acción?', confirmText = 'Confirmar', cancelText = 'Cancelar', danger = false } = opts;
    const overlay = document.createElement('div');
    overlay.className = 'alert-overlay';
    overlay.innerHTML = `
      <div class="alert-box alert-enter">
        <div class="alert-icon ${danger ? 'alert-icon-danger' : 'alert-icon-info'}">
          ${danger
            ? `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
            : `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`}
        </div>
        <div class="alert-title">${title}</div>
        <div class="alert-msg">${msg}</div>
        <div class="alert-actions">
          <button class="btn btn-secondary" id="alert-cancel">${cancelText}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="alert-confirm">${confirmText}</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('alert-overlay-show'));

    const close = (val) => {
      overlay.classList.remove('alert-overlay-show');
      setTimeout(() => overlay.remove(), 250);
      resolve(val);
    };
    overlay.querySelector('#alert-confirm').addEventListener('click', () => close(true));
    overlay.querySelector('#alert-cancel').addEventListener('click', () => close(false));
    overlay.addEventListener('click', e => { if (e.target === overlay) close(false); });
  });
}

// ── Skeleton loaders ─────────────────────────────────────────
export function skeletonCards(count = 4, type = 'card') {
  if (type === 'stat') {
    return Array(count).fill(0).map(() => `
      <div class="skeleton-stat">
        <div class="skel skel-line" style="width:60%;height:12px;margin-bottom:10px"></div>
        <div class="skel skel-line" style="width:80%;height:28px"></div>
      </div>`).join('');
  }
  if (type === 'row') {
    return Array(count).fill(0).map(() => `
      <div class="skeleton-row">
        <div class="skel skel-circle"></div>
        <div style="flex:1;display:flex;flex-direction:column;gap:6px">
          <div class="skel skel-line" style="width:55%;height:14px"></div>
          <div class="skel skel-line" style="width:35%;height:11px"></div>
        </div>
        <div class="skel skel-line" style="width:70px;height:14px"></div>
      </div>`).join('');
  }
  return Array(count).fill(0).map(() => `
    <div class="skeleton-card">
      <div class="skel skel-circle"></div>
      <div style="flex:1;display:flex;flex-direction:column;gap:8px">
        <div class="skel skel-line" style="width:60%;height:14px"></div>
        <div class="skel skel-line" style="width:40%;height:11px"></div>
      </div>
      <div class="skel skel-line" style="width:60px;height:14px"></div>
    </div>`).join('');
}

// ── Animación de entrada para contenedores ───────────────────
export function animateIn(el, delay = 0) {
  el.style.opacity = '0';
  el.style.transform = 'translateY(14px)';
  el.style.transition = `opacity .35s ease ${delay}ms, transform .35s ease ${delay}ms`;
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateY(0)';
    });
  });
}

export function animateChildren(parent, selector = '.animate-child', baseDelay = 0, step = 60) {
  parent.querySelectorAll(selector).forEach((el, i) => animateIn(el, baseDelay + i * step));
}
