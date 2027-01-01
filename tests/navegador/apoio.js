/**
 * Apoio dos testes: relógio fixo, agenda vazia e atalhos.
 * Cada teste usa um navegador novo, então nenhum depende do outro.
 */
const { test: base, expect } = require('@playwright/test');

const AGORA = '2027-06-01T08:00:00-03:00'; // terça-feira, antes de abrir
const HOJE = '2027-06-01';
const AMANHA = '2027-06-02';
const CHAVE = 'studiogama:data';

const test = base.extend({
  /** Erros de JavaScript e arquivos que não carregaram. Precisa terminar vazio. */
  erros: [
    async ({ context }, use) => {
      const erros = [];
      // As fontes do Google são só visuais; sem elas os testes não dependem da internet.
      await context.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      context.on('weberror', (e) => erros.push(e.error().message));
      context.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
      await use(erros);
      expect(erros, 'erros no console do navegador').toEqual([]);
    },
    { auto: true },
  ],

  /** Página já aberta, com os serviços de exemplo e nenhuma reserva. */
  site: async ({ context, page }, use) => {
    await context.clock.install({ time: new Date(AGORA) });
    await page.goto('/');
    await page.evaluate((chave) => {
      const dados = JSON.parse(localStorage.getItem(chave));
      localStorage.setItem(chave, JSON.stringify({ ...dados, appointments: [], blocks: [] }));
    }, CHAVE);
    await page.reload();
    await use(page);
  },
});

const aviso = (page, texto) => expect(page.locator('.toast').filter({ hasText: texto })).toBeVisible();
const janela = (page) => page.getByRole('dialog');

/** Muda de tela como um link faria, sem recarregar a página. */
const irPara = (page, rota) => page.evaluate((r) => { location.hash = r; }, rota);

const escolherServico = (page, nome) => page.locator('.choice').filter({ has: page.getByText(nome, { exact: true }) }).click();
const dia = (page, data) => page.locator(`[data-date="${data}"]`);
const horario = (page, hora) => page.locator(`[data-time="${hora}"]`);

/** Faz uma reserva pela tela do cliente e devolve o código. */
async function agendar(page, { servico = 'Corte', data = AMANHA, hora = '10:00', nome = 'Maria Teste', telefone = '81999990001', obs = '' } = {}) {
  await irPara(page, `/agendar?t=${Math.random()}`);
  await escolherServico(page, servico);
  await dia(page, data).click();
  await horario(page, hora).click();
  await page.getByRole('button', { name: 'Continuar' }).click();
  await preencherDados(page, { nome, telefone, obs });
  await page.getByRole('button', { name: 'Confirmar agendamento' }).click();
  await expect(page.getByRole('heading', { name: 'Agendamento confirmado!' })).toBeVisible();
  return page.locator('.ticket__code').innerText();
}

async function preencherDados(page, { nome, telefone, obs = '' }) {
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('Telefone / WhatsApp').fill(telefone);
  await page.getByLabel('Observações').fill(obs);
  await page.getByRole('button', { name: 'Revisar' }).click();
}

async function digitarPin(page, pin) {
  await page.getByLabel('PIN', { exact: true }).fill(pin);
  await page.getByRole('button', { name: 'Entrar' }).click();
}

async function entrarNoPainel(page, rota = '/admin') {
  await irPara(page, rota);
  await digitarPin(page, '1234');
  await expect(page.locator('.layout-admin')).toBeVisible();
}

module.exports = { test, expect, HOJE, AMANHA, aviso, janela, irPara, escolherServico, dia, horario, agendar, preencherDados, digitarPin, entrarNoPainel };
