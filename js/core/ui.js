/**
 * Componentes de interface reutilizáveis: toast, modal, confirmação,
 * badges de status e estados vazios.
 */
window.SG = window.SG || {};

SG.ui = (() => {
  const { html, raw, $ } = SG.utils;
  const icon = SG.icon;

  /* ---------- Toast ---------- */
  function toast(message, type = 'success') {
    let wrap = $('#toasts');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toasts';
      wrap.className = 'toasts';
      wrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(wrap);
    }
    // O mesmo aviso não aparece duas vezes ao mesmo tempo.
    if (type === 'error' && [...wrap.children].some((t) => t.textContent.trim() === message)) return;
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    const ic = type === 'error' ? 'alert' : type === 'info' ? 'sparkle' : 'checkCircle';
    el.innerHTML = html`${icon(ic)}<span>${message}</span>`.value;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  /* ---------- Modal ---------- */
  /**
   * Abre um modal. content pode ser Raw (html``) ou string já segura.
   * onMount(rootEl, close) permite ligar eventos. Retorna close().
   */
  function modal({ title, content, onMount, size = 'md', onClose }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = html`
      <div class="modal modal--${size}" role="dialog" aria-modal="true" aria-label="${title}">
        <header class="modal__header">
          <h2 class="modal__title">${title}</h2>
          <button type="button" class="icon-btn" data-close aria-label="Fechar">${icon('x')}</button>
        </header>
        <div class="modal__body">${raw(String(content))}</div>
      </div>`.value;
    document.body.appendChild(backdrop);
    document.body.classList.add('no-scroll');
    requestAnimationFrame(() => backdrop.classList.add('is-visible'));

    const onKey = (e) => {
      if (e.key === 'Escape') close();
    };
    function close() {
      document.removeEventListener('keydown', onKey);
      backdrop.classList.remove('is-visible');
      setTimeout(() => {
        backdrop.remove();
        if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('no-scroll');
      }, 200);
      if (onClose) onClose();
    }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close]')) close();
    });
    const root = backdrop.querySelector('.modal');
    if (onMount) onMount(root, close);
    const firstInput = root.querySelector('input:not([type=hidden]), select, textarea');
    if (firstInput && window.matchMedia('(min-width: 768px)').matches) firstInput.focus();
    return close;
  }

  const closeModals = () =>
    document.querySelectorAll('.modal-backdrop .modal__header [data-close]').forEach((b) => b.click());

  /** Diálogo de confirmação que resolve true/false. */
  function confirm({ title = 'Tem certeza?', message = '', confirmLabel = 'Confirmar', danger = false } = {}) {
    return new Promise((resolve) => {
      let answered = false;
      modal({
        title,
        size: 'sm',
        content: html`
          <p class="muted">${message}</p>
          <div class="modal__actions">
            <button type="button" class="btn btn--ghost" data-close>Voltar</button>
            <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--primary'}" data-ok>${confirmLabel}</button>
          </div>`,
        onMount(root, close) {
          root.querySelector('[data-ok]').addEventListener('click', () => {
            answered = true;
            resolve(true);
            close();
          });
        },
        onClose() {
          if (!answered) resolve(false);
        },
      });
    });
  }

  /* ---------- Pequenos componentes ---------- */
  const STATUS = {
    confirmed: { label: 'Confirmado', cls: 'badge--info' },
    completed: { label: 'Concluído', cls: 'badge--success' },
    cancelled: { label: 'Cancelado', cls: 'badge--danger' },
  };
  const statusBadge = (status) => {
    const s = STATUS[status] || { label: status, cls: '' };
    return html`<span class="badge ${s.cls}">${s.label}</span>`;
  };

  const empty = ({ iconName = 'calendar', title, text = '', action = '' }) => html`
    <div class="empty">
      <div class="empty__icon">${icon(iconName)}</div>
      <h3>${title}</h3>
      ${text ? html`<p class="muted">${text}</p>` : ''}
      ${action}
    </div>`;

  return { toast, modal, closeModals, confirm, statusBadge, empty, STATUS };
})();
