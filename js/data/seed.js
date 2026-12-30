/**
 * Dados iniciais fictícios. Os agendamentos são gerados em relação à
 * data atual, para que a aplicação sempre abra com uma agenda "viva".
 * Um gerador pseudoaleatório com semente fixa mantém o resultado estável.
 */
window.SG = window.SG || {};

SG.seed = (() => {
  const { toISODate, addDays, todayISO, timeToMin, nowMinutes, shortCode, uid } = SG.utils;

  const SCHEMA_VERSION = 1;

  const settings = () => ({
    name: 'Gama Estúdio',
    tagline: 'Barbearia · 55 da Cohab',
    about:
      'Corte na régua, barba alinhada e um estúdio pensado pra você se sentir em casa. Escolha o serviço, o horário e pronto: é só chegar.',
    // Contatos vazios ainda não foram confirmados e ficam escondidos no site.
    address: '',
    phone: '',
    whatsapp: '(81) 98469-0813',
    email: '',
    instagram: '',
    facebook: '',
    adminPin: '1234',
    slotInterval: 30, // minutos entre horários ofertados
    bookingWindowDays: 21, // até quantos dias à frente o cliente pode agendar
    minAdvanceMinutes: 30, // antecedência mínima para agendar no mesmo dia
    cancelMinHours: 2, // antecedência mínima para o cliente cancelar online
  });

  /** Contatos fictícios das versões antigas, trocados ao carregar dados já salvos. */
  const OLD_CONTACTS = {
    address: 'Rua das Palmeiras, 245 — Centro, São Paulo/SP',
    phone: '(11) 3456-7890',
    whatsapp: '(11) 98765-4321',
    email: 'contato@studiogama.com.br',
    instagram: 'ogamaestudio',
    facebook: 'studiogamabarbearia',
  };

  const services = () => [
    {
      id: 'svc-corte',
      name: 'Corte',
      description: 'Corte na tesoura ou máquina, lavagem e finalização.',
      price: 45,
      duration: 30,
      icon: 'scissors',
      active: true,
    },
    {
      id: 'svc-barba',
      name: 'Barba',
      description: 'Barba modelada com toalha quente e navalha.',
      price: 35,
      duration: 30,
      icon: 'beard',
      active: true,
    },
    {
      id: 'svc-combo',
      name: 'Combo Corte + Barba',
      description: 'O pacote completo com preço especial.',
      price: 70,
      duration: 60,
      icon: 'sparkle',
      active: true,
    },
    {
      id: 'svc-pezinho',
      name: 'Pezinho e acabamento',
      description: 'Contorno e acabamento entre um corte e outro.',
      price: 20,
      duration: 15,
      icon: 'razor',
      active: true,
    },
    {
      id: 'svc-sobrancelha',
      name: 'Sobrancelha',
      description: 'Design na navalha ou pinça.',
      price: 15,
      duration: 15,
      icon: 'razor',
      active: true,
    },
    {
      id: 'svc-pigmentacao',
      name: 'Pigmentação de barba',
      description: 'Preenche falhas e uniformiza a cor da barba.',
      price: 40,
      duration: 45,
      icon: 'beard',
      active: true,
    },
  ];

  /** Horário semanal. Índice = dia da semana (0 = domingo). */
  const hours = () => ({
    0: { open: false, start: '09:00', end: '13:00', breakStart: '', breakEnd: '' },
    1: { open: false, start: '09:00', end: '19:00', breakStart: '12:00', breakEnd: '13:00' },
    2: { open: true, start: '09:00', end: '19:00', breakStart: '12:00', breakEnd: '13:00' },
    3: { open: true, start: '09:00', end: '19:00', breakStart: '12:00', breakEnd: '13:00' },
    4: { open: true, start: '09:00', end: '20:00', breakStart: '12:00', breakEnd: '13:00' },
    5: { open: true, start: '09:00', end: '20:00', breakStart: '12:00', breakEnd: '13:00' },
    6: { open: true, start: '08:00', end: '17:00', breakStart: '', breakEnd: '' },
  });

  const CLIENTS = [
    ['Rafael Moreira', '(11) 99812-3344'],
    ['Lucas Andrade', '(11) 98123-4567'],
    ['Bruno Carvalho', '(11) 97654-2210'],
    ['Diego Martins', '(11) 99432-8890'],
    ['Thiago Souza', '(11) 98877-1023'],
    ['Gabriel Lima', '(11) 99001-5566'],
    ['Pedro Henrique Alves', '(11) 98345-7781'],
    ['Matheus Rocha', '(11) 97788-6634'],
    ['João Victor Pereira', '(11) 99256-4410'],
    ['Felipe Nogueira', '(11) 98567-9932'],
    ['André Barbosa', '(11) 99678-1205'],
    ['Caio Ribeiro', '(11) 98990-3478'],
  ];

  /** PRNG determinístico (mulberry32). */
  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const appointments = (svcList, hoursMap) => {
    const rand = rng(20240607);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    // Pesos: cortes e combos são os mais comuns.
    const weighted = ['svc-corte', 'svc-corte', 'svc-corte', 'svc-combo', 'svc-combo', 'svc-barba', 'svc-barba', 'svc-pezinho', 'svc-sobrancelha', 'svc-pigmentacao'];
    const list = [];
    const today = todayISO();

    for (let offset = -28; offset <= 10; offset++) {
      const date = addDays(new Date(), offset);
      const iso = toISODate(date);
      const day = hoursMap[date.getDay()];
      if (!day.open) continue;

      // Horários "cheios" (de hora em hora) evitam sobreposição: serviço mais longo = 60 min.
      const startMin = timeToMin(day.start);
      const endMin = timeToMin(day.end);
      const candidates = [];
      for (let m = startMin; m + 60 <= endMin; m += 60) {
        const inBreak =
          day.breakStart && m < timeToMin(day.breakEnd) && m + 60 > timeToMin(day.breakStart);
        if (!inBreak) candidates.push(m);
      }

      const density = offset < 0 ? 0.55 : offset === 0 ? 0.6 : Math.max(0.15, 0.5 - offset * 0.04);
      candidates.forEach((m) => {
        if (rand() > density) return;
        const svcId = pick(weighted);
        const svc = svcList.find((s) => s.id === svcId);
        const [name, phone] = pick(CLIENTS);
        const time = SG.utils.minToTime(m);

        let status = 'confirmed';
        const past = iso < today || (iso === today && m + svc.duration <= nowMinutes());
        if (past) status = rand() < 0.88 ? 'completed' : 'cancelled';
        else if (rand() < 0.07) status = 'cancelled';

        const createdAt = addDays(date, -Math.ceil(rand() * 6)).toISOString();
        list.push({
          id: uid() + list.length,
          code: shortCode(),
          serviceId: svc.id,
          serviceName: svc.name,
          price: svc.price,
          duration: svc.duration,
          date: iso,
          time,
          clientName: name,
          clientPhone: phone,
          notes: rand() < 0.12 ? 'Prefere máquina 2 nas laterais.' : '',
          status,
          source: rand() < 0.8 ? 'online' : 'balcao',
          createdAt,
          updatedAt: createdAt,
        });
      });
    }
    return list;
  };

  const blocks = () => {
    // Um bloqueio de exemplo: tarde de folga daqui a 6 dias (se for dia útil, ainda assim funciona como demonstração).
    const date = toISODate(addDays(new Date(), 6));
    return [
      { id: uid(), date, allDay: false, start: '15:00', end: '17:00', reason: 'Curso de aperfeiçoamento' },
    ];
  };

  const create = () => {
    const svc = services();
    const hrs = hours();
    const appts = appointments(svc, hrs);
    const blk = blocks();
    // Remove agendamentos de exemplo que colidam com o bloqueio de exemplo.
    const filtered = appts.filter((a) =>
      blk.every((b) => {
        if (b.date !== a.date || a.status === 'cancelled') return true;
        const s = timeToMin(a.time);
        return s + a.duration <= timeToMin(b.start) || s >= timeToMin(b.end);
      })
    );
    return {
      version: SCHEMA_VERSION,
      settings: settings(),
      services: svc,
      hours: hrs,
      blocks: blk,
      appointments: filtered,
    };
  };

  return { create, SCHEMA_VERSION, OLD_CONTACTS };
})();
