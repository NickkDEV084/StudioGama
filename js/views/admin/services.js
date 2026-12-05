/**
 * Serviços: adicionar, editar, ativar/desativar e remover.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminServices = (() => {
  const { html, money, duration, formToObject, $ } = SG.utils;
  const icon = SG.icon;
  const ICONS = [
    ['scissors', 'Tesoura'],
    ['beard', 'Barba'],
    ['razor', 'Navalha'],
    ['sparkle', 'Especial'],
  ];
  const DURATIONS = [15, 20, 30, 40, 45, 60, 75, 90, 120];

  function openForm(svc = null) {
    const isNew = !svc;
    const s = svc || { name: '', description: '', price: '', duration: 30, icon: 'scissors', active: true };
    SG.ui.modal({
      title: isNew ? 'Novo serviço' : 'Editar serviço',
      content: html`
        <form class="form" id="svc-form" novalidate>
          <label class="field">
            <span class="field__label">Nome</span>
            <input class="input" name="name" value="${s.name}" placeholder="Ex.: Corte degradê" required />
          </label>
          <label class="field">
            <span class="field__label">Descrição</span>
            <textarea class="input" name="description" rows="2" placeholder="O que está incluso">${s.description}</textarea>
          </label>
          <div class="form-row">
            <label class="field">
              <span class="field__label">Preço (R$)</span>
              <input class="input" name="price" type="number" min="0" step="0.01" inputmode="decimal" value="${s.price}" required />
            </label>
            <label class="field">
              <span class="field__label">Duração</span>
              <select class="input" name="duration">
                ${[...new Set([...DURATIONS, Number(s.duration)])].sort((a, b) => a - b).map(
                  (d) => html`<option value="${d}" ${Number(s.duration) === d ? 'selected' : ''}>${duration(d)}</option>`
                )}
              </select>
            </label>
          </div>
          <fieldset class="field">
            <legend class="field__label">Ícone</legend>
            <div class="icon-picker">
              ${ICONS.map(
                ([key, label]) => html`
                  <label class="icon-picker__opt" title="${label}">
                    <input type="radio" name="icon" value="${key}" ${s.icon === key ? 'checked' : ''} />
                    <span>${icon(key)}</span>
                  </label>`
              )}
            </div>
          </fieldset>
          <label class="switch">
            <input type="checkbox" name="active" ${s.active ? 'checked' : ''} />
            <span class="switch__track"></span>
            <span>Disponível para agendamento online</span>
          </label>
          <p class="form-error" hidden></p>
          <div class="modal__actions">
            <button type="button" class="btn btn--ghost" data-close>Cancelar</button>
            <button type="submit" class="btn btn--primary">${icon('check')} Salvar</button>
          </div>
        </form>`,
      onMount(root, close) {
        const form = $('#svc-form', root);
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const data = formToObject(form);
          const err = root.querySelector('.form-error');
          if (!data.name) {
            err.hidden = false;
            err.textContent = 'Informe o nome do serviço.';
            return;
          }
          if (data.price === '' || Number(data.price) < 0) {
            err.hidden = false;
            err.textContent = 'Informe um preço válido.';
            return;
          }
          SG.store.saveService({ ...data, id: svc && svc.id, active: form.active.checked });
          close();
          SG.ui.toast(isNew ? 'Serviço criado.' : 'Serviço atualizado.');
        });
      },
    });
  }

  function render(el) {
    const services = SG.store.getServices({ includeInactive: true });
    el.innerHTML = html`
      <div class="admin-page">
        <header class="admin-head">
          <div>
            <h1 class="page-title">Serviços</h1>
            <p class="muted">${services.filter((s) => s.active).length} ativos de ${services.length} · aparecem no catálogo e no agendamento online</p>
          </div>
          <button type="button" class="btn btn--accent" data-new>${icon('plus')} Novo serviço</button>
        </header>
        ${services.length
          ? html`
              <div class="svc-admin-list">
                ${services.map(
                  (s) => html`
                    <article class="svc-admin ${s.active ? '' : 'is-inactive'}">
                      <span class="service-card__icon">${icon(s.icon)}</span>
                      <div class="svc-admin__body">
                        <strong>${s.name}</strong>
                        <small class="muted">${s.description || 'Sem descrição'}</small>
                        <span class="svc-admin__meta"><span class="price">${money(s.price)}</span> · ${duration(s.duration)}</span>
                      </div>
                      <label class="switch" title="${s.active ? 'Ativo' : 'Inativo'}">
                        <input type="checkbox" data-toggle="${s.id}" ${s.active ? 'checked' : ''} aria-label="Ativo" />
                        <span class="switch__track"></span>
                      </label>
                      <div class="svc-admin__actions">
                        <button type="button" class="icon-btn" data-edit="${s.id}" aria-label="Editar">${icon('edit')}</button>
                        <button type="button" class="icon-btn btn--danger-ghost" data-delete="${s.id}" aria-label="Remover">${icon('trash')}</button>
                      </div>
                    </article>`
                )}
              </div>`
          : SG.ui.empty({ iconName: 'scissors', title: 'Nenhum serviço cadastrado', action: html`<button type="button" class="btn btn--primary" data-new>Criar primeiro serviço</button>` })}
      </div>`.value;

    el.querySelectorAll('[data-new]').forEach((b) => b.addEventListener('click', () => openForm()));
    el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openForm(SG.store.getService(b.dataset.edit))));
    el.querySelectorAll('[data-toggle]').forEach((b) =>
      b.addEventListener('change', () => {
        SG.store.toggleService(b.dataset.toggle);
        SG.ui.toast(b.checked ? 'Serviço ativado.' : 'Serviço ocultado do agendamento.', 'info');
      })
    );
    el.querySelectorAll('[data-delete]').forEach((b) =>
      b.addEventListener('click', async () => {
        const svc = SG.store.getService(b.dataset.delete);
        const ok = await SG.ui.confirm({
          title: `Remover "${svc.name}"?`,
          message: 'O serviço sai do catálogo. Agendamentos já feitos continuam no histórico. Se quiser só pausar, use o botão de ativo.',
          confirmLabel: 'Remover',
          danger: true,
        });
        if (ok) {
          SG.store.deleteService(svc.id);
          SG.ui.toast('Serviço removido.', 'info');
        }
      })
    );
  }

  return { title: 'Serviços', render };
})();
