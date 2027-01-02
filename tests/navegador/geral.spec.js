const { test, expect, irPara, entrarNoPainel } = require('./apoio');

const semRolagemLateral = (page) =>
  expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), 'a tela não pode passar da largura do aparelho').toBeLessThanOrEqual(0);

test('todas as telas abrem com os dados de exemplo e cabem na largura do aparelho', async ({ page }) => {
  await page.goto('/');
  const telas = [['/', 'Gama Estúdio'], ['/agendar', 'Agendar horário'], ['/meus-agendamentos', 'Meus agendamentos']];
  const telasPainel = [['/admin', 'Agenda'], ['/admin/clientes', 'Clientes'], ['/admin/servicos', 'Serviços'], ['/admin/horarios', 'Horários'], ['/admin/barbearia', 'Barbearia']];
  for (const [rota, titulo] of telas) {
    await irPara(page, rota);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(titulo);
    await semRolagemLateral(page);
  }
  await entrarNoPainel(page);
  for (const [rota, titulo] of telasPainel) {
    await irPara(page, rota);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(titulo);
    await semRolagemLateral(page);
  }
});

test('o menu leva a cada tela do cliente', async ({ site, isMobile }) => {
  const menu = site.getByRole('navigation', { name: isMobile ? 'Navegação rápida' : 'Principal' });
  await menu.getByRole('link', { name: 'Agendar' }).click();
  await expect(site.getByRole('heading', { level: 1 })).toHaveText('Agendar horário');
  await menu.getByRole('link', { name: 'Meus horários' }).click();
  await expect(site.getByRole('heading', { level: 1 })).toHaveText('Meus agendamentos');
  await menu.getByRole('link', { name: 'Início' }).click();
  await expect(site.locator('.hero')).toBeVisible();
});

test('a imagem da página inicial carrega', async ({ site }) => {
  await expect.poll(() => site.locator('.hero__media img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
});

test('o navegador bloqueia scripts que não são do site', async ({ site, erros }) => {
  const executou = await site.evaluate(() => {
    const s = document.createElement('script');
    s.textContent = 'window.invasor = true';
    document.body.append(s);
    return !!window.invasor;
  });
  expect(executou).toBe(false);
  erros.length = 0; // o aviso de bloqueio no console é esperado aqui
});

test('os testes das regras de horário passam', async ({ page }) => {
  await page.goto('/tests/index.html');
  await expect(page.locator('#resumo')).not.toHaveText('Executando…');
  const { total, resultados } = await page.evaluate(() => window.SGTestes.resultado);
  expect(resultados.filter((r) => r.situacao !== 'passou')).toEqual([]);
  expect(total.passou).toBeGreaterThan(0);
});

test('o site mostra só o Instagram como rede social e atualiza dados já salvos', async ({ site }) => {
  const insta = site.locator('.contact-links a[href="https://instagram.com/ogamaestudio"]');
  const salvar = (mudancas) =>
    site.evaluate((m) => {
      const dados = JSON.parse(localStorage.getItem('studiogama:data'));
      Object.assign(dados.settings, m);
      localStorage.setItem('studiogama:data', JSON.stringify(dados));
    }, mudancas);
  await expect(insta).toBeVisible();

  // Navegador que abriu o site quando os contatos estavam escondidos.
  await salvar({ instagram: '', facebook: 'pagina-antiga', email: 'editado@exemplo.com' });
  await site.reload();
  await expect(insta).toBeVisible();
  await expect(site.locator('a[href*="facebook"]')).toHaveCount(0);
  await expect(site.getByText('editado@exemplo.com')).toBeVisible();

  // Depois disso, apagar o Instagram no painel continua valendo.
  await salvar({ instagram: '' });
  await site.reload();
  await expect(site.locator('.contact-links')).toBeVisible();
  await expect(site.locator('a[href*="instagram"]')).toHaveCount(0);

  await entrarNoPainel(site, '/admin/barbearia');
  await expect(site.getByLabel('Instagram')).toBeVisible();
  await expect(site.getByLabel('Facebook')).toHaveCount(0);
});
