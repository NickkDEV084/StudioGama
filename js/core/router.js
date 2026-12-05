/**
 * Roteador por hash (#/rota?query) com dois layouts: cliente e painel.
 * Funciona abrindo o index.html direto do disco, sem servidor.
 */
window.SG = window.SG || {};

SG.router = (() => {
  const { $, parseQuery } = SG.utils;
  const routes = [];
  let current = null;

  const register = (path, viewName, options = {}) => routes.push({ path, viewName, ...options });

  function parseHash() {
    const hash = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = hash.split('?');
    return { path: path.replace(/\/+$/, '') || '/', query: parseQuery(qs) };
  }

  const navigate = (to) => {
    if (location.hash === `#${to}`) render();
    else location.hash = to;
  };

  function render({ keepScroll = false } = {}) {
    const { path, query } = parseHash();
    const route = routes.find((r) => r.path === path) || routes.find((r) => r.path === '/');
    const view = SG.views[route.viewName];
    const needsLogin = route.auth && !SG.auth.isLoggedIn();
    const scrollY = window.scrollY;

    const layoutName = needsLogin ? 'blank' : route.layout || 'client';
    const viewEl = SG.layouts[layoutName](route);
    // fresh = chegada por navegação (e não um re-render por mudança de dados).
    const ctx = { path, query, fresh: !keepScroll, navigate, refresh: () => render({ keepScroll: true }) };

    if (needsLogin) SG.views.adminLogin.render(viewEl, ctx);
    else view.render(viewEl, ctx);

    const routeChanged = !current || current.path !== path;
    current = { path, route };
    document.title = `${view.title && !needsLogin ? `${view.title} · ` : ''}${SG.store.getSettings().name}`;
    if (keepScroll) window.scrollTo(0, scrollY);
    else if (routeChanged) window.scrollTo(0, 0);
  }

  function start() {
    window.addEventListener('hashchange', () => render());
    // Re-renderiza quando os dados mudam (inclusive vindos de outra aba).
    let pending = false;
    SG.store.subscribe(() => {
      if (pending) return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        render({ keepScroll: true });
      });
    });
    render();
  }

  const currentPath = () => parseHash().path;

  return { register, start, navigate, render, currentPath };
})();

/** Sessão simples do painel (PIN), guardada só na aba atual. */
SG.auth = (() => {
  const KEY = 'studiogama:admin';
  return {
    isLoggedIn: () => sessionStorage.getItem(KEY) === '1',
    login(pin) {
      if (String(pin) === String(SG.store.getSettings().adminPin)) {
        sessionStorage.setItem(KEY, '1');
        return true;
      }
      return false;
    },
    logout: () => sessionStorage.removeItem(KEY),
  };
})();
