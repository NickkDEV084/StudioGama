/**
 * Agenda do barbeiro: visão por dia ou semana, indicadores,
 * filtros de status, ações rápidas e criação manual de agendamentos.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminAgenda = (() => {
  const {
    html, money, duration, toISODate, parseISODate, addDays, todayISO, startOfWeek, formatDateLong,
    formatDateShort, WEEKDAYS_SHORT, relativeDayLabel, timeToMin, minToTime, whatsappLink, formToObject,
    attachPhoneMask, isPast, $,
  } = SG.utils;
  const icon = SG.icon;

  const st = { mode: 'day', date: null, filter: 'all' };
  const FILTERS = [
    { key: 'all', label: 'Todos' },
    { key: 'confirmed', label: 'Confirmados' },
    { key: 'completed', label: 'Concluídos' },
    { key: 'cancelled', label: 'Cancelados' },
  ];

  const range = () => {
    if (st.mode === 'day') return { from: st.date, to: st.date };
    const start = startOfWeek(parseISODate(st.date));
    return { from: toISODate(start), to: toISODate(addDays(start, 6)) };
  };

  const endTime = (a) => minToTime(timeToMin(a.time) + a.duration);

  /* ---------- Indicadores ---------- */
  function kpis(list) {
    const active = list.filter((a) => a.status !== 'cancelled');
    const done = list.filter((a) => a.status === 'completed');
    const revenue = done.reduce((s, a) => s + a.price, 0);
    const expected = active.reduce((s, a) => s + a.price, 0);
    const cancelled = list.length - active.length;
    const next = st.mode === 'day' && st.date === todayISO() ? active.find((a) => a.status === 'confirmed' && !isPast(a.date, endTime(a))) : null;
    return html`
      <div class="kpis">
        <div class="kpi"><span class="kpi__label">Agendamentos</span><strong class="kpi__value">${active.length}</strong><span class="kpi__hint">${cancelled} cancelado(s)</span></div>
        <div class="kpi"><span class="kpi__label">Concluídos</span><strong class="kpi__value">${done.length}</strong><span class="kpi__hint">de ${active.length}</span></div>
        <div class="kpi"><span class="kpi__label">Faturado</span><strong class="kpi__value">${money(revenue)}</strong><span class="kpi__hint">previsto ${money(expected)}</span></div>
        <div class="kpi kpi--accent">
          <span class="kpi__label">${next ? 'Próximo cliente' : 'Ticket médio'}</span>
          <strong class="kpi__value">${next ? next.time : money(active.length ? expected / active.length : 0)}</strong>
          <span class="kpi__hint">${next ? `${next.clientName} · ${next.serviceName}` : 'por atendimento'}</span>
        </div>
      </div>`;
  }

  /* ---------- Ações ---------- */
  function actionButtons(a, compact = false) {
    const cls = compact ? 'icon-btn' : 'btn btn--sm';
    const label = (t) => (compact ? '' : html`<span>${t}</span>`);
    const btns = [];
    if (a.status === 'confirmed') {
      btns.push(html`<button type="button" class="${cls} btn--success-ghost" data-action="complete" data-id="${a.id}" title="Marcar como concluído">${icon('check')}${label('Concluir')}</button>`);
      btns.push(html`<button type="button" class="${cls} btn--danger-ghost" data-action="cancel" data-id="${a.id}" title="Cancelar">${icon('x')}${label('Cancelar')}</button>`);
    } else {
      btns.push(html`<button type="button" class="${cls} btn--ghost" data-action="reopen" data-id="${a.id}" title="Voltar para confirmado">${icon('rotate')}${label('Reabrir')}</button>`);
    }
    btns.push(html`<a class="${cls} btn--ghost" href="${whatsappLink(a.clientPhone, `Olá, ${a.clientName.split(' ')[0]}! Sobre seu horário de ${a.serviceName} em ${formatDateShort(a.date)} às ${a.time}:`)}" target="_blank" rel="noopener" title="WhatsApp">${icon('whatsapp')}${label('WhatsApp')}</a>`);
    return btns;
  }

  async function runAction(id, action) {
    const a = SG.store.getAppointment(id);
    try {
      if (action === 'complete') {
        SG.store.setStatus(id, 'completed');
        SG.ui.toast(`Atendimento de ${a.clientName} concluído.`);
      } else if (action === 'cancel') {
        const ok = await SG.ui.confirm({
          title: 'Cancelar agendamento?',
          message: `${a.clientName} · ${a.serviceName} em ${formatDateLong(a.date)} às ${a.time}.`,
          confirmLabel: 'Cancelar agendamento',
          danger: true,
        });
        if (!ok) return false;
        SG.store.setStatus(id, 'cancelled', { cancelledBy: 'admin' });
        SG.ui.toast('Agendamento cancelado.', 'info');
      } else if (action === 'reopen') {
        SG.store.setStatus(id, 'confirmed');
        SG.ui.toast('Agendamento reaberto.');
      }
      return true;
    } catch (err) {
      SG.ui.toast(err.message, 'error');
      return false;
    }
  }

  function openDetails(id) {
    const a = SG.store.getAppointment(id);
    if (!a) return;
    SG.ui.modal({
      title: 'Agendamento',
      content: html`
        <div class="detail">
          <div class="detail__head">
            <div class="avatar">${SG.utils.initials(a.clientName)}</div>
            <div>
              <strong>${a.clientName}</strong>
              <div class="muted small">${a.clientPhone}</div>
            </div>
            ${SG.ui.statusBadge(a.status)}
          </div>
          <dl class="review">
            <div><dt>Serviço</dt><dd>${a.serviceName} · ${duration(a.duration)}</dd></div>
            <div><dt>Quando</dt><dd>${formatDateLong(a.date)} · ${a.time}–${endTime(a)}</dd></div>
            <div><dt>Valor</dt><dd>${money(a.price)}</dd></div>
            <div><dt>Código</dt><dd>${a.code} · ${a.source === 'online' ? 'agendado online' : 'agendado no balcão'}</dd></div>
            ${a.notes ? html`<div><dt>Obs.</dt><dd>${a.notes}</dd></div>` : ''}
            ${a.cancelledBy ? html`<div><dt>Cancelado por</dt><dd>${a.cancelledBy === 'client' ? 'cliente' : 'barbearia'}</dd></div>` : ''}
          </dl>
          <div class="modal__actions modal__actions--wrap">${actionButtons(a)}</div>
        </div>`,
      onMount(root, close) {
        root.querySelectorAll('[data-action]').forEach((b) =>
          b.addEventListener('click', async () => {
            if (await runAction(b.dataset.id, b.dataset.action)) close();
          })
        );
      },
    });
  }

  /* ---------- Novo agendamento (balcão / telefone) ---------- */
  function openNewAppointment() {
    const services = SG.store.getServices({ includeInactive: true });
    const clients = SG.store.getClients();
    SG.ui.modal({
      title: 'Novo agendamento',
      content: html`
        <form class="form" id="new-appt" novalidate>
          <label class="field">
            <span class="field__label">Serviço</span>
            <select class="input" name="serviceId">
              ${services.map((s) => html`<option value="${s.id}">${s.name} — ${money(s.price)} · ${duration(s.duration)}${s.active ? '' : ' (inativo)'}</option>`)}
            </select>
          </label>
          <div class="form-row">
            <label class="field">
              <span class="field__label">Data</span>
              <input class="input" type="date" name="date" value="${st.date}" />
            </label>
            <label class="field">
              <span class="field__label">Horário</span>
              <select class="input" name="time"></select>
            </label>
          </div>
          <label class="field">
            <span class="field__label">Nome do cliente</span>
            <input class="input" name="clientName" list="client-names" autocomplete="off" maxlength="${SG.store.LIMITS.name}" placeholder="Nome" />
            <datalist id="client-names">${clients.map((c) => html`<option value="${c.name}">${c.phone}</option>`)}</datalist>
          </label>
          <label class="field">
            <span class="field__label">Telefone / WhatsApp</span>
            <input class="input" name="clientPhone" type="tel" inputmode="tel" placeholder="(11) 90000-0000" />
          </label>
          <label class="field">
            <span class="field__label">Observações</span>
            <input class="input" name="notes" maxlength="${SG.store.LIMITS.notes}" placeholder="Opcional" />
          </label>
          <p class="form-error" hidden></p>
          <div class="modal__actions">
            <button type="button" class="btn btn--ghost" data-close>Cancelar</button>
            <button type="submit" class="btn btn--primary">${icon('check')} Agendar</button>
          </div>
        </form>`,
      onMount(root, close) {
        const form = $('#new-appt', root);
        const errorEl = root.querySelector('.form-error');
        attachPhoneMask(form.clientPhone);

        const fillTimes = () => {
          const svc = SG.store.getService(form.serviceId.value);
          const slots = form.date.value && svc ? SG.availability.getAvailableSlots(form.date.value, svc.duration, { ignoreAdvance: true }) : [];
          form.time.innerHTML = slots.length
            ? slots.map((t) => `<option value="${t}">${t}</option>`).join('')
            : '<option value="">Sem horários livres</option>';
        };
        fillTimes();
        form.serviceId.addEventListener('change', fillTimes);
        form.date.addEventListener('change', fillTimes);
        form.clientName.addEventListener('change', () => {
          const c = clients.find((x) => x.name === form.clientName.value);
          if (c && !form.clientPhone.value) form.clientPhone.value = c.phone;
        });

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const data = formToObject(form);
          if (!data.time) {
            errorEl.hidden = false;
            errorEl.textContent = 'Escolha um horário disponível.';
            return;
          }
          try {
            const appt = SG.store.createAppointment({ ...data, source: 'balcao' });
            close();
            st.date = appt.date;
            SG.ui.toast(`Agendado: ${appt.clientName} às ${appt.time}.`);
          } catch (err) {
            errorEl.hidden = false;
            errorEl.textContent = err.message;
          }
        });
      },
    });
  }

  /* ---------- Visões ---------- */
  function apptRow(a) {
    const past = isPast(a.date, endTime(a));
    return html`
      <article class="agenda-row status-${a.status} ${a.status === 'confirmed' && past ? 'is-overdue' : ''}">
        <button type="button" class="agenda-row__main" data-open="${a.id}">
          <span class="agenda-row__time"><strong>${a.time}</strong><small>${endTime(a)}</small></span>
          <span class="agenda-row__info">
            <strong>${a.clientName}</strong>
            <small>${a.serviceName} · ${money(a.price)}${a.notes ? ' · com observação' : ''}</small>
          </span>
          ${SG.ui.statusBadge(a.status)}
        </button>
        <div class="agenda-row__actions">${actionButtons(a, true)}</div>
      </article>`;
  }

  function dayView(list) {
    const schedule = SG.availability.getDaySchedule(st.date);
    const blocks = SG.store.getBlocks().filter((b) => b.date === st.date);
    const free = schedule ? SG.availability.getAvailableSlots(st.date, 30, { ignoreAdvance: true }).length : 0;
    const info = schedule
      ? html`<p class="muted small day-info">${icon('clock')} Expediente ${schedule.start}–${schedule.end}${schedule.breakStart ? ` · pausa ${schedule.breakStart}–${schedule.breakEnd}` : ''} · ${free} horário(s) de 30 min livres</p>`
      : html`<p class="notice">${icon('ban')} ${blocks.some((b) => b.allDay) ? `Dia bloqueado: ${blocks[0].reason || 'sem motivo informado'}` : 'Barbearia fechada neste dia.'}</p>`;
    const partialBlocks = blocks.filter((b) => !b.allDay);
    return html`
      ${info}
      ${partialBlocks.map((b) => html`<p class="notice notice--soft">${icon('ban')} Bloqueado ${b.start}–${b.end}${b.reason ? ` · ${b.reason}` : ''}</p>`)}
      ${list.length
        ? html`<div class="agenda-list">${list.map(apptRow)}</div>`
        : SG.ui.empty({ title: 'Nenhum agendamento', text: st.filter === 'all' ? 'A agenda deste dia está livre.' : 'Nada com esse status neste dia.' })}`;
  }

  function weekView(list) {
    const { from } = range();
    const days = Array.from({ length: 7 }, (_, i) => toISODate(addDays(parseISODate(from), i)));
    return html`
      <div class="week">
        ${days.map((iso) => {
          const items = list.filter((a) => a.date === iso);
          const d = parseISODate(iso);
          const open = !!SG.availability.getDaySchedule(iso);
          return html`
            <section class="week__day ${iso === todayISO() ? 'is-today' : ''} ${open ? '' : 'is-closed'}">
              <button type="button" class="week__head" data-day="${iso}">
                <span>${WEEKDAYS_SHORT[d.getDay()]} <strong>${d.getDate()}</strong></span>
                <span class="muted small">${open ? `${items.filter((a) => a.status !== 'cancelled').length} agend.` : 'fechado'}</span>
              </button>
              <div class="week__items">
                ${items.map(
                  (a) => html`
                    <button type="button" class="week__item status-${a.status}" data-open="${a.id}">
                      <strong>${a.time}</strong> <span>${a.clientName.split(' ')[0]}</span>
                      <small>${a.serviceName}</small>
                    </button>`
                )}
              </div>
            </section>`;
        })}
      </div>`;
  }

  function title() {
    if (st.mode === 'day') {
      const rel = relativeDayLabel(st.date);
      return `${rel ? `${rel}, ` : ''}${formatDateLong(st.date)}`;
    }
    const { from, to } = range();
    return `Semana de ${formatDateShort(from)} a ${formatDateShort(to)}`;
  }

  function render(el) {
    if (!st.date) st.date = todayISO();
    const all = SG.store.getAppointments(range());
    const list = st.filter === 'all' ? all : all.filter((a) => a.status === st.filter);

    el.innerHTML = html`
      <div class="admin-page">
        <header class="admin-head">
          <div>
            <h1 class="page-title">Agenda</h1>
            <p class="muted capitalize">${title()}</p>
          </div>
          <button type="button" class="btn btn--accent" data-new>${icon('plus')} Novo agendamento</button>
        </header>

        ${kpis(all)}

        <div class="toolbar">
          <div class="segmented" role="tablist">
            <button type="button" class="${st.mode === 'day' ? 'is-active' : ''}" data-mode="day">Dia</button>
            <button type="button" class="${st.mode === 'week' ? 'is-active' : ''}" data-mode="week">Semana</button>
          </div>
          <div class="date-nav">
            <button type="button" class="icon-btn" data-shift="-1" aria-label="Anterior">${icon('chevronLeft')}</button>
            <button type="button" class="btn btn--ghost btn--sm" data-today>Hoje</button>
            <button type="button" class="icon-btn" data-shift="1" aria-label="Próximo">${icon('chevronRight')}</button>
            <input type="date" class="input input--sm" value="${st.date}" data-pick aria-label="Escolher data" />
          </div>
          <div class="chips">
            ${FILTERS.map((f) => html`<button type="button" class="chip ${st.filter === f.key ? 'is-active' : ''}" data-filter="${f.key}">${f.label}</button>`)}
          </div>
        </div>

        ${st.mode === 'day' ? dayView(list) : weekView(list)}
      </div>`.value;

    bind(el);
  }

  function bind(el) {
    const rerender = () => render(el);
    $('[data-new]', el).addEventListener('click', openNewAppointment);
    el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode; rerender(); }));
    el.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.filter; rerender(); }));
    el.querySelectorAll('[data-shift]').forEach((b) =>
      b.addEventListener('click', () => {
        const step = st.mode === 'day' ? 1 : 7;
        st.date = toISODate(addDays(parseISODate(st.date), Number(b.dataset.shift) * step));
        rerender();
      })
    );
    $('[data-today]', el).addEventListener('click', () => { st.date = todayISO(); rerender(); });
    $('[data-pick]', el).addEventListener('change', (e) => { if (e.target.value) { st.date = e.target.value; rerender(); } });
    el.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { st.date = b.dataset.day; st.mode = 'day'; rerender(); }));
    el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => openDetails(b.dataset.open)));
    el.querySelectorAll('[data-action]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        runAction(b.dataset.id, b.dataset.action);
      })
    );
  }

  return { title: 'Agenda', render };
})();
