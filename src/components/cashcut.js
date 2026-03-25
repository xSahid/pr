import { SaleRepo, CashCutRepo } from '../supabase.js';
import { toast, showConfirm, animateChildren } from '../ui.js';

export async function renderCashCut(container) {
  const cuts    = await CashCutRepo.getAll();
  const lastCut = cuts.length ? cuts[cuts.length - 1] : null;
  const fromDate = lastCut ? lastCut.date : new Date(0).toISOString();
  const toDate   = new Date().toISOString();
  const sales    = await SaleRepo.getByRange(fromDate, toDate);
  const total    = sales.reduce((s, v) => s + v.total, 0);
  const items    = sales.reduce((s, v) => s + v.items.reduce((a, i) => a + i.qty, 0), 0);

  container.innerHTML = `
    <div class="cashcut-view view-enter">
      <div class="page-header">
        <div>
          <div class="page-title">Corte de Caja</div>
          <div class="page-subtitle">Resumen del período actual sin corte</div>
        </div>
      </div>

      <div class="cashcut-summary">
        <div class="cashcut-summary-header">Período a cortar</div>
        <div class="cashcut-rows">
          <div class="info-row">
            <span class="label">Desde</span>
            <span class="value">${lastCut ? new Date(lastCut.date).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'Inicio del sistema'}</span>
          </div>
          <div class="info-row">
            <span class="label">Hasta</span>
            <span class="value">${new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </div>
          <div class="info-row">
            <span class="label">Número de ventas</span>
            <span class="value">${sales.length}</span>
          </div>
          <div class="info-row">
            <span class="label">Artículos vendidos</span>
            <span class="value">${items}</span>
          </div>
          <div class="info-row total-row">
            <span class="label">Total a cortar</span>
            <span class="value">$${total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      <button id="btn-do-cut" class="btn btn-primary btn-lg" ${sales.length === 0 ? 'disabled' : ''}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        Realizar corte de caja
      </button>

      <div class="page-header" style="margin-top:28px;margin-bottom:12px">
        <div class="page-title" style="font-size:16px">Cortes anteriores</div>
      </div>
      <div class="cuts-history">
        ${cuts.length === 0
          ? '<div class="empty-msg" style="padding:20px 0">Sin cortes previos registrados</div>'
          : [...cuts].reverse().map(c => `
            <div class="cut-record">
              <div class="cut-record-info">
                <div class="cut-record-date">${new Date(c.date).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                <div class="cut-record-count">${c.salesCount} venta${c.salesCount !== 1 ? 's' : ''}</div>
              </div>
              <span class="cut-record-total">$${c.total.toFixed(2)}</span>
            </div>`).join('')}
      </div>
    </div>`;

  container.querySelector('#btn-do-cut').addEventListener('click', async () => {
    const ok = await showConfirm(`¿Confirmar corte de caja por $${total.toFixed(2)}?`, {
      title: 'Corte de caja',
      confirmText: 'Confirmar corte',
      danger: false,
    });
    if (!ok) return;
    await CashCutRepo.save({
      date: new Date().toISOString(),
      salesCount: sales.length,
      total,
      salesIds: sales.map(s => s.id),
    });
    toast(`Corte realizado — $${total.toFixed(2)}`, 'success');
    renderCashCut(container);
  });
}

