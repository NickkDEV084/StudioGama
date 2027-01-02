/**
 * Camada de dados: persistência em localStorage + regras de negócio
 * (CRUD de serviços, agenda, bloqueios, configurações e clientes).
 * Todas as telas leem e escrevem apenas por aqui.
 */
window.SG = window.SG || {};

SG.store = (() => {
  const KEY = 'studiogama:data';
  const { uid, shortCode, digits, formatPhone, todayISO, isPast } = SG.utils;
  const listeners = new Set();
  const saveErrorListeners = new Set();
  let state = null;
  let saved = null; // último estado bom, para desfazer uma gravação que falhou
  /** Tamanho máximo dos textos digitados em um agendamento. */
  const LIMITS = { name: 80, notes: 300 };

  /* ---------- Persistência ---------- */
  function load() {
    try {
      state = JSON.parse(localStorage.getItem(KEY));
    } catch (e) {
      state = null;
    }
    if (!state || state.version !== SG.seed.SCHEMA_VERSION) {
      state = SG.seed.create();
      persist();
    }
    // Garante novas chaves de configuração em dados antigos.
    const defaults = SG.seed.create().settings;
    state.settings = { ...defaults, ...state.settings };
    // Troca só os contatos fictícios antigos; o que foi editado no painel fica como está.
    Object.entries(SG.seed.OLD_CONTACTS).forEach(([key, old]) => {
      if (state.settings[key] === old) state.settings[key] = defaults[key];
    });
    // Dados de quando havia Facebook: remove o campo e, só nessa vez, preenche o Instagram vazio.
    if ('facebook' in state.settings) {
      delete state.settings.facebook;
      if (!state.settings.instagram) state.settings.instagram = defaults.instagram;
      persist();
    }
    saved = JSON.stringify(state);
  }

  function persist() {
    try {
      const json = JSON.stringify(state);
      localStorage.setItem(KEY, json);
      saved = json;
      return true;
    } catch (e) {
      console.error('Não foi possível salvar os dados', e);
      return false;
    }
  }

  /** Salva e avisa as telas. Se a gravação falhar, desfaz a mudança e lança um erro. */
  function commit() {
    const ok = persist();
    if (!ok) state = JSON.parse(saved);
    listeners.forEach((fn) => fn(state));
    if (!ok) {
      const error = new Error('Não foi possível salvar: o armazenamento deste navegador está cheio ou bloqueado.');
      saveErrorListeners.forEach((fn) => fn(error));
      throw error;
    }
  }

  const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  const onSaveError = (fn) => saveErrorListeners.add(fn);

  // Sincroniza entre abas abertas (ex.: cliente e painel lado a lado).
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      load();
      listeners.forEach((fn) => fn(state));
    }
  });

  const clone = (o) => JSON.parse(JSON.stringify(o));

  /* ---------- Configurações ---------- */
  const getSettings = () => state.settings;
  const updateSettings = (patch) => {
    state.settings = { ...state.settings, ...patch };
    commit();
  };

  /* ---------- Serviços ---------- */
  const getServices = ({ includeInactive = false } = {}) =>
    state.services.filter((s) => includeInactive || s.active);
  const getService = (id) => state.services.find((s) => s.id === id);
  const saveService = (data) => {
    const svc = {
      name: data.name,
      description: data.description || '',
      price: Number(data.price) || 0,
      duration: Number(data.duration) || 30,
      icon: data.icon || 'scissors',
      active: data.active !== false,
    };
    if (data.id) {
      const idx = state.services.findIndex((s) => s.id === data.id);
      state.services[idx] = { ...state.services[idx], ...svc };
    } else {
      state.services.push({ id: `svc-${uid()}`, ...svc });
    }
    commit();
  };
  const deleteService = (id) => {
    // Agendamentos guardam nome/preço/duração, então o histórico não se perde.
    state.services = state.services.filter((s) => s.id !== id);
    commit();
  };
  const toggleService = (id) => {
    const svc = getService(id);
    if (svc) {
      svc.active = !svc.active;
      commit();
    }
  };

  /* ---------- Horários e bloqueios ---------- */
  const getHours = () => state.hours;
  const setHours = (hours) => {
    state.hours = clone(hours);
    commit();
  };
  const getBlocks = () => [...state.blocks].sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
  const addBlock = (block) => {
    state.blocks.push({ id: uid(), ...block });
    commit();
  };
  const removeBlock = (id) => {
    state.blocks = state.blocks.filter((b) => b.id !== id);
    commit();
  };

  /* ---------- Agendamentos ---------- */
  const sortAppts = (list) => list.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const getAppointments = ({ from, to, date, status, phone } = {}) =>
    sortAppts(
      state.appointments.filter((a) => {
        if (date && a.date !== date) return false;
        if (from && a.date < from) return false;
        if (to && a.date > to) return false;
        if (status && a.status !== status) return false;
        if (phone && digits(a.clientPhone) !== digits(phone)) return false;
        return true;
      })
    );
  const getAppointment = (id) => state.appointments.find((a) => a.id === id);

  /**
   * Cria um agendamento validando novamente a disponibilidade
   * (evita conflito caso o horário tenha sido ocupado nesse meio tempo).
   */
  function createAppointment({ serviceId, date, time, clientName, clientPhone, notes = '', source = 'online' }) {
    const svc = getService(serviceId);
    if (!svc) throw new Error('Serviço não encontrado.');
    if (!clientName || clientName.trim().length < 2) throw new Error('Informe seu nome.');
    if (clientName.length > LIMITS.name) throw new Error(`O nome pode ter até ${LIMITS.name} caracteres.`);
    if (notes.length > LIMITS.notes) throw new Error(`As observações podem ter até ${LIMITS.notes} caracteres.`);
    if (!SG.utils.isValidPhone(clientPhone)) throw new Error('Informe um telefone válido com DDD.');
    const ignoreAdvance = source !== 'online';
    if (!SG.availability.isSlotAvailable(date, time, svc.duration, { ignoreAdvance })) {
      throw new Error('Esse horário acabou de ficar indisponível. Escolha outro, por favor.');
    }
    const now = new Date().toISOString();
    const appt = {
      id: uid(),
      code: shortCode(),
      serviceId: svc.id,
      serviceName: svc.name,
      price: svc.price,
      duration: svc.duration,
      date,
      time,
      clientName: clientName.trim(),
      clientPhone: formatPhone(clientPhone),
      notes,
      status: 'confirmed',
      source,
      createdAt: now,
      updatedAt: now,
    };
    state.appointments.push(appt);
    commit();
    return appt;
  }

  function setStatus(id, status, extra = {}) {
    const appt = getAppointment(id);
    if (!appt) throw new Error('Agendamento não encontrado.');
    if (status === 'confirmed' && appt.status === 'cancelled') {
      // Reativar: o horário precisa continuar livre.
      if (!SG.availability.isSlotAvailable(appt.date, appt.time, appt.duration, { ignoreId: id, ignoreAdvance: true })) {
        throw new Error('O horário já foi ocupado por outro agendamento.');
      }
    }
    Object.assign(appt, { status, updatedAt: new Date().toISOString() }, extra);
    commit();
    return appt;
  }

  /** Regras de cancelamento pelo próprio cliente. */
  function canClientCancel(appt) {
    if (appt.status !== 'confirmed' || isPast(appt.date, appt.time)) return false;
    const limit = (state.settings.cancelMinHours || 0) * 60;
    return SG.utils.minutesUntil(appt.date, appt.time) >= limit;
  }

  /** Exige o código da reserva: o telefone de outra pessoa é fácil de descobrir. */
  function cancelByClient(id, phone, code) {
    const appt = getAppointment(id);
    if (!appt || digits(appt.clientPhone) !== digits(phone)) throw new Error('Agendamento não encontrado.');
    if (!canClientCancel(appt)) {
      throw new Error(`Cancelamentos online só até ${state.settings.cancelMinHours}h antes. Fale conosco pelo WhatsApp.`);
    }
    if (String(code || '').trim().toUpperCase() !== appt.code) {
      throw new Error('Código incorreto. Confira o código recebido ao agendar.');
    }
    return setStatus(id, 'cancelled', { cancelledBy: 'client' });
  }

  /* ---------- Clientes (derivados do histórico) ---------- */
  function getClients() {
    const map = new Map();
    const today = todayISO();
    sortAppts([...state.appointments]).forEach((a) => {
      const key = digits(a.clientPhone);
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: a.clientName,
          phone: a.clientPhone,
          visits: 0,
          cancelled: 0,
          spent: 0,
          lastVisit: null,
          nextAppointment: null,
          firstSeen: a.date,
          appointments: [],
        });
      }
      const c = map.get(key);
      c.name = a.clientName; // nome mais recente
      c.appointments.push(a);
      if (a.status === 'completed') {
        c.visits += 1;
        c.spent += a.price;
        c.lastVisit = a.date;
      }
      if (a.status === 'cancelled') c.cancelled += 1;
      if (a.status === 'confirmed' && a.date >= today && !c.nextAppointment) c.nextAppointment = a;
    });
    return [...map.values()].sort((a, b) => (b.lastVisit || '').localeCompare(a.lastVisit || '') || a.name.localeCompare(b.name));
  }

  /* ---------- Utilitários de dados ---------- */
  /** Backup sem o PIN, porque o arquivo costuma ser enviado ou guardado fora do aparelho. */
  const exportData = () => {
    const { adminPin, pinChangedAt, ...settings } = state.settings;
    return JSON.stringify({ ...state, settings }, null, 2);
  };
  const reset = () => {
    state = SG.seed.create();
    commit();
  };

  load();

  return {
    LIMITS,
    subscribe,
    onSaveError,
    getSettings,
    updateSettings,
    getServices,
    getService,
    saveService,
    deleteService,
    toggleService,
    getHours,
    setHours,
    getBlocks,
    addBlock,
    removeBlock,
    getAppointments,
    getAppointment,
    createAppointment,
    setStatus,
    canClientCancel,
    cancelByClient,
    getClients,
    exportData,
    reset,
  };
})();
