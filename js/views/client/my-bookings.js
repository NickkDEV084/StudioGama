/**
 * "Meus agendamentos": o cliente consulta pelo telefone, vê os próximos
 * horários e o histórico, e pode cancelar dentro do prazo permitido.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.myBookings = (() => {
  const { html, money, duration, formatDateLong, isPast, attachPhoneMask, isValidPhone, formatPhone, whatsappLink, timeToMin, minToTime, $ } = SG.utils;
  const icon = SG.icon;
  let phone = null;

  const remembered = () => {
    try {
      return (JSON.parse(localStorage.getItem('studiogama:client')) || {}).phone || '';
    } catch (e) {
      return '';
    }
  };

  function apptCard(a, { showCancel }) {
    const end = minToTime(timeToMin(a.time) + a.duration);
    const canCancel = showCancel && SG.store.canClientCancel(a);
    const s = SG.store.getSettings();
    return html`
      <article class="appt-card ${a.status === 'cancelled' ? 'is-muted' : ''}">
        <div class="appt-card__date">
          <span class="appt-card__time">${a.time}</span>
          <span class="muted small">até ${end}</span>
        </div>
        <div class="appt-card__body">
          <div class="appt-card__top">
            <strong>${a.serviceName}</strong>
            ${SG.ui.statusBadge(a.status)}
          </div>
          <span class="muted">${formatDateLong(a.date)}</span>
          <span class="muted small">${money(a.price)} · ${duration(a.duration)}</span>
        </div>
        ${showCancel && a.status === 'confirmed'
          ? html`<div class="appt-card__actions">
              ${canCancel
                ? html`<button type="button" class="btn btn--danger-ghost btn--sm" data-cancel="${a.id}">${icon('x')} Cancelar</button>`
                : html`<a class="btn btn--ghost btn--sm" href="${whatsappLink(s.whatsapp, `Olá! Preciso remarcar meu horário de ${formatDateLong(a.date)} às ${a.time}.`)}" target="_blank" rel="noopener">${icon('whatsapp')} Falar conosco</a>`}
            </div>`
          : ''}
      </article>`;
  }

  function results() {
    const list = SG.store.getAppointments({ phone });
    if (!list.length) {
      return SG.ui.empty({
        iconName: 'search',
        title: 'Nenhum agendamento encontrado',
        text: `Não achamos horários para ${formatPhone(phone)}. Confira o número ou faça seu primeiro agendamento.`,
        action: html`<a class="btn btn--primary" href="#/agendar">Agendar agora</a>`,
      });
    }
    const upcoming = list.filter((a) => a.status === 'confirmed' && !isPast(a.date, a.time));
    const history = list.filter((a) => !upcoming.includes(a)).reverse();
    return html`
      <h2 class="section__subtitle">Próximos</h2>
      ${upcoming.length
        ? html`<div class="appt-list">${upcoming.map((a) => apptCard(a, { showCancel: true }))}</div>`
        : html`<div class="card card--soft">
            <p class="muted">Você não tem horários marcados.</p>
            <a class="btn btn--primary btn--sm" href="#/agendar">Agendar horário</a>
          </div>`}
      ${history.length
        ? html`
            <h2 class="section__subtitle">Histórico</h2>
            <div class="appt-list">${history.slice(0, 20).map((a) => apptCard(a, { showCancel: false }))}</div>`
        : ''}`;
  }

  function openCancel(appt) {
    SG.ui.modal({
      title: 'Cancelar agendamento?',
      size: 'sm',
      content: html`
        <form class="form" id="cancel-form" novalidate>
          <p class="muted">${appt.serviceName} em ${formatDateLong(appt.date)} às ${appt.time}. O horário ficará livre para outra pessoa.</p>
          <label class="field">
            <span class="field__label">Código da reserva</span>
            <input class="input" name="code" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" />
            <span class="field__hint">São 6 letras e números, mostrados ao agendar. Se não tiver o código, fale com a barbearia.</span>
          </label>
          <p class="form-error" role="alert" hidden></p>
          <div class="modal__actions">
            <button type="button" class="btn btn--ghost" data-close>Voltar</button>
            <button type="submit" class="btn btn--danger">Sim, cancelar</button>
          </div>
        </form>`,
      onMount(root, close) {
        const form = $('#cancel-form', root);
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          try {
            SG.store.cancelByClient(appt.id, phone, form.code.value);
            close();
            SG.ui.toast('Agendamento cancelado.');
          } catch (err) {
            const errorEl = root.querySelector('.form-error');
            errorEl.hidden = false;
            errorEl.textContent = err.message;
          }
        });
      },
    });
  }

  function render(el, ctx) {
    if (phone === null || ctx.fresh) phone = remembered();
    el.innerHTML = html`
      <div class="container narrow">
        <header class="page-head">
          <h1 class="page-title">Meus agendamentos</h1>
          <p class="muted">Consulte, acompanhe ou cancele seus horários usando o telefone informado no agendamento.</p>
        </header>
        <form class="card lookup" id="lookup-form" novalidate>
          <label class="field">
            <span class="field__label">Telefone / WhatsApp</span>
            <input class="input" name="phone" type="tel" inputmode="tel" placeholder="(11) 90000-0000" value="${phone}" />
          </label>
          <button class="btn btn--primary" type="submit">${icon('search')} Buscar</button>
        </form>
        <div id="lookup-results">${phone && isValidPhone(phone) ? results() : ''}</div>
      </div>`.value;

    const form = $('#lookup-form', el);
    attachPhoneMask(form.phone);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = form.phone.value;
      if (!isValidPhone(value)) {
        SG.ui.toast('Digite um telefone válido com DDD.', 'error');
        return;
      }
      phone = formatPhone(value);
      render(el, { ...ctx, fresh: false });
    });

    el.querySelectorAll('[data-cancel]').forEach((btn) =>
      btn.addEventListener('click', () => openCancel(SG.store.getAppointment(btn.dataset.cancel)))
    );
  }

  return { title: 'Meus agendamentos', render };
})();
