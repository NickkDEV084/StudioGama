/**
 * Regras de horário: js/data/availability.js e as partes de js/data/store.js
 * que dependem delas (criar, reativar e cancelar agendamentos).
 *
 * Datas fixas: 2027-06-01 é terça-feira. Cada teste começa às 08:00 desse dia,
 * com a agenda vazia e as regras padrão de js/data/seed.js.
 */
(() => {
  const { relogio, igual, recusa, antesDeCada, grupo, teste } = SGTestes;
  const { store, availability } = SG;

  const HOJE = '2027-06-01'; // terça
  const AMANHA = '2027-06-02'; // quarta
  const DOMINGO = '2027-06-06';
  const INDISPONIVEL = 'ficar indisponível';

  const dia = (extra = {}) => ({ open: true, start: '09:00', end: '18:00', breakStart: '12:00', breakEnd: '13:00', ...extra });

  antesDeCada(() => {
    relogio(HOJE, '08:00');
    const estado = {
      version: SG.seed.SCHEMA_VERSION,
      settings: SG.seed.create().settings,
      services: [15, 30, 45, 60].map((min) => ({ id: `s${min}`, name: `Serviço ${min}`, price: 10, duration: min, active: true })),
      hours: { 0: dia({ open: false }), 1: dia(), 2: dia(), 3: dia(), 4: dia(), 5: dia(), 6: dia() },
      blocks: [],
      appointments: [],
    };
    localStorage.setItem('studiogama:data', JSON.stringify(estado));
    // O store recarrega os dados quando recebe este evento (sincronia entre abas).
    window.dispatchEvent(new StorageEvent('storage', { key: 'studiogama:data' }));
    igual(store.getAppointments().length, 0, 'preparação da agenda vazia');
  });

  const livres = (data, min = 30, opcoes) => availability.getAvailableSlots(data, min, opcoes);
  const reservar = (date, time, min = 30, extra = {}) =>
    store.createAppointment({ serviceId: `s${min}`, date, time, clientName: 'Cliente Teste', clientPhone: '11900000000', ...extra });
  const mudarHoje = (extra) => store.setHours({ ...store.getHours(), 2: dia(extra) });
  const bloquear = (date, start, end) => store.addBlock({ date, allDay: !start, start: start || '', end: end || '' });

  grupo('Regras padrão', () => {
    teste('Os valores iniciais são 30 min, 21 dias, 30 min e 2 h', () => {
      const s = store.getSettings();
      igual([s.slotInterval, s.bookingWindowDays, s.minAdvanceMinutes, s.cancelMinHours], [30, 21, 30, 2]);
    });
  });

  grupo('Grade de horários e expediente', () => {
    teste('Oferece de 30 em 30 minutos, da abertura ao fechamento, sem a pausa', () => {
      igual(livres(AMANHA), ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30']);
    });
    teste('O serviço inteiro precisa caber antes da pausa e do fechamento', () => {
      igual(livres(AMANHA, 60), ['09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00']);
    });
    teste('Um serviço de 45 min não invade a pausa nem o fechamento', () => {
      const h = livres(AMANHA, 45);
      igual([h.includes('11:00'), h.includes('11:30'), h.includes('17:00'), h.includes('17:30')], [true, false, true, false]);
    });
    teste('O intervalo entre horários muda conforme o painel', () => {
      store.updateSettings({ slotInterval: 60 });
      igual(livres(AMANHA), ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00', '17:00']);
      store.updateSettings({ slotInterval: 15 });
      igual(livres(AMANHA).slice(0, 4), ['09:00', '09:15', '09:30', '09:45']);
    });
    teste('Dia fechado não tem horários e recusa reserva', () => {
      igual(livres(DOMINGO), []);
      recusa(() => reservar(DOMINGO, '10:00'), INDISPONIVEL);
    });
    teste('Recusa reserva antes de abrir, na pausa ou passando do fechamento', () => {
      recusa(() => reservar(AMANHA, '08:30'), INDISPONIVEL);
      recusa(() => reservar(AMANHA, '12:00'), INDISPONIVEL);
      recusa(() => reservar(AMANHA, '17:30', 60), INDISPONIVEL);
    });
    teste('Dia sem pausa oferece o horário de almoço', () => {
      mudarHoje({ breakStart: '', breakEnd: '' });
      igual([livres(HOJE).includes('12:00'), livres(HOJE).includes('12:30')], [true, true]);
    });
    teste('A gravação pelo site recusa um horário fora da grade, como 10:37', () => {
      recusa(() => reservar(AMANHA, '10:37'), INDISPONIVEL);
    });
    teste('Mudar a grade não impede reativar uma reserva antiga pelo painel', () => {
      const a = reservar(AMANHA, '10:30');
      store.setStatus(a.id, 'cancelled');
      store.updateSettings({ slotInterval: 60 });
      recusa(() => reservar(AMANHA, '10:30'), INDISPONIVEL);
      igual(store.setStatus(a.id, 'confirmed').status, 'confirmed');
    });
  });

  grupo('Limite de dias à frente', () => {
    teste('A lista começa hoje e nunca passa de 21 dias à frente', () => {
      const dias = availability.getBookableDays(30);
      igual(dias[0].iso, HOJE);
      igual(dias[dias.length - 1].iso <= '2027-06-22', true);
    });
    teste('Dias fechados aparecem na lista sem horários', () => {
      const d = availability.getBookableDays(30).find((x) => x.iso === DOMINGO);
      igual([d.open, d.slots], [false, []]);
    });
    teste('O limite muda conforme o painel', () => {
      const antes = availability.getBookableDays(30).length;
      store.updateSettings({ bookingWindowDays: 7 });
      const depois = availability.getBookableDays(30);
      igual(antes - depois.length, 14);
      igual(depois[depois.length - 1].iso <= '2027-06-08', true);
    });
    teste('Datas passadas não têm horários e recusam reserva pelo site', () => {
      igual(livres('2027-05-31'), []);
      recusa(() => reservar('2027-05-31', '10:00'), INDISPONIVEL);
    });
    teste('O cliente consegue escolher e reservar o 21º dia à frente (22/06)', () => {
      igual(availability.getBookableDays(30).some((d) => d.iso === '2027-06-22'), true);
      igual(reservar('2027-06-22', '10:00').date, '2027-06-22');
    });
    teste('A gravação recusa reservas do site além do limite', () => {
      recusa(() => reservar('2027-06-23', '10:00'), INDISPONIVEL);
      recusa(() => reservar('2027-08-30', '10:00'), INDISPONIVEL);
    });
    teste('O painel pode marcar além do limite', () => {
      igual(reservar('2027-08-30', '10:00', 30, { source: 'balcao' }).date, '2027-08-30');
    });
  });

  grupo('Antecedência mínima no mesmo dia', () => {
    teste('Com exatamente 30 min de antecedência, o horário é oferecido e aceito', () => {
      relogio(HOJE, '10:00');
      igual(livres(HOJE)[0], '10:30');
      igual(reservar(HOJE, '10:30').time, '10:30');
    });
    teste('Com 29 min de antecedência, o horário some e é recusado', () => {
      relogio(HOJE, '10:01');
      igual(livres(HOJE)[0], '11:00');
      recusa(() => reservar(HOJE, '10:30'), INDISPONIVEL);
    });
    teste('A antecedência não se aplica a amanhã', () => {
      relogio(HOJE, '23:50');
      igual(livres(HOJE), []);
      igual(livres(AMANHA)[0], '09:00');
    });
    teste('A antecedência muda conforme o painel', () => {
      relogio(HOJE, '10:00');
      store.updateSettings({ minAdvanceMinutes: 120 });
      igual(livres(HOJE)[0], '13:00');
      store.updateSettings({ minAdvanceMinutes: 0 });
      igual(livres(HOJE)[0], '10:00');
    });
    teste('O painel pode marcar sem antecedência, mas não em horário ocupado', () => {
      relogio(HOJE, '10:10');
      igual(livres(HOJE, 30, { ignoreAdvance: true })[0], '09:00');
      igual(reservar(HOJE, '10:00', 30, { source: 'balcao' }).time, '10:00');
      recusa(() => reservar(HOJE, '10:00', 30, { source: 'balcao' }), INDISPONIVEL);
    });
  });

  grupo('Pausas, bloqueios e reservas em uma agenda única', () => {
    teste('Bloqueio de dia inteiro fecha só aquele dia', () => {
      bloquear(AMANHA);
      igual(livres(AMANHA), []);
      recusa(() => reservar(AMANHA, '10:00'), INDISPONIVEL);
      igual(livres(HOJE).length > 0, true);
    });
    teste('Bloqueio parcial tira só os horários que se cruzam com ele', () => {
      bloquear(AMANHA, '15:00', '17:00');
      igual(livres(AMANHA).filter((h) => h >= '14:00'), ['14:00', '14:30', '17:00', '17:30']);
      recusa(() => reservar(AMANHA, '14:30', 60), INDISPONIVEL);
    });
    teste('Remover o bloqueio devolve os horários', () => {
      bloquear(AMANHA);
      store.removeBlock(store.getBlocks()[0].id);
      igual(livres(AMANHA).length, 16);
    });
    teste('Uma reserva ocupa a agenda para qualquer serviço', () => {
      reservar(AMANHA, '10:00', 60);
      igual(livres(AMANHA, 15).slice(0, 4), ['09:00', '09:30', '11:00', '11:30']);
      recusa(() => reservar(AMANHA, '10:30'), INDISPONIVEL);
      recusa(() => reservar(AMANHA, '09:30', 60), INDISPONIVEL);
    });
    teste('Reservas encostadas uma na outra são aceitas', () => {
      reservar(AMANHA, '10:00');
      reservar(AMANHA, '09:30');
      reservar(AMANHA, '10:30');
      igual(store.getAppointments({ date: AMANHA }).map((a) => a.time), ['09:30', '10:00', '10:30']);
    });
    teste('Reserva cancelada libera o horário; concluída continua ocupando', () => {
      const a = reservar(AMANHA, '10:00');
      store.setStatus(a.id, 'completed');
      igual(livres(AMANHA).includes('10:00'), false);
      store.setStatus(a.id, 'cancelled');
      igual(livres(AMANHA).includes('10:00'), true);
    });
    teste('Reativar um cancelado só funciona se o horário continuar livre', () => {
      const a = reservar(AMANHA, '10:00');
      store.setStatus(a.id, 'cancelled');
      igual(store.setStatus(a.id, 'confirmed').status, 'confirmed');
      store.setStatus(a.id, 'cancelled');
      reservar(AMANHA, '10:00');
      recusa(() => store.setStatus(a.id, 'confirmed'), 'já foi ocupado');
    });
  });

  grupo('Cancelamento pelo site', () => {
    const cancelar = (a, telefone = '(11) 90000-0000') => store.cancelByClient(a.id, telefone, a.code);

    teste('Com exatamente 2 h de antecedência, o cliente cancela', () => {
      const a = reservar(HOJE, '15:00');
      relogio(HOJE, '13:00');
      igual(cancelar(a).status, 'cancelled');
    });
    teste('Com 1 h 59 min de antecedência, o cancelamento é recusado', () => {
      const a = reservar(HOJE, '15:00');
      relogio(HOJE, '13:01');
      recusa(() => cancelar(a), 'só até 2h antes');
      igual(store.getAppointment(a.id).status, 'confirmed');
    });
    teste('O limite de cancelamento muda conforme o painel', () => {
      const a = reservar(AMANHA, '10:00');
      relogio(HOJE, '10:01');
      store.updateSettings({ cancelMinHours: 24 });
      igual(store.canClientCancel(a), false);
      store.updateSettings({ cancelMinHours: 0 });
      relogio(AMANHA, '09:59');
      igual(store.canClientCancel(a), true);
    });
    teste('Horário que já começou não pode ser cancelado, mesmo sem limite', () => {
      const a = reservar(AMANHA, '10:00');
      store.updateSettings({ cancelMinHours: 0 });
      relogio(AMANHA, '10:00');
      igual(store.canClientCancel(a), false);
    });
    teste('Outro telefone não cancela a reserva', () => {
      const a = reservar(AMANHA, '10:00');
      recusa(() => cancelar(a, '11911111111'), 'não encontrado');
    });
    teste('Faltando 1 h 59 min 40 s, o cancelamento é recusado', () => {
      const a = reservar(HOJE, '15:00');
      relogio(HOJE, '13:00:20');
      igual(store.canClientCancel(a), false);
    });
  });

  grupo('Aviso "aberto agora"', () => {
    const aviso = () => availability.openNowInfo();

    teste('Mostra antes de abrir, aberto, em pausa e fechado', () => {
      igual(aviso(), { open: false, label: 'Abre hoje às 09:00' });
      relogio(HOJE, '09:00');
      igual(aviso(), { open: true, label: 'Aberto agora · até 18:00' });
      relogio(HOJE, '12:00');
      igual(aviso(), { open: false, label: 'Em pausa · volta às 13:00' });
      relogio(HOJE, '18:00');
      igual(aviso(), { open: false, label: 'Fechado · abre amanhã às 09:00' });
    });
    teste('Pula dias fechados ao dizer quando abre', () => {
      relogio('2027-06-05', '18:00');
      igual(aviso().label, 'Fechado · abre segunda às 09:00');
    });
    teste('Bloqueio de dia inteiro aparece como fechado', () => {
      bloquear(HOJE);
      relogio(HOJE, '10:00');
      igual(aviso(), { open: false, label: 'Fechado · abre amanhã às 09:00' });
    });
    teste('Durante um bloqueio parcial, mostra quando volta', () => {
      bloquear(HOJE, '10:00', '11:00');
      relogio(HOJE, '10:30');
      igual(aviso(), { open: false, label: 'Em pausa · volta às 11:00' });
      relogio(HOJE, '11:00');
      igual(aviso(), { open: true, label: 'Aberto agora · até 18:00' });
    });
    teste('Bloqueio encostado na pausa conta como uma parada só', () => {
      bloquear(HOJE, '10:00', '12:00');
      relogio(HOJE, '10:30');
      igual(aviso().label, 'Em pausa · volta às 13:00');
    });
    teste('Bloqueio na abertura adia o horário anunciado', () => {
      bloquear(HOJE, '09:00', '10:00');
      igual(aviso().label, 'Abre hoje às 10:00');
      bloquear(AMANHA, '09:00', '11:00');
      relogio(HOJE, '18:00');
      igual(aviso().label, 'Fechado · abre amanhã às 11:00');
    });
    teste('Bloqueio até o fim do expediente aparece como fechado', () => {
      bloquear(HOJE, '15:00', '18:00');
      relogio(HOJE, '15:30');
      igual(aviso(), { open: false, label: 'Fechado · abre amanhã às 09:00' });
    });
  });
})();
