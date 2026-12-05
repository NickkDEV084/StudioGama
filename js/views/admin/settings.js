/**
 * Barbearia: informações públicas (nome, endereço, contato, redes),
 * segurança do painel (PIN) e utilitários de dados.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminSettings = (() => {
  const { html, formToObject, attachPhoneMask, formatPhone, $ } = SG.utils;
  const icon = SG.icon;

  const field = (name, label, value, attrs = '', hint = '') => html`
    <label class="field">
      <span class="field__label">${label}</span>
      <input class="input" name="${name}" value="${value}" ${SG.utils.raw(attrs)} />
      ${hint ? html`<span class="field__hint">${hint}</span>` : ''}
    </label>`;

  function render(el) {
    const s = SG.store.getSettings();
    el.innerHTML = html`
      <div class="admin-page">
        <header class="admin-head">
          <div>
            <h1 class="page-title">Barbearia</h1>
            <p class="muted">Informações exibidas na página do cliente.</p>
          </div>
          <a class="btn btn--ghost" href="#/" target="_blank" rel="noopener">${icon('external')} Ver página</a>
        </header>

        <div class="stack">
          <form class="card" id="info-form" novalidate>
            <h2 class="card__title">${icon('store')} Informações básicas</h2>
            <div class="form-grid">
              ${field('name', 'Nome da barbearia', s.name, 'required')}
              ${field('tagline', 'Slogan', s.tagline)}
            </div>
            <label class="field">
              <span class="field__label">Sobre</span>
              <textarea class="input" name="about" rows="3">${s.about}</textarea>
            </label>
            ${field('address', 'Endereço', s.address, '', 'Usado também no link do mapa.')}

            <h2 class="card__title mt">${icon('phone')} Contato e redes sociais</h2>
            <div class="form-grid">
              ${field('phone', 'Telefone', s.phone, 'type="tel" inputmode="tel" data-phone')}
              ${field('whatsapp', 'WhatsApp', s.whatsapp, 'type="tel" inputmode="tel" data-phone', 'Recebe as mensagens de confirmação dos clientes.')}
              ${field('email', 'E-mail', s.email, 'type="email"')}
              ${field('instagram', 'Instagram', s.instagram, 'placeholder="usuario (sem @)"')}
              ${field('facebook', 'Facebook', s.facebook, 'placeholder="nome da página"')}
            </div>
            <div class="card__actions"><button class="btn btn--primary" type="submit">${icon('check')} Salvar informações</button></div>
          </form>

          <form class="card" id="pin-form" novalidate>
            <h2 class="card__title">${icon('lock')} Acesso ao painel</h2>
            <div class="form-grid">
              ${field('current', 'PIN atual', '', 'type="password" inputmode="numeric" autocomplete="current-password"')}
              ${field('next', 'Novo PIN', '', 'type="password" inputmode="numeric" autocomplete="new-password" minlength="4" maxlength="8"', '4 a 8 dígitos.')}
            </div>
            <div class="card__actions"><button class="btn btn--primary" type="submit">Alterar PIN</button></div>
          </form>

          <section class="card">
            <h2 class="card__title">${icon('download')} Dados</h2>
            <p class="muted small">Os dados ficam salvos neste navegador (localStorage). Exporte um backup ou restaure os dados de demonstração.</p>
            <div class="card__actions card__actions--start">
              <button type="button" class="btn btn--ghost" data-export>${icon('download')} Exportar backup (JSON)</button>
              <button type="button" class="btn btn--danger-ghost" data-reset>${icon('rotate')} Restaurar dados de demonstração</button>
            </div>
          </section>
        </div>
      </div>`.value;
    bind(el);
  }

  function bind(el) {
    const info = $('#info-form', el);
    info.querySelectorAll('[data-phone]').forEach(attachPhoneMask);
    info.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = formToObject(info);
      if (!data.name) return SG.ui.toast('O nome da barbearia é obrigatório.', 'error');
      data.instagram = data.instagram.replace(/^@/, '');
      data.phone = formatPhone(data.phone);
      data.whatsapp = formatPhone(data.whatsapp);
      SG.store.updateSettings(data);
      SG.ui.toast('Informações atualizadas.');
    });

    const pin = $('#pin-form', el);
    pin.addEventListener('submit', (e) => {
      e.preventDefault();
      const { current, next } = formToObject(pin);
      if (current !== String(SG.store.getSettings().adminPin)) return SG.ui.toast('PIN atual incorreto.', 'error');
      if (!/^\d{4,8}$/.test(next)) return SG.ui.toast('O novo PIN deve ter de 4 a 8 números.', 'error');
      SG.store.updateSettings({ adminPin: next });
      SG.ui.toast('PIN alterado.');
    });

    $('[data-export]', el).addEventListener('click', () => {
      const blob = new Blob([SG.store.exportData()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `studiogama-backup-${SG.utils.todayISO()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });

    $('[data-reset]', el).addEventListener('click', async () => {
      const ok = await SG.ui.confirm({
        title: 'Restaurar dados de demonstração?',
        message: 'Todos os serviços, agendamentos, horários e configurações atuais serão substituídos pelos dados de exemplo. O PIN volta para 1234.',
        confirmLabel: 'Restaurar',
        danger: true,
      });
      if (ok) {
        SG.store.reset();
        SG.ui.toast('Dados de demonstração restaurados.');
      }
    });
  }

  return { title: 'Barbearia', render };
})();
