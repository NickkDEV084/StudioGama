const { test, expect, HOJE, AMANHA, aviso, janela, irPara, escolherServico, dia, horario, agendar, preencherDados } = require('./apoio');

test.describe('Página inicial', () => {
  test('mostra serviços, preços, funcionamento e o WhatsApp da barbearia', async ({ site }) => {
    await expect(site.getByRole('heading', { level: 1 })).toContainText('Gama Estúdio');
    await expect(site.locator('.service-card')).toHaveCount(6);
    await expect(site.locator('.service-card').first()).toContainText(/Corte.*R\$\s45/s);
    await expect(site.locator('.status-pill')).toHaveText('Abre hoje às 09:00');
    await expect(site.locator('.hours-list .is-today')).toContainText('09:00 – 19:00');
    await expect(site.locator('.contact-link').first()).toHaveAttribute('href', /wa\.me\/5581984690813/);
  });

  test('o botão Agendar de um serviço já abre o agendamento com ele escolhido', async ({ site }) => {
    await site.locator('.service-card').filter({ hasText: 'Combo' }).getByRole('link', { name: 'Agendar' }).click();
    await expect(site.getByRole('heading', { name: 'Escolha o dia e o horário' })).toBeVisible();
    await expect(site.locator('.booking-summary')).toContainText('Combo Corte + Barba');
  });
});

test.describe('Agendar', () => {
  test('o cliente agenda do início ao fim e recebe o código', async ({ site }) => {
    const codigo = await agendar(site, { servico: 'Corte', hora: '10:00', nome: 'Maria Teste', obs: 'Só as pontas' });
    expect(codigo).toMatch(/^[A-Z0-9]{6}$/);
    await expect(site.locator('.ticket')).toContainText('10:00');
    await expect(site.locator('.ticket')).toContainText('2 de junho');
    const link = await site.getByRole('link', { name: 'Avisar no WhatsApp' }).getAttribute('href');
    expect(link).toContain('wa.me/5581984690813');
    expect(decodeURIComponent(link)).toContain(codigo);
  });

  test('a revisão mostra exatamente o que foi escolhido', async ({ site }) => {
    await irPara(site, '/agendar');
    await escolherServico(site, 'Combo Corte + Barba');
    await dia(site, AMANHA).click();
    await horario(site, '14:00').click();
    await site.getByRole('button', { name: 'Continuar' }).click();
    await preencherDados(site, { nome: 'Maria Teste', telefone: '81999990001', obs: 'Só as pontas' });
    const revisao = site.locator('.review');
    for (const texto of ['Combo Corte + Barba', '14:00 – 15:00', 'Maria Teste', '(81) 99999-0001', 'Só as pontas', '70']) {
      await expect(revisao).toContainText(texto);
    }
  });

  test('recusa nome vazio e telefone incompleto', async ({ site }) => {
    await irPara(site, '/agendar?servico=svc-corte');
    await dia(site, AMANHA).click();
    await horario(site, '10:00').click();
    await site.getByRole('button', { name: 'Continuar' }).click();
    await preencherDados(site, { nome: '', telefone: '81999990001' });
    await expect(site.locator('.form-error')).toHaveText('Informe seu nome.');
    await preencherDados(site, { nome: 'Maria', telefone: '8199' });
    await expect(site.locator('.form-error')).toHaveText('Informe um telefone válido com DDD.');
  });

  test('dias fechados não podem ser escolhidos', async ({ site }) => {
    await irPara(site, '/agendar?servico=svc-corte');
    await expect(dia(site, HOJE)).toBeEnabled();
    await expect(dia(site, '2027-06-06')).toBeDisabled(); // domingo
    await expect(dia(site, '2027-06-07')).toBeDisabled(); // segunda
    await expect(dia(site, '2027-06-07')).toContainText('fechado');
  });

  test('um horário reservado some para o próximo cliente', async ({ site }) => {
    await agendar(site, { hora: '10:00' });
    await irPara(site, '/agendar?servico=svc-corte');
    await dia(site, AMANHA).click();
    await expect(horario(site, '10:30')).toBeVisible();
    await expect(horario(site, '10:00')).toHaveCount(0);
  });

  test('duas abas não conseguem reservar o mesmo horário', async ({ site, context }) => {
    const outra = await context.newPage();
    await outra.goto('/#/agendar?servico=svc-corte');
    await dia(outra, AMANHA).click();
    await horario(outra, '10:00').click();
    await outra.getByRole('button', { name: 'Continuar' }).click();
    await preencherDados(outra, { nome: 'João Atrasado', telefone: '81999990002' });
    await expect(outra.getByRole('heading', { name: 'Confira e confirme' })).toBeVisible();

    await agendar(site, { hora: '10:00' });
    await outra.getByRole('button', { name: 'Confirmar agendamento' }).click();
    await expect(outra.locator('.form-error')).toContainText('acabou de ficar indisponível');
    await expect(horario(outra, '10:00')).toHaveCount(0);
  });

  test('código digitado nos campos aparece como texto, sem ser executado', async ({ site }) => {
    const nome = '<img src=x onerror=alert(1)>';
    await agendar(site, { nome, obs: '<b>oi</b>' });
    await irPara(site, '/admin');
    await site.getByLabel('PIN', { exact: true }).fill('1234');
    await site.getByRole('button', { name: 'Entrar' }).click();
    await site.locator('[data-shift="1"]').click();
    await expect(site.locator('.agenda-row')).toContainText(nome);
    await expect(site.locator('.agenda-row img')).toHaveCount(0);
  });
});

test.describe('Meus agendamentos', () => {
  const buscar = async (page, telefone) => {
    await irPara(page, '/meus-agendamentos');
    await page.getByLabel('Telefone / WhatsApp').fill(telefone);
    await page.getByRole('button', { name: 'Buscar' }).click();
  };

  test('a busca encontra a reserva pelo telefone', async ({ site }) => {
    await agendar(site, { telefone: '81999990001' });
    await buscar(site, '81999990001');
    await expect(site.locator('.appt-card')).toHaveCount(1);
    await expect(site.locator('.appt-card')).toContainText('10:00');
    await expect(site.locator('.appt-card')).toContainText('Confirmado');
  });

  test('avisa quando o telefone não tem reserva ou está incompleto', async ({ site }) => {
    await buscar(site, '81988887777');
    await expect(site.getByText('Nenhum agendamento encontrado')).toBeVisible();
    await buscar(site, '8198');
    await aviso(site, 'Digite um telefone válido com DDD.');
  });

  test('cancela só com o código certo, e o horário volta a ficar livre', async ({ site }) => {
    const codigo = await agendar(site);
    await buscar(site, '81999990001');
    await site.locator('.appt-card').getByRole('button', { name: 'Cancelar' }).click();
    await janela(site).getByLabel('Código da reserva').fill('ERRADO');
    await janela(site).getByRole('button', { name: 'Sim, cancelar' }).click();
    await expect(janela(site).getByRole('alert')).toContainText('Código incorreto');

    await janela(site).getByLabel('Código da reserva').fill(codigo.toLowerCase());
    await janela(site).getByRole('button', { name: 'Sim, cancelar' }).click();
    await aviso(site, 'Agendamento cancelado.');
    await expect(site.locator('.appt-card')).toContainText('Cancelado');

    await irPara(site, '/agendar?servico=svc-corte');
    await dia(site, AMANHA).click();
    await expect(horario(site, '10:00')).toBeVisible();
  });

  test('perto do horário, oferece falar com a barbearia em vez de cancelar', async ({ site }) => {
    await agendar(site, { data: HOJE, hora: '09:30' }); // são 8h; o limite é 2 h antes
    await buscar(site, '81999990001');
    await expect(site.locator('.appt-card').getByRole('link', { name: 'Falar conosco' })).toBeVisible();
    await expect(site.locator('[data-cancel]')).toHaveCount(0);
  });
});
