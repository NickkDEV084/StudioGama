/**
 * Fluxo de agendamento em 4 passos:
 * 1. Serviço → 2. Data e horário → 3. Seus dados → 4. Revisão → Sucesso.
 * O estado do fluxo vive neste módulo e sobrevive a re-renders.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.booking = (() => {
  const {
    html, money, duration, parseISODate, WEEKDAYS_SHORT, MONTHS_SHORT, formatDateLong,
    timeToMin, minToTime, whatsappLink, attachPhoneMask, formToObject, isValidPhone, formatPhone, $,
  } = SG.utils;
  const icon = SG.icon;
  const CLIENT_KEY = 'studiogama:client';
  const STEPS = ['Serviço', 'Data e horário', 'Seus dados', 'Confirmar'];

  let st = null;
  let rootEl = null;

  const remembered = () => {
    try {
      return JSON.parse(localStorage.getItem(CLIENT_KEY)) || {};
    } catch (e) {
      return {};
    }
  };

  function init(query) {
    const me = remembered();
    const svc = query.servico && SG.store.getService(query.servico);
    st = {
      step: svc ? 2 : 1,
      serviceId: svc ? svc.id : null,
      // Vêm do link: só valem no formato certo, para não exibir texto de terceiros.
      date: /^\d{4}-\d{2}-\d{2}$/.test(query.data) ? query.data : null,
      time: /^\d{2}:\d{2}$/.test(query.hora) ? query.hora : null,
      name: me.name || '',
      phone: me.phone || '',
      notes: '',
      result: null,
      error: '',
    };
  }

  const service = () => st.serviceId && SG.store.getService(st.serviceId);
  const go = (step) => {
    st.step = step;
    st.error = '';
    draw();
    rootEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ---------- Passo 1 ---------- */
  function stepService() {
    const services = SG.store.getServices();
    return html`
      <h2 class="step-title">Qual serviço você quer?</h2>
      <div class="choice-list">
        ${services.map(
          (s) => html`
            <button type="button" class="choice ${st.serviceId === s.id ? 'is-selected' : ''}" data-service="${s.id}">
              <span class="choice__icon">${icon(s.icon)}</span>
              <span class="choice__body">
                <strong>${s.name}</strong>
                <small>${s.description}</small>
              </span>
              <span class="choice__meta">
                <strong>${money(s.price)}</strong>
                <small>${duration(s.duration)}</small>
              </span>
            </button>`
        )}
      </div>`;
  }

  /* ---------- Passo 2 ---------- */
  const groupSlots = (slots) => {
    const groups = [
      { label: 'Manhã', items: [] },
      { label: 'Tarde', items: [] },
      { label: 'Noite', items: [] },
    ];
    slots.forEach((t) => {
      const m = timeToMin(t);
      groups[m < 720 ? 0 : m < 1080 ? 1 : 2].items.push(t);
    });
    return groups.filter((g) => g.items.length);
  };

  function stepDateTime() {
    const svc = service();
    const days = SG.availability.getBookableDays(svc.duration);
    // Seleciona automaticamente o primeiro dia com vagas.
    if (!days.some((d) => d.iso === st.date && d.slots.length)) {
      const first = days.find((d) => d.slots.length);
      st.date = first ? first.iso : null;
    }
    const day = days.find((d) => d.iso === st.date);
    if (st.time && (!day || !day.slots.includes(st.time))) st.time = null;

    return html`
      <h2 class="step-title">Escolha o dia e o horário</h2>
      ${st.error ? html`<p class="form-error">${icon('alert')} ${st.error}</p>` : ''}
      <div class="day-scroller" role="listbox" aria-label="Dias">
        ${days.map((d) => {
          const date = parseISODate(d.iso);
          const disabled = !d.slots.length;
          return html`
            <button type="button" class="day-chip ${d.iso === st.date ? 'is-selected' : ''}" data-date="${d.iso}" ${disabled ? 'disabled' : ''}>
              <span class="day-chip__wd">${WEEKDAYS_SHORT[date.getDay()]}</span>
              <span class="day-chip__d">${date.getDate()}</span>
              <span class="day-chip__m">${MONTHS_SHORT[date.getMonth()]}</span>
              <span class="day-chip__info">${!d.open ? 'fechado' : disabled ? 'lotado' : `${d.slots.length} livres`}</span>
            </button>`;
        })}
      </div>
      ${day
        ? html`
            <p class="muted day-label">${formatDateLong(day.iso)}</p>
            ${groupSlots(day.slots).map(
              (g) => html`
                <div class="slot-group">
                  <h3 class="slot-group__label">${g.label}</h3>
                  <div class="slot-grid">
                    ${g.items.map((t) => html`<button type="button" class="slot ${st.time === t ? 'is-selected' : ''}" data-time="${t}">${t}</button>`)}
                  </div>
                </div>`
            )}`
        : SG.ui.empty({ title: 'Sem horários disponíveis', text: 'Não há vagas nos próximos dias para este serviço. Tente outro serviço ou fale conosco.' })}
      <div class="step-actions">
        <button type="button" class="btn btn--ghost" data-go="1">${icon('arrowLeft')} Voltar</button>
        <button type="button" class="btn btn--primary" data-go="3" ${st.time ? '' : 'disabled'}>Continuar ${icon('arrowRight')}</button>
      </div>`;
  }

  /* ---------- Passo 3 ---------- */
  function stepDetails() {
    return html`
      <h2 class="step-title">Seus dados</h2>
      <form class="form" id="details-form" novalidate>
        <label class="field">
          <span class="field__label">Nome</span>
          <input class="input" name="name" autocomplete="name" placeholder="Como podemos te chamar?" value="${st.name}" required minlength="2" maxlength="${SG.store.LIMITS.name}" />
        </label>
        <label class="field">
          <span class="field__label">Telefone / WhatsApp</span>
          <input class="input" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(11) 90000-0000" value="${st.phone}" required />
          <span class="field__hint">Usamos só para confirmar ou avisar sobre o seu horário.</span>
        </label>
        <label class="field">
          <span class="field__label">Observações <em>(opcional)</em></span>
          <textarea class="input" name="notes" rows="2" maxlength="${SG.store.LIMITS.notes}" placeholder="Ex.: quero tirar a barba toda">${st.notes}</textarea>
        </label>
        ${st.error ? html`<p class="form-error">${icon('alert')} ${st.error}</p>` : ''}
        <div class="step-actions">
          <button type="button" class="btn btn--ghost" data-go="2">${icon('arrowLeft')} Voltar</button>
          <button type="submit" class="btn btn--primary">Revisar ${icon('arrowRight')}</button>
        </div>
      </form>`;
  }

  /* ---------- Passo 4 ---------- */
  function stepReview() {
    const svc = service();
    const end = minToTime(timeToMin(st.time) + svc.duration);
    return html`
      <h2 class="step-title">Confira e confirme</h2>
      <dl class="review">
        <div><dt>Serviço</dt><dd>${svc.name} <small class="muted">· ${duration(svc.duration)}</small></dd></div>
        <div><dt>Quando</dt><dd>${formatDateLong(st.date)}<br /><strong>${st.time} – ${end}</strong></dd></div>
        <div><dt>Cliente</dt><dd>${st.name}<br /><small class="muted">${st.phone}</small></dd></div>
        ${st.notes ? html`<div><dt>Observações</dt><dd>${st.notes}</dd></div>` : ''}
        <div class="review__total"><dt>Total</dt><dd>${money(svc.price)}</dd></div>
      </dl>
      <p class="muted small">Pagamento no local. Você pode cancelar online até ${SG.store.getSettings().cancelMinHours}h antes.</p>
      ${st.error ? html`<p class="form-error">${icon('alert')} ${st.error}</p>` : ''}
      <div class="step-actions">
        <button type="button" class="btn btn--ghost" data-go="3">${icon('arrowLeft')} Voltar</button>
        <button type="button" class="btn btn--accent btn--lg" data-confirm>${icon('check')} Confirmar agendamento</button>
      </div>`;
  }

  /* ---------- Sucesso ---------- */
  function stepDone() {
    const a = st.result;
    const s = SG.store.getSettings();
    const msg = `Olá! Acabei de agendar ${a.serviceName} para ${formatDateLong(a.date)} às ${a.time}. Código: ${a.code}. Nome: ${a.clientName}.`;
    return html`
      <div class="success">
        <div class="success__icon">${icon('check')}</div>
        <h2>Agendamento confirmado!</h2>
        <p class="muted">Te esperamos, ${a.clientName.split(' ')[0]}. Chegue com 5 minutinhos de antecedência.</p>
        <div class="ticket">
          <div class="ticket__row"><span>Código</span><strong class="ticket__code">${a.code}</strong></div>
          <div class="ticket__row"><span>Serviço</span><strong>${a.serviceName}</strong></div>
          <div class="ticket__row"><span>Data</span><strong>${formatDateLong(a.date)}</strong></div>
          <div class="ticket__row"><span>Horário</span><strong>${a.time}</strong></div>
          <div class="ticket__row"><span>Valor</span><strong>${money(a.price)}</strong></div>
          ${s.address ? html`<div class="ticket__row"><span>Local</span><strong>${s.address}</strong></div>` : ''}
        </div>
        <p class="muted small">Guarde o código: ele é pedido para cancelar pelo site.</p>
        <div class="success__actions">
          ${s.whatsapp ? html`<a class="btn btn--whatsapp" href="${whatsappLink(s.whatsapp, msg)}" target="_blank" rel="noopener">${icon('whatsapp')} Avisar no WhatsApp</a>` : ''}
          <a class="btn btn--ghost" href="#/meus-agendamentos">Ver meus agendamentos</a>
          <a class="btn btn--ghost" href="#/agendar?novo=${Date.now()}">Agendar outro</a>
        </div>
      </div>`;
  }

  /* ---------- Resumo lateral ---------- */
  function summary() {
    const svc = service();
    return html`
      <aside class="booking-summary card">
        <h3 class="card__title">Resumo</h3>
        <ul class="summary-list">
          <li><span>${icon('scissors')} Serviço</span><strong>${svc ? svc.name : '—'}</strong></li>
          <li><span>${icon('calendar')} Data</span><strong>${st.date && st.step > 1 ? formatDateLong(st.date) : '—'}</strong></li>
          <li><span>${icon('clock')} Horário</span><strong>${st.time || '—'}</strong></li>
        </ul>
        <div class="summary-total"><span>Total</span><strong>${svc ? money(svc.price) : '—'}</strong></div>
      </aside>`;
  }

  function stepper() {
    return html`
      <ol class="stepper">
        ${STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < st.step ? 'is-done' : n === st.step ? 'is-current' : '';
          return html`
            <li class="stepper__item ${state}">
              <button type="button" class="stepper__btn" ${n < st.step ? html`data-go="${n}"` : 'disabled'}>
                <span class="stepper__num">${n < st.step ? icon('check') : n}</span>
                <span class="stepper__label">${label}</span>
              </button>
            </li>`;
        })}
      </ol>`;
  }

  /* ---------- Render e eventos ---------- */
  function draw() {
    if (!service() && st.step > 1 && st.step < 5) st.step = 1;
    const body = { 1: stepService, 2: stepDateTime, 3: stepDetails, 4: stepReview, 5: stepDone }[st.step]();
    rootEl.innerHTML = html`
      <div class="container booking">
        ${st.step < 5
          ? html`
              <header class="page-head">
                <h1 class="page-title">Agendar horário</h1>
                ${stepper()}
              </header>
              <div class="booking__layout">
                <section class="card booking__main">${body}</section>
                ${summary()}
              </div>`
          : html`<section class="card booking__main booking__main--done">${body}</section>`}
      </div>`.value;
    bind();
  }

  function bind() {
    rootEl.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => go(Number(b.dataset.go))));
    rootEl.querySelectorAll('[data-service]').forEach((b) =>
      b.addEventListener('click', () => {
        if (st.serviceId !== b.dataset.service) st.serviceId = b.dataset.service;
        go(2);
      })
    );
    rootEl.querySelectorAll('[data-date]').forEach((b) =>
      b.addEventListener('click', () => {
        st.date = b.dataset.date;
        st.time = null;
        st.error = '';
        draw();
      })
    );
    rootEl.querySelectorAll('[data-time]').forEach((b) =>
      b.addEventListener('click', () => {
        st.time = b.dataset.time;
        st.error = '';
        draw();
        const next = rootEl.querySelector('[data-go="3"]');
        if (next) next.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      })
    );
    const selected = rootEl.querySelector('.day-chip.is-selected');
    if (selected) selected.scrollIntoView({ block: 'nearest', inline: 'center' });

    const form = $('#details-form', rootEl);
    if (form) {
      attachPhoneMask(form.phone);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const data = formToObject(form);
        Object.assign(st, { name: data.name, phone: formatPhone(data.phone), notes: data.notes });
        if (data.name.length < 2) st.error = 'Informe seu nome.';
        else if (!isValidPhone(data.phone)) st.error = 'Informe um telefone válido com DDD.';
        else st.error = '';
        if (st.error) draw();
        else go(4);
      });
    }

    const confirmBtn = rootEl.querySelector('[data-confirm]');
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        try {
          confirmBtn.disabled = true;
          const appt = SG.store.createAppointment({
            serviceId: st.serviceId,
            date: st.date,
            time: st.time,
            clientName: st.name,
            clientPhone: st.phone,
            notes: st.notes,
          });
          try {
            localStorage.setItem(CLIENT_KEY, JSON.stringify({ name: st.name, phone: st.phone }));
          } catch (e) {
            // Lembrar os dados é só conveniência: a reserva já foi salva.
          }
          st.result = appt;
          go(5);
          // Salvar redesenha a tela e restaura a rolagem antiga; volta ao topo depois disso.
          setTimeout(() => rootEl.scrollIntoView({ behavior: 'smooth', block: 'start' }));
          SG.ui.toast('Horário reservado com sucesso!');
        } catch (err) {
          st.time = null;
          go(2);
          st.error = err.message; // exibido no passo 2 no próximo desenho
          draw();
          SG.ui.toast(err.message, 'error');
        }
      });
    }
  }

  function render(el, ctx) {
    rootEl = el;
    if (!st || ctx.fresh) init(ctx.query);
    draw();
  }

  return { title: 'Agendar', render };
})();
