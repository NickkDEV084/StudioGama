/**
 * Ambiente dos testes: relógio simulado, armazenamento em memória e um
 * executor simples, sem dependências. Carregar antes dos arquivos do site.
 */
window.SGTestes = (() => {
  /* ---------- Armazenamento em memória ---------- */
  // Substitui o localStorage só nesta página, para nunca tocar na agenda real.
  const memoria = new Map();
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (memoria.has(k) ? memoria.get(k) : null),
      setItem: (k, v) => memoria.set(k, String(v)),
      removeItem: (k) => memoria.delete(k),
      clear: () => memoria.clear(),
    },
  });

  /* ---------- Relógio simulado ---------- */
  const DataReal = window.Date;
  let agora = new DataReal(2027, 5, 1, 8, 0, 0).getTime();
  window.Date = class extends DataReal {
    constructor(...args) {
      if (args.length) super(...args);
      else super(agora);
    }
    static now() {
      return agora;
    }
  };
  /** Ex.: relogio('2027-06-01', '10:00') ou relogio('2027-06-01', '10:00:20'). */
  const relogio = (dataISO, hora) => {
    const [a, m, d] = dataISO.split('-').map(Number);
    const [h, min, s = 0] = hora.split(':').map(Number);
    agora = new DataReal(a, m - 1, d, h, min, s).getTime();
  };

  /* ---------- Verificações ---------- */
  const texto = (v) => JSON.stringify(v);
  const igual = (obtido, esperado, contexto = '') => {
    if (texto(obtido) !== texto(esperado)) {
      throw new Error(`${contexto ? `${contexto}: ` : ''}esperado ${texto(esperado)}, obtido ${texto(obtido)}`);
    }
  };
  const recusa = (fn, trecho) => {
    let erro = null;
    try {
      fn();
    } catch (e) {
      erro = e;
    }
    if (!erro) throw new Error('esperava uma recusa, mas a operação foi aceita');
    if (!erro.message.includes(trecho)) throw new Error(`recusou por outro motivo: ${erro.message}`);
  };

  /* ---------- Registro e execução ---------- */
  const testes = [];
  const errosDeCarga = [];
  let preparar = () => {};
  let grupoAtual = '';
  window.addEventListener('error', (e) => {
    const arquivo = e.target && e.target.src;
    errosDeCarga.push(arquivo ? `Não carregou: ${arquivo}` : e.message);
  }, true);

  const antesDeCada = (fn) => (preparar = fn);
  const grupo = (nome, fn) => {
    grupoAtual = nome;
    fn();
  };
  const teste = (nome, fn) => testes.push({ grupo: grupoAtual, nome, fn });
  /**
   * Descreve o comportamento correto de um problema já relatado e ainda não
   * corrigido. Quando passar, troque por `teste` para proteger a correção.
   */
  const falhaConhecida = (nome, fn) => testes.push({ grupo: grupoAtual, nome, fn, conhecida: true });

  const ROTULOS = { passou: 'Passou', falhou: 'Falhou', conhecida: 'Falha conhecida', corrigida: 'Já corrigida: atualize o teste' };

  function executar() {
    const resultados = testes.map((t) => {
      try {
        preparar();
        t.fn();
        return { ...t, situacao: t.conhecida ? 'corrigida' : 'passou', detalhe: '' };
      } catch (e) {
        return { ...t, situacao: t.conhecida ? 'conhecida' : 'falhou', detalhe: e.message };
      }
    });
    errosDeCarga.forEach((m) => resultados.push({ grupo: 'Carregamento', nome: 'Arquivos da página', situacao: 'falhou', detalhe: m }));
    if (!testes.length) resultados.push({ grupo: 'Carregamento', nome: 'Nenhum teste foi carregado', situacao: 'falhou', detalhe: '' });
    mostrar(resultados);
  }

  function mostrar(resultados) {
    const conta = (s) => resultados.filter((r) => r.situacao === s).length;
    const total = { passou: conta('passou'), falhou: conta('falhou'), conhecida: conta('conhecida'), corrigida: conta('corrigida') };
    const resumo = document.getElementById('resumo');
    resumo.textContent = `${resultados.length} testes: ${total.passou} passaram, ${total.falhou} falharam, ${total.conhecida} falhas conhecidas`
      + (total.corrigida ? `, ${total.corrigida} já corrigidas` : '');
    resumo.className = total.falhou ? 'erro' : total.conhecida ? 'atencao' : 'ok';

    const area = document.getElementById('resultados');
    [...new Set(resultados.map((r) => r.grupo))].forEach((nome) => {
      const titulo = document.createElement('h2');
      titulo.textContent = nome;
      const lista = document.createElement('ul');
      resultados.filter((r) => r.grupo === nome).forEach((r) => {
        const item = document.createElement('li');
        item.className = r.situacao;
        const marca = document.createElement('span');
        marca.className = 'marca';
        marca.textContent = `${ROTULOS[r.situacao]}:`;
        item.append(marca, r.nome);
        if (r.detalhe) {
          const detalhe = document.createElement('span');
          detalhe.className = 'detalhe';
          detalhe.textContent = r.detalhe;
          item.append(detalhe);
        }
        lista.append(item);
      });
      area.append(titulo, lista);
    });
    // Resultado também disponível para automação futura.
    window.SGTestes.resultado = { total, resultados: resultados.map(({ grupo, nome, situacao, detalhe }) => ({ grupo, nome, situacao, detalhe })) };
  }

  return { relogio, igual, recusa, antesDeCada, grupo, teste, falhaConhecida, executar };
})();
