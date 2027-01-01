/**
 * Utilitários gerais: datas, formatação, máscara de telefone e
 * um mini "template engine" seguro (escapa interpolações por padrão).
 */
window.SG = window.SG || {};

SG.utils = (() => {
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- Datas ---------- */
  const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISODate = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const addDays = (date, n) => {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    return d;
  };
  const todayISO = () => toISODate(new Date());
  const startOfWeek = (date) => {
    const d = new Date(date);
    const diff = (d.getDay() + 6) % 7; // segunda-feira como início
    d.setDate(d.getDate() - diff);
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const timeToMin = (t) => {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + m;
  };
  const minToTime = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
  const nowMinutes = () => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  };
  /** Compara data+hora do agendamento com o momento atual. */
  const isPast = (dateISO, time) => {
    const today = todayISO();
    if (dateISO !== today) return dateISO < today;
    return timeToMin(time) <= nowMinutes();
  };
  /** Minutos completos que faltam (arredonda para baixo: 1h59min40s conta como 119). */
  const minutesUntil = (dateISO, time) => {
    const target = parseISODate(dateISO);
    target.setMinutes(timeToMin(time));
    return Math.floor((target - new Date()) / 60000);
  };

  const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  const formatDateLong = (iso) =>
    parseISODate(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const formatDateShort = (iso) => {
    const d = parseISODate(iso);
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  };
  const formatDateFull = (iso) => parseISODate(iso).toLocaleDateString('pt-BR');
  const relativeDayLabel = (iso) => {
    const today = todayISO();
    if (iso === today) return 'Hoje';
    if (iso === toISODate(addDays(new Date(), 1))) return 'Amanhã';
    if (iso === toISODate(addDays(new Date(), -1))) return 'Ontem';
    return null;
  };

  /* ---------- Formatação ---------- */
  const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const duration = (min) => {
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}h${pad(m)}` : `${h}h`;
  };
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const formatPhone = (s) => {
    const d = digits(s).slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  };
  const isValidPhone = (s) => {
    const d = digits(s);
    return d.length === 10 || d.length === 11;
  };
  const whatsappLink = (phone, text = '') => {
    let d = digits(phone);
    if (d.length <= 11) d = `55${d}`;
    return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
  };
  const initials = (name) =>
    String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join('')
      .toUpperCase();

  /* ---------- IDs ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const shortCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    // O código autoriza o cancelamento, então precisa ser imprevisível. 32 letras dividem 256 sem sobra.
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => chars[n % chars.length]).join('');
  };

  /* ---------- Template seguro ---------- */
  class Raw {
    constructor(value) {
      this.value = value;
    }
    toString() {
      return this.value;
    }
  }
  const raw = (v) => new Raw(v);
  const escapeHtml = (s) =>
    String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const renderValue = (v) => {
    if (v instanceof Raw) return v.value;
    if (Array.isArray(v)) return v.map(renderValue).join('');
    if (v === null || v === undefined || v === false) return '';
    return escapeHtml(v);
  };
  /** Tagged template: html`<p>${userText}</p>` escapa userText automaticamente. */
  const html = (strings, ...values) =>
    raw(strings.reduce((acc, str, i) => acc + str + (i < values.length ? renderValue(values[i]) : ''), ''));

  /* ---------- DOM ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const formToObject = (form) => {
    const data = {};
    new FormData(form).forEach((v, k) => {
      data[k] = typeof v === 'string' ? v.trim() : v;
    });
    return data;
  };
  const attachPhoneMask = (input) => {
    if (!input) return;
    input.addEventListener('input', () => {
      input.value = formatPhone(input.value);
    });
  };
  const parseQuery = (qs) => {
    const out = {};
    new URLSearchParams(qs || '').forEach((v, k) => {
      out[k] = v;
    });
    return out;
  };

  return {
    pad,
    toISODate,
    parseISODate,
    addDays,
    todayISO,
    startOfWeek,
    timeToMin,
    minToTime,
    nowMinutes,
    isPast,
    minutesUntil,
    WEEKDAYS,
    WEEKDAYS_SHORT,
    MONTHS_SHORT,
    formatDateLong,
    formatDateShort,
    formatDateFull,
    relativeDayLabel,
    money,
    duration,
    digits,
    formatPhone,
    isValidPhone,
    whatsappLink,
    initials,
    uid,
    shortCode,
    raw,
    html,
    escapeHtml,
    $,
    $$,
    formToObject,
    attachPhoneMask,
    parseQuery,
  };
})();
