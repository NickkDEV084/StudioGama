/**
 * Ponto de entrada: registra as rotas e inicia o roteador.
 */
(() => {
  const r = SG.router.register;

  // Área do cliente
  r('/', 'home');
  r('/agendar', 'booking');
  r('/meus-agendamentos', 'myBookings');

  // Painel administrativo (exige PIN)
  r('/admin', 'adminAgenda', { layout: 'admin', auth: true });
  r('/admin/clientes', 'adminClients', { layout: 'admin', auth: true });
  r('/admin/servicos', 'adminServices', { layout: 'admin', auth: true });
  r('/admin/horarios', 'adminHours', { layout: 'admin', auth: true });
  r('/admin/barbearia', 'adminSettings', { layout: 'admin', auth: true });

  // Toda falha ao salvar gera aviso, mesmo nas telas que não tratam o erro.
  SG.store.onSaveError((error) => SG.ui.toast(error.message, 'error'));

  SG.router.start();
})();
