# Studio Gama — Agendamento online

MVP de agendamento para barbearia: área do cliente e painel do barbeiro, responsivo e mobile-first.

## Como rodar

Abra o `index.html` no navegador (clique duplo). Não precisa instalar nada nem subir servidor.

A aplicação já abre com dados de exemplo: 6 serviços, horário de funcionamento, um bloqueio e cerca de 130 agendamentos gerados em torno da data de hoje.

- **Cliente:** `index.html#/`
- **Painel:** `index.html#/admin`, com o **PIN 1234**. Também dá para chegar pelo link "Área do barbeiro" no rodapé.

## Funcionalidades

**Cliente**
- Catálogo com preço e duração, próximos horários livres, status "aberto agora", horário de funcionamento e contato.
- Agendamento em 4 passos: serviço → data/horário → dados → confirmação. Gera um código e um link para avisar no WhatsApp.
- "Meus agendamentos": busca pelo telefone, mostra próximos horários e histórico, e permite cancelar com o código da reserva, respeitando a antecedência mínima.

**Painel**
- Agenda por dia ou por semana, com indicadores (agendamentos, concluídos, faturado, próximo cliente), filtro por status e as ações concluir, cancelar, reabrir e WhatsApp.
- Novo agendamento manual, para quem marca no balcão ou por telefone.
- Clientes: lista montada a partir do histórico, com busca, ordenação, visitas, total gasto e histórico individual.
- Serviços: criar, editar, ativar/desativar e remover.
- Horários: expediente semanal com pausa, bloqueios (dia inteiro ou intervalo, com aviso de conflito) e regras do agendamento online.
- Barbearia: endereço, contato e redes sociais, troca de PIN, backup em JSON e restauração dos dados de demonstração.

## Estrutura

```
index.html
css/styles.css            design tokens + componentes (mobile-first)
js/core/                  utils (datas, máscara, template seguro), ícones, UI (modal/toast), roteador, layouts
js/data/                  seed (dados fictícios), store (localStorage + regras), availability (cálculo de horários)
js/views/client/          home, booking, my-bookings
js/views/admin/           login, agenda, clients, services, hours, settings
js/app.js                 registro de rotas
tests/                    testes das regras de horário (abrir tests/index.html)
tests/navegador/          testes do site completo (Playwright)
.github/workflows/        execução dos testes no GitHub
```

- Os módulos usam scripts clássicos com o namespace `window.SG`. Por isso o app funciona via `file://`, onde ES modules seriam bloqueados.
- O `index.html` tem uma política de segurança (CSP): scripts e estilos escritos direto no HTML são bloqueados. Código novo vai em arquivo `.js` ou `.css`, e um serviço externo novo precisa ser liberado nela.
- Todo HTML dinâmico passa pelo template `html```, que escapa o texto do usuário.
- A disponibilidade é checada de novo no momento de confirmar, o que evita dois agendamentos no mesmo horário.
- Abas abertas ao mesmo tempo (cliente e painel) se sincronizam pelo evento `storage`.
- Se o navegador não conseguir salvar, a mudança é desfeita e a tela mostra um aviso. Nome e observações têm limite de tamanho (`LIMITS` em `js/data/store.js`).

## Testes

**Regras de horário.** Abra `tests/index.html` no navegador (clique duplo). Os testes rodam sozinhos e a página mostra o resultado, sem instalar nada.

- Cobrem as regras de `js/data/availability.js` e as partes de `js/data/store.js` que criam, reativam e cancelam agendamentos.
- Usam relógio e dados simulados: a agenda salva no navegador não é lida nem alterada.
- "Falhou" indica uma regra que parou de funcionar. "Falha conhecida" é um problema já relatado e ainda não corrigido. Quando ele for corrigido, a página avisa para trocar `falhaConhecida` por `teste` em `tests/regras-horario.test.js`.

**Site completo.** Os testes de `tests/navegador/` usam o site como uma pessoa usaria: agendar, buscar pelo telefone, cancelar com o código, entrar no painel e mudar agenda, clientes, serviços, horários e dados da barbearia.

- **No GitHub:** rodam sozinhos a cada pull request e a cada mudança na `main`, em computador, Android, iPhone (simulado) e Firefox. O resultado, em português, fica na aba **Actions**, em "Testes do site". Lá também há o botão **Run workflow** para rodar quando quiser.
- **No seu computador:** precisa do [Node.js](https://nodejs.org). O site continua sem instalação; só os testes usam o Node.

```
cd tests/navegador
npm install
npm run preparar     # baixa o navegador de testes, só na primeira vez
npm test             # computador e celular
npm run relatorio    # abre o relatório com as imagens das falhas
```

- Cada teste começa com um navegador novo, data fixa (01/06/2027, 8h) e agenda vazia. Nenhum dado real é lido ou alterado.
- Ao mudar um texto ou botão do site de propósito, atualize o teste que procura por ele.

## Limitações do MVP

- Só o WhatsApp está confirmado. Endereço, telefone, e-mail e redes sociais ficam escondidos até serem preenchidos no painel (Barbearia) ou em `js/data/seed.js`.
- Os dados ficam no navegador (localStorage). Cada dispositivo tem a sua própria base.
- O PIN só protege a interface: não há autenticação real no servidor. Ele trava por 30 s após 5 erros seguidos (até 5 min), a sessão termina após 30 min sem uso ou quando o PIN é trocado, e o backup sai sem o PIN. Mesmo assim, quem abre as ferramentas do navegador alcança os dados locais.
- Para produção, o caminho seria trocar `js/data/store.js` por uma API, mantendo as mesmas funções.
