/**
 * Página inicial do cliente: apresentação, catálogo de serviços,
 * próximos horários livres, horário de funcionamento e contato.
 */
window.SG = window.SG || {};
SG.views = SG.views || {};

SG.views.home = (() => {
  const { html, money, duration, parseISODate, WEEKDAYS, whatsappLink, relativeDayLabel, formatDateShort } = SG.utils;
  const icon = SG.icon;

  const serviceCard = (svc) => html`
    <article class="service-card">
      <div class="service-card__icon">${icon(svc.icon)}</div>
      <div class="service-card__body">
        <h3 class="service-card__name">${svc.name}</h3>
        <p class="service-card__desc">${svc.description}</p>
        <div class="service-card__meta">
          <span class="price">${money(svc.price)}</span>
          <span class="meta">${icon('clock')} ${duration(svc.duration)}</span>
        </div>
      </div>
      <a class="btn btn--primary btn--sm" href="#/agendar?servico=${svc.id}">Agendar</a>
    </article>`;

  function availabilityPreview() {
    const services = SG.store.getServices();
    if (!services.length) return '';
    const minDuration = Math.min(...services.map((s) => s.duration));
    const days = SG.availability
      .getBookableDays(minDuration)
      .filter((d) => d.slots.length)
      .slice(0, 4);
    if (!days.length) return html`<p class="muted">Sem horários livres nos próximos dias. Fale com a gente pelo WhatsApp.</p>`;
    return html`
      <div class="avail-grid">
        ${days.map((d) => {
          const label = relativeDayLabel(d.iso) || WEEKDAYS[parseISODate(d.iso).getDay()];
          return html`
            <div class="avail-day">
              <div class="avail-day__head">
                <strong>${label}</strong>
                <span class="muted">${formatDateShort(d.iso)} · ${d.slots.length} livres</span>
              </div>
              <div class="avail-day__slots">
                ${d.slots.slice(0, 6).map((t) => html`<a class="slot-chip" href="#/agendar?data=${d.iso}&hora=${t}">${t}</a>`)}
                ${d.slots.length > 6 ? html`<a class="slot-chip slot-chip--more" href="#/agendar?data=${d.iso}">+${d.slots.length - 6}</a>` : ''}
              </div>
            </div>`;
        })}
      </div>`;
  }

  function hoursTable() {
    const hours = SG.store.getHours();
    const order = [1, 2, 3, 4, 5, 6, 0];
    const today = new Date().getDay();
    return html`
      <ul class="hours-list">
        ${order.map((d) => {
          const h = hours[d];
          return html`
            <li class="${d === today ? 'is-today' : ''}">
              <span>${WEEKDAYS[d]}</span>
              <span>${h.open ? `${h.start} – ${h.end}` : 'Fechado'}</span>
            </li>`;
        })}
      </ul>`;
  }

  // Faixa animada com os nomes dos serviços (o grupo é duplicado para o loop ficar contínuo)
  const marquee = (services) => {
    const group = (hidden) => html`
      <div class="marquee__group" ${hidden ? html`aria-hidden="true"` : ''}>
        ${services.map((svc) => html`<span class="marquee__item">${svc.name}</span>`)}
        ${services.map((svc) => html`<span class="marquee__item">${svc.name}</span>`)}
      </div>`;
    return html`<div class="marquee"><div class="marquee__track">${group(false)}${group(true)}</div></div>`;
  };

  function render(el) {
    const s = SG.store.getSettings();
    const services = SG.store.getServices();
    const status = SG.availability.openNowInfo();
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address)}`;

    el.innerHTML = html`
      <section class="hero">
        <div class="container hero__inner">
          <div class="hero__content">
            <span class="status-pill ${status.open ? 'is-open' : ''}"><span class="dot"></span>${status.label}</span>
            <h1 class="hero__title">${s.name}<sup>®</sup></h1>
            <p class="hero__subtitle">${s.tagline}</p>
            <p class="hero__about">${s.about}</p>
            <div class="hero__actions">
              <a class="btn btn--accent btn--lg" href="#/agendar">${icon('calendar')} Agendar horário</a>
              <a class="btn btn--outline-light btn--lg" href="#/meus-agendamentos">Meus agendamentos</a>
            </div>
          </div>
          <figure class="hero__media">
            <img src="assets/barbeiro.jpg" alt="Profissional do ${s.name} sentado na cadeira do estúdio" width="664" height="890" />
            <figcaption class="hero__tag">Barbearia</figcaption>
          </figure>
        </div>
      </section>

      ${services.length ? marquee(services) : ''}

      <section class="section container" id="servicos">
        <div class="section__head">
          <div>
            <span class="eyebrow">Catálogo</span>
            <h2 class="section__title">Serviços e preços</h2>
          </div>
        </div>
        ${services.length
          ? html`<div class="service-grid">${services.map(serviceCard)}</div>`
          : SG.ui.empty({ iconName: 'scissors', title: 'Nenhum serviço disponível no momento' })}
      </section>

      <section class="section container">
        <div class="section__head">
          <div>
            <span class="eyebrow">Disponibilidade</span>
            <h2 class="section__title">Próximos horários livres</h2>
          </div>
          <a class="link-arrow" href="#/agendar">Ver todos ${icon('arrowRight')}</a>
        </div>
        ${availabilityPreview()}
      </section>

      <section class="section container info-grid">
        <div class="card">
          <h3 class="card__title">${icon('clock')} Horário de funcionamento</h3>
          ${hoursTable()}
        </div>
        <div class="card">
          ${s.address
            ? html`
                <h3 class="card__title">${icon('pin')} Onde estamos</h3>
                <p>${s.address}</p>
                <a class="btn btn--ghost btn--sm" href="${mapsUrl}" target="_blank" rel="noopener">${icon('external')} Abrir no mapa</a>`
            : ''}
          <h3 class="card__title ${s.address ? 'mt' : ''}">${icon('phone')} Contato</h3>
          <div class="contact-links">
            ${s.whatsapp ? html`<a class="contact-link" href="${whatsappLink(s.whatsapp, `Olá, ${s.name}!`)}" target="_blank" rel="noopener">${icon('whatsapp')} ${s.whatsapp}</a>` : ''}
            ${s.phone ? html`<a class="contact-link" href="tel:${SG.utils.digits(s.phone)}">${icon('phone')} ${s.phone}</a>` : ''}
            ${s.email ? html`<a class="contact-link" href="mailto:${s.email}">${icon('mail')} ${s.email}</a>` : ''}
            ${s.instagram ? html`<a class="contact-link" href="https://instagram.com/${s.instagram}" target="_blank" rel="noopener">${icon('instagram')} @${s.instagram}</a>` : ''}
            ${s.facebook ? html`<a class="contact-link" href="https://facebook.com/${s.facebook}" target="_blank" rel="noopener">${icon('facebook')} /${s.facebook}</a>` : ''}
          </div>
        </div>
      </section>`.value;
  }

  return { title: 'Início', render };
})();
