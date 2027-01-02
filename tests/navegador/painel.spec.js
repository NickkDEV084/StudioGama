const fs = require('fs');
const { test, expect, HOJE, AMANHA, aviso, janela, irPara, dia, horario, agendar, digitarPin, entrarNoPainel } = require('./apoio');

test.describe('Acesso ao painel', () => {
  test('todas as telas do painel pedem o PIN', async ({ site }) => {
    for (const rota of ['/admin', '/admin/clientes', '/admin/servicos', '/admin/horarios', '/admin/barbearia']) {
      await irPara(site, rota);
      await expect(site.getByLabel('PIN', { exact: true })).toBeVisible();
      await expect(site.locator('.layout-admin')).toHaveCount(0);
    }
  });

  test('PIN errado é recusado, o certo entra e Sair volta a pedir o PIN', async ({ site }) => {
    await irPara(site, '/admin');
    await digitarPin(site, '9999');
    await aviso(site, 'PIN incorreto.');
    await digitarPin(site, '1234');
    await expect(site.getByRole('heading', { name: 'Agenda', exact: true })).toBeVisible();
    await site.locator('[data-logout]:visible').click();
    await expect(site.getByLabel('PIN', { exact: true })).toBeVisible();
  });

  test('cinco PINs errados travam o acesso por 30 segundos', async ({ site }) => {
    await irPara(site, '/admin');
    for (let i = 0; i < 5; i++) await digitarPin(site, '9999');
    await aviso(site, 'Aguarde 30 s');
    await digitarPin(site, '1234');
    await aviso(site, 'Muitas tentativas');
    await expect(site.locator('.layout-admin')).toHaveCount(0);
    await site.clock.fastForward('00:31');
    await digitarPin(site, '1234');
    await expect(site.locator('.layout-admin')).toBeVisible();
  });

  test('o painel se fecha depois de 30 minutos sem uso', async ({ site }) => {
    await entrarNoPainel(site);
    await site.clock.fastForward('31:00');
    await expect(site.getByLabel('PIN', { exact: true })).toBeVisible();
  });
});

test.describe('Agenda', () => {
  test('a reserva do cliente aparece e pode ser concluída, reaberta e cancelada', async ({ site }) => {
    await agendar(site, { data: HOJE, hora: '10:00' });
    await entrarNoPainel(site);
    const linha = site.locator('.agenda-row');
    await expect(linha).toContainText('Maria Teste');
    await expect(linha).toContainText('Confirmado');

    await linha.getByTitle('Marcar como concluído').click();
    await expect(linha).toContainText('Concluído');
    await expect(site.locator('.kpi').filter({ hasText: 'Faturado' }).locator('.kpi__value')).toContainText('45');

    await linha.getByTitle('Voltar para confirmado').click();
    await expect(linha).toContainText('Confirmado');

    await linha.getByTitle('Cancelar').click();
    await janela(site).getByRole('button', { name: 'Cancelar agendamento' }).click();
    await expect(linha).toContainText('Cancelado');
  });

  test('o barbeiro marca um horário no balcão e ele some para o cliente', async ({ site }) => {
    await entrarNoPainel(site);
    await site.getByRole('button', { name: 'Novo agendamento' }).click();
    const form = janela(site);
    await form.getByLabel('Data').fill(AMANHA);
    await form.getByLabel('Horário').selectOption('11:00');
    await form.getByLabel('Nome do cliente').fill('Carlos Balcão');
    await form.getByLabel('Telefone / WhatsApp').fill('81999990003');
    await form.getByRole('button', { name: 'Agendar' }).click();
    await aviso(site, 'Agendado: Carlos Balcão às 11:00.');
    await expect(janela(site)).toHaveCount(0);

    await irPara(site, '/agendar?servico=svc-corte');
    await dia(site, AMANHA).click();
    await expect(horario(site, '10:30')).toBeVisible();
    await expect(horario(site, '11:00')).toHaveCount(0);
  });

  test('filtros, visão da semana e troca de dia', async ({ site }) => {
    await agendar(site);
    await entrarNoPainel(site);
    await expect(site.getByText('Nenhum agendamento')).toBeVisible();
    await site.getByRole('button', { name: 'Próximo' }).click();
    await expect(site.locator('.agenda-row')).toHaveCount(1);
    await site.getByRole('button', { name: 'Concluídos' }).click();
    await expect(site.locator('.agenda-row')).toHaveCount(0);
    await site.getByRole('button', { name: 'Todos' }).click();
    await site.getByRole('button', { name: 'Semana' }).click();
    await expect(site.locator('.week__day')).toHaveCount(7);
    await expect(site.locator('.week__item')).toContainText('Maria');
  });
});

test('Clientes: busca por nome e mostra o histórico', async ({ site }) => {
  await agendar(site, { nome: 'Maria Teste' });
  await agendar(site, { nome: 'João Silva', telefone: '81999990002', hora: '11:00' });
  await entrarNoPainel(site, '/admin/clientes');
  await expect(site.locator('[data-client]')).toHaveCount(2);
  await site.getByPlaceholder('Buscar por nome ou telefone').fill('joão');
  await expect(site.locator('[data-client]')).toHaveCount(1);
  await site.locator('[data-client]').click();
  await expect(janela(site)).toContainText('João Silva');
  await expect(janela(site).locator('.history__item')).toHaveCount(1);
});

test('Serviços: cria, edita, esconde e remove, e o cliente vê a mudança', async ({ site }) => {
  await entrarNoPainel(site, '/admin/servicos');
  await site.getByRole('button', { name: 'Novo serviço' }).click();
  await janela(site).getByRole('button', { name: 'Salvar' }).click();
  await expect(janela(site).locator('.form-error')).toHaveText('Informe o nome do serviço.');
  await janela(site).getByLabel('Nome').fill('Hidratação');
  await janela(site).getByLabel('Preço').fill('55');
  await janela(site).getByRole('button', { name: 'Salvar' }).click();
  await aviso(site, 'Serviço criado.');

  const servico = site.locator('.svc-admin').filter({ hasText: 'Hidratação' });
  await expect(janela(site)).toHaveCount(0);
  await servico.getByRole('button', { name: 'Editar' }).click();
  await janela(site).getByLabel('Preço').fill('60');
  await janela(site).getByRole('button', { name: 'Salvar' }).click();
  await expect(janela(site)).toHaveCount(0);

  const noCatalogo = site.locator('.service-card').filter({ hasText: 'Hidratação' });
  await irPara(site, '/');
  await expect(noCatalogo).toContainText('60');

  await irPara(site, '/admin/servicos');
  await servico.locator('.switch').click();
  await aviso(site, 'Serviço ocultado do agendamento.');
  await irPara(site, '/');
  await expect(site.locator('.service-card')).toHaveCount(6);
  await expect(noCatalogo).toHaveCount(0);

  await irPara(site, '/admin/servicos');
  await servico.getByRole('button', { name: 'Remover' }).click();
  await janela(site).getByRole('button', { name: 'Remover' }).click();
  await expect(servico).toHaveCount(0);
});

test.describe('Horários', () => {
  test('fechar um dia da semana impede o agendamento nele', async ({ site }) => {
    await entrarNoPainel(site, '/admin/horarios');
    await site.locator('[data-row="3"] .switch').click(); // quarta-feira
    await site.getByRole('button', { name: 'Salvar expediente' }).click();
    await aviso(site, 'Expediente atualizado.');
    await irPara(site, '/agendar?servico=svc-corte');
    await expect(dia(site, AMANHA)).toBeDisabled();
    await expect(dia(site, HOJE)).toBeEnabled();
  });

  test('bloquear um dia com reserva avisa antes, e remover libera o dia', async ({ site }) => {
    await agendar(site);
    await entrarNoPainel(site, '/admin/horarios');
    await site.locator('#block-form [name="date"]').fill(AMANHA);
    await site.locator('#block-form [name="reason"]').fill('Feriado');
    await site.getByRole('button', { name: 'Bloquear', exact: true }).click();
    await expect(janela(site)).toContainText('10:00 Maria Teste');
    await janela(site).getByRole('button', { name: 'Bloquear mesmo assim' }).click();
    await expect(site.locator('.block-item')).toContainText('Feriado');

    await irPara(site, '/agendar?servico=svc-corte');
    await expect(dia(site, AMANHA)).toBeDisabled();
    await irPara(site, '/admin/horarios');
    await site.getByRole('button', { name: 'Remover bloqueio' }).click();
    await expect(site.locator('.block-item')).toHaveCount(0);
    await irPara(site, '/agendar?servico=svc-corte');
    await expect(dia(site, AMANHA)).toBeEnabled();
  });

  test('mudar as regras muda o que o cliente vê', async ({ site }) => {
    await entrarNoPainel(site, '/admin/horarios');
    await site.getByLabel('Intervalo entre horários').selectOption('60');
    await site.getByLabel('Agendar com até').selectOption('7');
    await site.getByRole('button', { name: 'Salvar regras' }).click();
    await aviso(site, 'Regras salvas.');
    await irPara(site, '/agendar?servico=svc-corte');
    await dia(site, AMANHA).click();
    await expect(horario(site, '10:00')).toBeVisible();
    await expect(horario(site, '10:30')).toHaveCount(0);
    await expect(site.locator('[data-date]').last()).toHaveAttribute('data-date', '2027-06-08');
  });
});

test.describe('Barbearia', () => {
  test('mudar nome e WhatsApp atualiza a página do cliente', async ({ site }) => {
    await entrarNoPainel(site, '/admin/barbearia');
    await site.getByLabel('Nome da barbearia').fill('Gama Teste');
    await site.locator('#info-form [name="whatsapp"]').fill('81988880000');
    await site.getByRole('button', { name: 'Salvar informações' }).click();
    await aviso(site, 'Informações atualizadas.');
    await irPara(site, '/');
    await expect(site.getByRole('heading', { level: 1 })).toContainText('Gama Teste');
    await expect(site.locator('.contact-link').first()).toHaveAttribute('href', /wa\.me\/5581988880000/);
  });

  test('trocar o PIN invalida o antigo', async ({ site }) => {
    await entrarNoPainel(site, '/admin/barbearia');
    await site.getByLabel('PIN atual').fill('1234');
    await site.getByLabel('Novo PIN').fill('4321');
    await site.getByRole('button', { name: 'Alterar PIN' }).click();
    await aviso(site, 'PIN alterado.');
    await site.locator('[data-logout]:visible').click();
    await digitarPin(site, '1234');
    await aviso(site, 'PIN incorreto.');
    await digitarPin(site, '4321');
    await expect(site.locator('.layout-admin')).toBeVisible();
  });

  test('o backup traz as reservas e não traz o PIN', async ({ site }) => {
    await agendar(site);
    await entrarNoPainel(site, '/admin/barbearia');
    const espera = site.waitForEvent('download');
    await site.getByRole('button', { name: 'Exportar backup' }).click();
    const arquivo = await espera;
    expect(arquivo.suggestedFilename()).toBe(`studiogama-backup-${HOJE}.json`);
    const dados = JSON.parse(fs.readFileSync(await arquivo.path(), 'utf8'));
    expect(dados.appointments[0].clientName).toBe('Maria Teste');
    expect(dados.settings).not.toHaveProperty('adminPin');
  });

  test('restaurar a demonstração pede confirmação e traz os exemplos de volta', async ({ site }) => {
    await entrarNoPainel(site, '/admin/barbearia');
    await site.getByRole('button', { name: 'Restaurar dados de demonstração' }).click();
    await janela(site).getByRole('button', { name: 'Restaurar' }).click();
    await aviso(site, 'Dados de demonstração restaurados.');
    await irPara(site, '/admin/clientes');
    await expect(site.locator('[data-client]').first()).toBeVisible();
  });
});
