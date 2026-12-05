/**
 * Clientes: lista derivada do histórico de agendamentos, com busca,
 * métricas básicas e histórico individual.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminClients = (() => {
  const { html, money, formatDateFull, formatDateShort, initials, whatsappLink, digits, $ } = SG.utils;
  const icon = SG.icon;
  const st = { query: '', sort: 'recent' };

  const SORTS = {
    recent: { label: 'Mais recentes', fn: (a, b) => (b.lastVisit || '').localeCompare(a.lastVisit || '') },
    visits: { label: 'Mais visitas', fn: (a, b) => b.visits - a.visits },
    spent: { label: 'Maior gasto', fn: (a, b) => b.spent - a.spent },
    name: { label: 'Nome (A–Z)', fn: (a, b) => a.name.localeCompare(b.name) },
  };

  function openHistory(client) {
    const history = [...client.appointments].reverse();
    SG.ui.modal({
      title: client.name,
      size: 'lg',
      content: html`
        <div class="client-detail">
          <div class="client-detail__stats">
            <div><span class="muted small">Visitas</span><strong>${client.visits}</strong></div>
            <div><span class="muted small">Total gasto</span><strong>${money(client.spent)}</strong></div>
            <div><span class="muted small">Cancelamentos</span><strong>${client.cancelled}</strong></div>
            <div><span class="muted small">Cliente desde</span><strong>${formatDateFull(client.firstSeen)}</strong></div>
          </div>
          <div class="client-detail__contact">
            <span>${icon('phone')} ${client.phone}</span>
            <a class="btn btn--whatsapp btn--sm" href="${whatsappLink(client.phone, `Olá, ${client.name.split(' ')[0]}!`)}" target="_blank" rel="noopener">${icon('whatsapp')} WhatsApp</a>
          </div>
          <h3 class="section__subtitle">Histórico</h3>
          <ul class="history">
            ${history.map(
              (a) => html`
                <li class="history__item">
                  <span class="history__date">${formatDateShort(a.date)} <small>${a.time}</small></span>
                  <span class="history__svc">${a.serviceName}${a.notes ? html`<small class="muted"> · ${a.notes}</small>` : ''}</span>
                  <span class="history__price">${money(a.price)}</span>
                  ${SG.ui.statusBadge(a.status)}
                </li>`
            )}
          </ul>
        </div>`,
    });
  }

  function render(el) {
    const all = SG.store.getClients();
    const q = st.query.toLowerCase();
    const qDigits = digits(st.query);
    const list = all
      .filter((c) => !q || c.name.toLowerCase().includes(q) || (qDigits && c.key.includes(qDigits)))
      .sort(SORTS[st.sort].fn);
    const totalSpent = all.reduce((s, c) => s + c.spent, 0);
    const returning = all.filter((c) => c.visits > 1).length;

    el.innerHTML = html`
      <div class="admin-page">
        <header class="admin-head">
          <div>
            <h1 class="page-title">Clientes</h1>
            <p class="muted">${all.length} clientes · ${returning} recorrentes · ${money(totalSpent)} em atendimentos concluídos</p>
          </div>
        </header>
        <div class="toolbar">
          <label class="search">
            ${icon('search')}
            <input class="input" type="search" placeholder="Buscar por nome ou telefone" value="${st.query}" data-search />
          </label>
          <select class="input input--sm" data-sort aria-label="Ordenar">
            ${Object.entries(SORTS).map(([k, s]) => html`<option value="${k}" ${st.sort === k ? 'selected' : ''}>${s.label}</option>`)}
          </select>
        </div>
        <div id="client-list">
          ${list.length
            ? html`
                <div class="table-wrap">
                  <table class="table">
                    <thead>
                      <tr><th>Cliente</th><th>Visitas</th><th>Total gasto</th><th>Última visita</th><th>Próximo horário</th></tr>
                    </thead>
                    <tbody>
                      ${list.map(
                        (c) => html`
                          <tr data-client="${c.key}" tabindex="0">
                            <td>
                              <div class="person">
                                <span class="avatar avatar--sm">${initials(c.name)}</span>
                                <span><strong>${c.name}</strong><small class="muted">${c.phone}</small></span>
                              </div>
                            </td>
                            <td data-label="Visitas">${c.visits}</td>
                            <td data-label="Total">${money(c.spent)}</td>
                            <td data-label="Última visita">${c.lastVisit ? formatDateFull(c.lastVisit) : '—'}</td>
                            <td data-label="Próximo">${c.nextAppointment ? html`<span class="badge badge--info">${formatDateShort(c.nextAppointment.date)} ${c.nextAppointment.time}</span>` : '—'}</td>
                          </tr>`
                      )}
                    </tbody>
                  </table>
                </div>`
            : SG.ui.empty({ iconName: 'users', title: 'Nenhum cliente encontrado', text: st.query ? 'Tente outro termo de busca.' : 'Os clientes aparecem aqui após o primeiro agendamento.' })}
        </div>
      </div>`.value;

    const search = $('[data-search]', el);
    search.addEventListener('input', () => {
      st.query = search.value;
      render(el);
      const input = $('[data-search]', el);
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    $('[data-sort]', el).addEventListener('change', (e) => {
      st.sort = e.target.value;
      render(el);
    });
    el.querySelectorAll('[data-client]').forEach((row) => {
      const open = () => openHistory(all.find((c) => c.key === row.dataset.client));
      row.addEventListener('click', open);
      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') open();
      });
    });
  }

  return { title: 'Clientes', render };
})();
