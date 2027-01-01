/** Escreve um resumo em português na página da execução no GitHub. */
const fs = require('fs');

const SITUACAO = { passed: '✅', failed: '❌', timedOut: '❌', interrupted: '❌', skipped: '➖' };

class Resumo {
  constructor() {
    this.testes = new Map();
  }

  onTestEnd(teste, resultado) {
    const [, aparelho, , ...nomes] = teste.titlePath();
    const nome = nomes.join(' › ').replace(/\|/g, '\\|');
    if (!this.testes.has(nome)) this.testes.set(nome, {});
    this.testes.get(nome)[aparelho] = resultado.status;
  }

  onEnd(final) {
    const destino = process.env.GITHUB_STEP_SUMMARY;
    if (!destino) return;
    const aparelhos = [...new Set([...this.testes.values()].flatMap(Object.keys))];
    const todos = [...this.testes.values()].flatMap(Object.values);
    const passaram = todos.filter((s) => s === 'passed').length;
    const linhas = [
      `## ${final.status === 'passed' ? '✅ O site está funcionando' : '❌ Há algo para corrigir'}`,
      '',
      `${passaram} de ${todos.length} testes passaram.`,
      '',
      `| Teste | ${aparelhos.join(' | ')} |`,
      `| --- | ${aparelhos.map(() => ':---:').join(' | ')} |`,
      ...[...this.testes].map(([nome, r]) => `| ${nome} | ${aparelhos.map((a) => SITUACAO[r[a]] || '').join(' | ')} |`),
      '',
    ];
    fs.appendFileSync(destino, linhas.join('\n'));
  }
}

module.exports = Resumo;
