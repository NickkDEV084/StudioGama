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

  function isSlotAvailable(dateISO, time, durationMin, opts = {}) {
    const schedule = getDaySchedule(dateISO);
    if (!schedule) return false;
    const s = timeToMin(time);
    if (s < timeToMin(schedule.start) || s + durationMin > timeToMin(schedule.end)) return false;
    if (!opts.ignoreAdvance) {
      const settings = SG.store.getSettings();
      const today = todayISO();
      if (dateISO < today) return false;
      if (dateISO === today && s < nowMinutes() + (Number(settings.minAdvanceMinutes) || 0)) return false;
    }
    return !overlaps(s, s + durationMin, busyRanges(dateISO, schedule, opts.ignoreId));
  }

  /** Próximos dias dentro da janela de agendamento, com contagem de horários livres. */
  function getBookableDays(durationMin) {
    const settings = SG.store.getSettings();
    const total = Number(settings.bookingWindowDays) || 21;
    const days = [];
    for (let i = 0; i < total; i++) {
      const iso = toISODate(addDays(new Date(), i));
      const schedule = getDaySchedule(iso);
      const slots = schedule ? getAvailableSlots(iso, durationMin) : [];
      days.push({ iso, open: !!schedule, slots });
    }
    return days;
  }

  /** Status "aberto agora" para a página inicial. */
  function openNowInfo() {
    const today = todayISO();
    const schedule = getDaySchedule(today);
    const now = nowMinutes();
    if (schedule) {
      const s = timeToMin(schedule.start);
      const e = timeToMin(schedule.end);
      const inBreak = schedule.breakStart && now >= timeToMin(schedule.breakStart) && now < timeToMin(schedule.breakEnd);
      if (now >= s && now < e && !inBreak) return { open: true, label: `Aberto agora · até ${schedule.end}` };
      if (inBreak) return { open: false, label: `Em pausa · volta às ${schedule.breakEnd}` };
      if (now < s) return { open: false, label: `Abre hoje às ${schedule.start}` };
    }
    for (let i = 1; i <= 7; i++) {
      const iso = toISODate(addDays(new Date(), i));
      const sch = getDaySchedule(iso);
      if (sch) {
        const label = i === 1 ? 'amanhã' : SG.utils.WEEKDAYS[parseISODate(iso).getDay()].toLowerCase();
        return { open: false, label: `Fechado · abre ${label} às ${sch.start}` };
      }
    }
    return { open: false, label: 'Fechado' };
  }

  return { getDaySchedule, getAvailableSlots, isSlotAvailable, getBookableDays, openNowInfo };
})();
