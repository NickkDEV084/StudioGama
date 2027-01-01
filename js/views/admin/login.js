/**
 * Acesso ao painel por PIN (MVP sem backend; PIN padrão: 1234).
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.adminLogin = (() => {
  const { html, $ } = SG.utils;
  const icon = SG.icon;

  function render(el, ctx) {
    const s = SG.store.getSettings();
    el.innerHTML = html`
      <div class="login">
        <form class="login__card card" id="login-form" novalidate>
          <div class="login__icon">${icon('lock')}</div>
          <h1 class="login__title">Painel do barbeiro</h1>
          <p class="muted">${s.name} · digite seu PIN de acesso</p>
          <input class="input input--pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" maxlength="8" placeholder="••••" aria-label="PIN" />
          <button class="btn btn--primary btn--block" type="submit">Entrar</button>
          <p class="login__hint">Demonstração: PIN <strong>1234</strong></p>
          <a class="link-arrow" href="#/">${icon('arrowLeft')} Voltar para o site</a>
        </form>
      </div>`.value;

    const form = $('#login-form', el);
    form.pin.focus();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const result = SG.auth.login(form.pin.value);
      if (result.ok) {
        SG.ui.toast('Bem-vindo de volta!');
        ctx.refresh();
      } else {
        form.pin.value = '';
        form.classList.remove('shake');
        void form.offsetWidth; // reinicia a animação
        form.classList.add('shake');
        SG.ui.toast(result.message, 'error');
      }
    });
  }

  return { title: 'Entrar', render };
})();
