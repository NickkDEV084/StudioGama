/**
 * Horários: expediente semanal, regras de agendamento e bloqueios
 * (folgas, feriados, compromissos).
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminHours = (() => {
  const { html, WEEKDAYS, formatDateLong, todayISO, timeToMin, formToObject, $ } = SG.utils;
  const icon = SG.icon;
  const ORDER = [1, 2, 3, 4, 5, 6, 0];
  let showPast = false;

  function weekForm() {
    const hours = SG.store.getHours();
    return html`
      <form class="card" id="hours-form" novalidate>
        <h2 class="card__title">${icon('clock')} Expediente semanal</h2>
        <div class="hours-editor">
          ${ORDER.map((d) => {
            const h = hours[d];
            return html`
              <div class="hours-row ${h.open ? '' : 'is-closed'}" data-row="${d}">
                <label class="switch">
                  <input type="checkbox" name="open-${d}" ${h.open ? 'checked' : ''} />
                  <span class="switch__track"></span>
                  <span class="hours-row__day">${WEEKDAYS[d]}</span>
                </label>
                <div class="hours-row__fields">
                  <label><span>Abre</span><input class="input input--sm" type="time" name="start-${d}" value="${h.start}" step="900" /></label>
                  <label><span>Fecha</span><input class="input input--sm" type="time" name="end-${d}" value="${h.end}" step="900" /></label>
                  <label><span>Pausa</span><input class="input input--sm" type="time" name="breakStart-${d}" value="${h.breakStart}" step="900" /></label>
                  <label><span>até</span><input class="input input--sm" type="time" name="breakEnd-${d}" value="${h.breakEnd}" step="900" /></label>
                </div>
                <span class="hours-row__closed muted">Fechado</span>
              </div>`;
          })}
        </div>
        <p class="muted small">Deixe a pausa em branco se não houver intervalo.</p>
        <div class="card__actions"><button class="btn btn--primary" type="submit">${icon('check')} Salvar expediente</button></div>
      </form>`;
  }

  function rulesForm() {
    const s = SG.store.getSettings();
    const opt = (value, current, label) => html`<option value="${value}" ${Number(current) === value ? 'selected' : ''}>${label}</option>`;
    return html`
      <form class="card" id="rules-form" novalidate>
        <h2 class="card__title">${icon('settings')} Regras do agendamento online</h2>
        <div class="form-grid">
          <label class="field">
            <span class="field__label">Intervalo entre horários</span>
            <select class="input" name="slotInterval">${[15, 20, 30, 60].map((v) => opt(v, s.slotInterval, `${v} min`))}</select>
          </label>
          <label class="field">
            <span class="field__label">Agendar com até</span>
            <select class="input" name="bookingWindowDays">${[7, 14, 21, 30, 60].map((v) => opt(v, s.bookingWindowDays, `${v} dias de antecedência`))}</select>
          </label>
          <label class="field">
            <span class="field__label">Antecedência mínima (mesmo dia)</span>
            <select class="input" name="minAdvanceMinutes">${[0, 15, 30, 60, 120].map((v) => opt(v, s.minAdvanceMinutes, v ? `${v} min` : 'Sem mínimo'))}</select>
          </label>
          <label class="field">
            <span class="field__label">Cliente pode cancelar até</span>
            <select class="input" name="cancelMinHours">${[0, 1, 2, 4, 12, 24].map((v) => opt(v, s.cancelMinHours, v ? `${v}h antes` : 'A qualquer momento'))}</select>
          </label>
        </div>
        <div class="card__actions"><button class="btn btn--primary" type="submit">${icon('check')} Salvar regras</button></div>
      </form>`;
  }

  function blocksCard() {
    const today = todayISO();
    const all = SG.store.getBlocks();
    const list = showPast ? all : all.filter((b) => b.date >= today);
    const hiddenCount = all.length - list.length;
    return html`
      <section class="card">
        <h2 class="card__title">${icon('ban')} Bloqueios e folgas</h2>
        <p class="muted small">Bloqueie um dia inteiro (feriado, folga) ou um intervalo específico. Horários bloqueados não aparecem para o cliente.</p>
        <form class="block-form" id="block-form" novalidate>
          <label class="field">
            <span class="field__label">Data</span>
            <input class="input" type="date" name="date" min="${today}" value="${today}" required />
          </label>
          <label class="switch block-form__allday">
            <input type="checkbox" name="allDay" checked />
            <span class="switch__track"></span>
            <span>Dia inteiro</span>
          </label>
          <label class="field block-form__time" hidden>
            <span class="field__label">Das</span>
            <input class="input" type="time" name="start" value="12:00" step="900" />
          </label>
          <label class="field block-form__time" hidden>
            <span class="field__label">Até</span>
            <input class="input" type="time" name="end" value="14:00" step="900" />
          </label>
          <label class="field block-form__reason">
            <span class="field__label">Motivo</span>
            <input class="input" name="reason" placeholder="Ex.: Feriado, consulta médica" />
          </label>
          <button class="btn btn--primary" type="submit">${icon('plus')} Bloquear</button>
        </form>
        ${list.length
          ? html`
              <ul class="block-list">
                ${list.map(
                  (b) => html`
                    <li class="block-item ${b.date < today ? 'is-past' : ''}">
                      <div>
                        <strong class="capitalize">${formatDateLong(b.date)}</strong>
                        <small class="muted">${b.allDay ? 'Dia inteiro' : `${b.start} – ${b.end}`}${b.reason ? ` · ${b.reason}` : ''}</small>
                      </div>
                      <button type="button" class="icon-btn btn--danger-ghost" data-remove-block="${b.id}" aria-label="Remover bloqueio">${icon('trash')}</button>
                    </li>`
                )}
              </ul>`
          : html`<p class="muted small empty-inline">Nenhum bloqueio futuro.</p>`}
        ${hiddenCount ? html`<button type="button" class="link-btn" data-toggle-past>Mostrar ${hiddenCount} bloqueio(s) passado(s)</button>` : ''}
        ${showPast && all.some((b) => b.date < today) ? html`<button type="button" class="link-btn" data-toggle-past>Ocultar passados</button>` : ''}
      </section>`;
  }

  function validateDay(d, h) {
    if (!h.open) return null;
    const label = WEEKDAYS[d];
    if (!h.start || !h.end || timeToMin(h.start) >= timeToMin(h.end)) return `${label}: o horário de fechamento deve ser depois da abertura.`;
    if (Boolean(h.breakStart) !== Boolean(h.breakEnd)) return `${label}: preencha início e fim da pausa (ou deixe ambos em branco).`;
    if (h.breakStart) {
      const bs = timeToMin(h.breakStart);
      const be = timeToMin(h.breakEnd);
      if (bs >= be || bs < timeToMin(h.start) || be > timeToMin(h.end)) return `${label}: a pausa precisa estar dentro do expediente.`;
    }
    return null;
  }

  function render(el) {
    el.innerHTML = html`
      <div class="admin-page">
        <header class="admin-head">
          <div>
            <h1 class="page-title">Horários</h1>
            <p class="muted">Defina quando a barbearia atende e bloqueie períodos específicos.</p>
          </div>
        </header>
        <div class="stack">
          ${weekForm()}
          ${blocksCard()}
          ${rulesForm()}
        </div>
      </div>`.value;
    bind(el);
  }

  function bind(el) {
    const hoursForm = $('#hours-form', el);
    hoursForm.querySelectorAll('[name^="open-"]').forEach((cb) =>
      cb.addEventListener('change', () => cb.closest('.hours-row').classList.toggle('is-closed', !cb.checked))
    );
    hoursForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = hoursForm.elements;
      const hours = {};
      for (const d of ORDER) {
        hours[d] = {
          open: f[`open-${d}`].checked,
          start: f[`start-${d}`].value,
          end: f[`end-${d}`].value,
          breakStart: f[`breakStart-${d}`].value,
          breakEnd: f[`breakEnd-${d}`].value,
        };
        const error = validateDay(d, hours[d]);
        if (error) {
          SG.ui.toast(error, 'error');
          return;
        }
      }
      SG.store.setHours(hours);
      SG.ui.toast('Expediente atualizado.');
    });

    const rulesForm = $('#rules-form', el);
    rulesForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = formToObject(rulesForm);
      Object.keys(data).forEach((k) => (data[k] = Number(data[k])));
      SG.store.updateSettings(data);
      SG.ui.toast('Regras salvas.');
    });

    const blockForm = $('#block-form', el);
    const timeFields = blockForm.querySelectorAll('.block-form__time');
    blockForm.allDay.addEventListener('change', () => timeFields.forEach((f) => (f.hidden = blockForm.allDay.checked)));
    blockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = formToObject(blockForm);
      const allDay = blockForm.allDay.checked;
      if (!data.date) return SG.ui.toast('Escolha uma data.', 'error');
      if (!allDay && (!data.start || !data.end || timeToMin(data.start) >= timeToMin(data.end))) {
        return SG.ui.toast('O horário final deve ser depois do inicial.', 'error');
      }
      // Avisa sobre agendamentos que caem no período bloqueado.
      const conflicts = SG.store.getAppointments({ date: data.date, status: 'confirmed' }).filter((a) => {
        if (allDay) return true;
        const s = timeToMin(a.time);
        return s < timeToMin(data.end) && s + a.duration > timeToMin(data.start);
      });
      if (conflicts.length) {
        const ok = await SG.ui.confirm({
          title: 'Existem agendamentos nesse período',
          message: `${conflicts.length} agendamento(s) confirmado(s): ${conflicts.map((a) => `${a.time} ${a.clientName}`).join(', ')}. O bloqueio não cancela esses horários — avise os clientes pela agenda.`,
          confirmLabel: 'Bloquear mesmo assim',
        });
        if (!ok) return;
      }
      SG.store.addBlock({ date: data.date, allDay, start: allDay ? '' : data.start, end: allDay ? '' : data.end, reason: data.reason });
      SG.ui.toast('Período bloqueado.');
    });

    el.querySelectorAll('[data-remove-block]').forEach((b) =>
      b.addEventListener('click', () => {
        SG.store.removeBlock(b.dataset.removeBlock);
        SG.ui.toast('Bloqueio removido.', 'info');
      })
    );
    el.querySelectorAll('[data-toggle-past]').forEach((b) =>
      b.addEventListener('click', () => {
        showPast = !showPast;
        render(el);
      })
    );
  }

  return { title: 'Horários', render };
})();
