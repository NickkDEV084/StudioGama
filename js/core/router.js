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

    if (needsLogin) {
      SG.ui.closeModals(); // não deixa dados do painel abertos sobre a tela do PIN
      SG.views.adminLogin.render(viewEl, ctx);
    } else view.render(viewEl, ctx);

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

/**
 * Acesso ao painel por PIN, guardado só na aba atual.
 * Dificulta o uso indevido do aparelho, mas não substitui um login em servidor:
 * quem abre as ferramentas do navegador ainda alcança os dados locais.
 */
SG.auth = (() => {
  const KEY = 'studiogama:admin';
  const ATTEMPTS_KEY = 'studiogama:pin-tentativas';
  const IDLE_MS = 30 * 60 * 1000; // sai do painel após 30 min sem uso
  const FREE_ATTEMPTS = 5; // erros permitidos antes da primeira espera
  const FIRST_WAIT_MS = 30 * 1000;
  const MAX_WAIT_MS = 5 * 60 * 1000;

  const read = (storage, key) => {
    try {
      return JSON.parse(storage.getItem(key));
    } catch (e) {
      return null;
    }
  };
  const write = (storage, key, value) => {
    try {
      storage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('Não foi possível salvar o acesso ao painel', e);
    }
  };

  /* ---------- PIN e limite de tentativas ---------- */
  /** Milissegundos que faltam para aceitar um novo PIN (0 = liberado). */
  function waitMs() {
    const { until = 0 } = read(localStorage, ATTEMPTS_KEY) || {};
    const left = until - Date.now();
    // Acima do máximo só acontece se o relógio do aparelho mudou.
    return left > 0 && left <= MAX_WAIT_MS ? left : 0;
  }

  /** Confere o PIN e devolve { ok, message }. Erros seguidos geram espera crescente. */
  function checkPin(pin) {
    if (!pin) return { ok: false, message: 'Digite o PIN.' };
    const blocked = waitMs();
    if (blocked) return { ok: false, message: `Muitas tentativas. Aguarde ${Math.ceil(blocked / 1000)} s.` };
    if (String(pin) === String(SG.store.getSettings().adminPin)) {
      localStorage.removeItem(ATTEMPTS_KEY);
      return { ok: true };
    }
    const count = ((read(localStorage, ATTEMPTS_KEY) || {}).count || 0) + 1;
    const extra = count - FREE_ATTEMPTS;
    const wait = extra >= 0 ? Math.min(FIRST_WAIT_MS * 2 ** extra, MAX_WAIT_MS) : 0;
    write(localStorage, ATTEMPTS_KEY, { count, until: wait ? Date.now() + wait : 0 });
    return { ok: false, message: wait ? `PIN incorreto. Aguarde ${wait / 1000} s para tentar de novo.` : 'PIN incorreto.' };
  }

  /* ---------- Sessão ---------- */
  // A sessão vale para o PIN em uso: trocar o PIN encerra as outras abas.
  const pinVersion = () => SG.store.getSettings().pinChangedAt || 0;
  const startSession = () => write(sessionStorage, KEY, { pinVersion: pinVersion(), last: Date.now() });

  function isLoggedIn() {
    const session = read(sessionStorage, KEY);
    return !!session && session.pinVersion === pinVersion() && Date.now() - session.last < IDLE_MS;
  }

  function login(pin) {
    const result = checkPin(pin);
    if (result.ok) startSession();
    return result;
  }
  const logout = () => sessionStorage.removeItem(KEY);

  function changePin(current, next) {
    const result = checkPin(current);
    if (result.ok) {
      SG.store.updateSettings({ adminPin: next, pinChangedAt: Date.now() });
      startSession();
    }
    return result;
  }

  /* ---------- Inatividade ---------- */
  /** Encerra a sessão vencida e, se o painel estiver na tela, volta ao PIN. */
  function expire() {
    if (!sessionStorage.getItem(KEY) || isLoggedIn()) return false;
    logout();
    if (SG.router.currentPath().startsWith('/admin')) {
      SG.router.render();
      SG.ui.toast('Painel bloqueado. Digite o PIN para continuar.', 'info');
    }
    return true;
  }

  function onActivity(e) {
    if (expire()) {
      // O toque que encontrou a sessão vencida não pode acionar nada.
      e.preventDefault();
      e.stopPropagation();
    } else if (isLoggedIn()) {
      startSession();
    }
  }

  ['pointerdown', 'keydown'].forEach((type) => document.addEventListener(type, onActivity, true));
  document.addEventListener('visibilitychange', expire);
  setInterval(expire, 15000);

  return { isLoggedIn, login, logout, changePin };
})();
