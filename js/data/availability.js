/**
 * Cálculo de disponibilidade: combina horário de funcionamento,
 * intervalo de almoço, bloqueios e agendamentos já existentes.
 */
window.SG = window.SG || {};

SG.availability = (() => {
  const { parseISODate, toISODate, addDays, timeToMin, minToTime, todayISO, nowMinutes } = SG.utils;

  /** Retorna o expediente efetivo de uma data, ou null se fechado/bloqueado o dia todo. */
  function getDaySchedule(dateISO) {
    const day = SG.store.getHours()[parseISODate(dateISO).getDay()];
    if (!day || !day.open) return null;
    const blocks = SG.store.getBlocks().filter((b) => b.date === dateISO);
    if (blocks.some((b) => b.allDay)) return null;
    return { ...day, blocks };
  }

  /** Intervalos ocupados [início, fim) em minutos para a data. */
  function busyRanges(dateISO, schedule, ignoreId) {
    const ranges = [];
    if (schedule.breakStart && schedule.breakEnd) {
      ranges.push([timeToMin(schedule.breakStart), timeToMin(schedule.breakEnd)]);
    }
    schedule.blocks.forEach((b) => ranges.push([timeToMin(b.start), timeToMin(b.end)]));
    SG.store
      .getAppointments({ date: dateISO })
      .filter((a) => a.status !== 'cancelled' && a.id !== ignoreId)
      .forEach((a) => {
        const s = timeToMin(a.time);
        ranges.push([s, s + a.duration]);
      });
    return ranges;
  }

  const overlaps = (s, e, ranges) => ranges.some(([rs, re]) => s < re && e > rs);

  /**
   * Lista horários livres (HH:MM) para um serviço com a duração dada.
   * options.ignoreAdvance: permite horários passados/sem antecedência (uso do painel).
   */
  function getAvailableSlots(dateISO, durationMin, { ignoreId, ignoreAdvance = false } = {}) {
    const schedule = getDaySchedule(dateISO);
    if (!schedule) return [];
    const settings = SG.store.getSettings();
    const step = Number(settings.slotInterval) || 30;
    const start = timeToMin(schedule.start);
    const end = timeToMin(schedule.end);
    const ranges = busyRanges(dateISO, schedule, ignoreId);
    const today = todayISO();
    if (!ignoreAdvance && dateISO < today) return [];
    const minStart = !ignoreAdvance && dateISO === today ? nowMinutes() + (Number(settings.minAdvanceMinutes) || 0) : -1;

    const slots = [];
    for (let m = start; m + durationMin <= end; m += step) {
      if (m < minStart) continue;
      if (!overlaps(m, m + durationMin, ranges)) slots.push(minToTime(m));
    }
    return slots;
  }

  const bookingWindow = () => Number(SG.store.getSettings().bookingWindowDays) || 21;
  /** Último dia que o cliente pode agendar: hoje + bookingWindowDays. */
  const lastBookableDate = () => toISODate(addDays(new Date(), bookingWindow()));

  /**
   * Valida um horário específico. Pelo site, só vale o que a tela oferece
   * (grade, antecedência e limite de dias). O painel (ignoreAdvance) pode
   * usar qualquer horário livre dentro do expediente.
   */
  function isSlotAvailable(dateISO, time, durationMin, opts = {}) {
    if (!opts.ignoreAdvance) {
      return dateISO <= lastBookableDate() && getAvailableSlots(dateISO, durationMin, opts).includes(time);
    }
    const schedule = getDaySchedule(dateISO);
    if (!schedule) return false;
    const s = timeToMin(time);
    if (s < timeToMin(schedule.start) || s + durationMin > timeToMin(schedule.end)) return false;
    return !overlaps(s, s + durationMin, busyRanges(dateISO, schedule, opts.ignoreId));
  }

  /** De hoje até o último dia da janela de agendamento, com os horários livres de cada dia. */
  function getBookableDays(durationMin) {
    const total = bookingWindow();
    const days = [];
    for (let i = 0; i <= total; i++) {
      const iso = toISODate(addDays(new Date(), i));
      const schedule = getDaySchedule(iso);
      const slots = schedule ? getAvailableSlots(iso, durationMin) : [];
      days.push({ iso, open: !!schedule, slots });
    }
    return days;
  }

  /**
   * Primeiro minuto de atendimento a partir de `from`, pulando pausa e
   * bloqueios, ou null se não houver mais atendimento no dia.
   */
  function nextOpenMinute(schedule, from) {
    const closed = schedule.blocks.map((b) => [timeToMin(b.start), timeToMin(b.end)]);
    if (schedule.breakStart && schedule.breakEnd) {
      closed.push([timeToMin(schedule.breakStart), timeToMin(schedule.breakEnd)]);
    }
    let m = Math.max(from, timeToMin(schedule.start));
    let range;
    while ((range = closed.find(([s, e]) => m >= s && m < e))) m = range[1];
    return m < timeToMin(schedule.end) ? m : null;
  }

  /** Status "aberto agora" para a página inicial. */
  function openNowInfo() {
    const today = todayISO();
    const schedule = getDaySchedule(today);
    const now = nowMinutes();
    const next = schedule && nextOpenMinute(schedule, now);
    if (schedule && next !== null) {
      if (next === now) return { open: true, label: `Aberto agora · até ${schedule.end}` };
      if (now < timeToMin(schedule.start)) return { open: false, label: `Abre hoje às ${minToTime(next)}` };
      return { open: false, label: `Em pausa · volta às ${minToTime(next)}` };
    }
    for (let i = 1; i <= 7; i++) {
      const iso = toISODate(addDays(new Date(), i));
      const sch = getDaySchedule(iso);
      const opens = sch && nextOpenMinute(sch, 0);
      if (sch && opens !== null) {
        const label = i === 1 ? 'amanhã' : SG.utils.WEEKDAYS[parseISODate(iso).getDay()].toLowerCase();
        return { open: false, label: `Fechado · abre ${label} às ${minToTime(opens)}` };
      }
    }
    return { open: false, label: 'Fechado' };
  }

  return { getDaySchedule, getAvailableSlots, isSlotAvailable, getBookableDays, openNowInfo };
})();
