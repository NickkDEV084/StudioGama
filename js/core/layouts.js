/**
 * Layouts (casca das páginas). Cada função monta a estrutura em #app
 * e devolve o elemento onde a view deve ser renderizada.
 */
window.SG = window.SG || {};

SG.layouts = (() => {
  const { html, $, whatsappLink } = SG.utils;
  const icon = SG.icon;
  const app = () => $('#app');

  const brand = (settings, href = '#/') => html`
    <a class="brand" href="${href}">
      <span class="brand__mark" aria-hidden="true">G<sup>®</sup></span>
      <span class="brand__name">${settings.name}</span>
    </a>`;

  const isActive = (path) => (SG.router.currentPath() === path ? 'is-active' : '');

  /* ---------- Cliente ---------- */
  function client() {
    const s = SG.store.getSettings();
    const nav = [
      { path: '/', label: 'Início', icon: 'home' },
      { path: '/agendar', label: 'Agendar', icon: 'calendar' },
      { path: '/meus-agendamentos', label: 'Meus horários', icon: 'list' },
    ];
    app().innerHTML = html`
      <div class="layout-client">
        <header class="site-header">
          <div class="container site-header__inner">
            ${brand(s)}
            <nav class="site-nav" aria-label="Principal">
              ${nav.map((n) => html`<a class="site-nav__link ${isActive(n.path)}" href="#${n.path}">${n.label}</a>`)}
            </nav>
            <a class="btn btn--accent btn--sm site-header__cta" href="#/agendar">${icon('calendar')} Agendar</a>
          </div>
        </header>
        <main id="view" class="site-main"></main>
        <footer class="site-footer">
          <div class="container site-footer__inner">
            <div>
              ${brand(s)}
              <p class="site-footer__tagline">${s.tagline}</p>
            </div>
            <ul class="site-footer__list">
              ${s.address ? html`<li>${icon('pin')} ${s.address}</li>` : ''}
              ${s.phone ? html`<li>${icon('phone')} ${s.phone}</li>` : ''}
              ${s.whatsapp ? html`<li><a href="${whatsappLink(s.whatsapp)}" target="_blank" rel="noopener">${icon('whatsapp')} WhatsApp ${s.whatsapp}</a></li>` : ''}
              ${s.instagram ? html`<li><a href="https://instagram.com/${s.instagram}" target="_blank" rel="noopener">${icon('instagram')} @${s.instagram}</a></li>` : ''}
            </ul>
            <a class="site-footer__admin" href="#/admin">${icon('lock')} Área do barbeiro</a>
          </div>
        </footer>
        <nav class="tabbar" aria-label="Navegação rápida">
          ${nav.map((n) => html`<a class="tabbar__item ${isActive(n.path)}" href="#${n.path}">${icon(n.icon)}<span>${n.label}</span></a>`)}
        </nav>
      </div>`.value;
    return $('#view');
  }

  /* ---------- Painel ---------- */
  const ADMIN_NAV = [
    { path: '/admin', label: 'Agenda', icon: 'calendar' },
    { path: '/admin/clientes', label: 'Clientes', icon: 'users' },
    { path: '/admin/servicos', label: 'Serviços', icon: 'scissors' },
    { path: '/admin/horarios', label: 'Horários', icon: 'clock' },
    { path: '/admin/barbearia', label: 'Barbearia', icon: 'store' },
  ];

  function admin() {
    const s = SG.store.getSettings();
    app().innerHTML = html`
      <div class="layout-admin">
        <aside class="sidebar">
          ${brand(s, '#/admin')}
          <span class="sidebar__tag">Painel do barbeiro</span>
          <nav class="sidebar__nav" aria-label="Painel">
            ${ADMIN_NAV.map((n) => html`<a class="sidebar__link ${isActive(n.path)}" href="#${n.path}">${icon(n.icon)}<span>${n.label}</span></a>`)}
          </nav>
          <div class="sidebar__footer">
            <a class="sidebar__link" href="#/" target="_blank" rel="noopener">${icon('external')}<span>Ver página do cliente</span></a>
            <button type="button" class="sidebar__link" data-logout>${icon('logout')}<span>Sair</span></button>
          </div>
        </aside>
        <header class="admin-topbar">
          ${brand(s, '#/admin')}
          <div class="admin-topbar__actions">
            <a class="icon-btn" href="#/" target="_blank" rel="noopener" aria-label="Ver página do cliente">${icon('external')}</a>
            <button type="button" class="icon-btn" data-logout aria-label="Sair">${icon('logout')}</button>
          </div>
        </header>
        <main id="view" class="admin-main"></main>
        <nav class="tabbar tabbar--admin" aria-label="Painel">
          ${ADMIN_NAV.map((n) => html`<a class="tabbar__item ${isActive(n.path)}" href="#${n.path}">${icon(n.icon)}<span>${n.label}</span></a>`)}
        </nav>
      </div>`.value;

    app()
      .querySelectorAll('[data-logout]')
      .forEach((b) =>
        b.addEventListener('click', () => {
          SG.auth.logout();
          SG.ui.toast('Você saiu do painel.', 'info');
          SG.router.navigate('/admin');
        })
      );
    return $('#view');
  }

  /* ---------- Em branco (login) ---------- */
  function blank() {
    app().innerHTML = '<main id="view" class="layout-blank"></main>';
    return $('#view');
  }

  return { client, admin, blank };
})();
