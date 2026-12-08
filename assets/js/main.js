(() => {
  'use strict';

  const doc = document;
  const root = doc.documentElement;
  const body = doc.body;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  const $ = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------------- preloader ---------------- */
  const preloader = $('.preloader');
  const countEl = $('.preloader__count span');
  const lineEl = $('.preloader__line span');

  function finishPreloader() {
    if (!preloader || preloader.classList.contains('is-done')) return;
    if (countEl) countEl.textContent = '100';
    if (lineEl) lineEl.style.width = '100%';
    setTimeout(() => {
      preloader.classList.add('is-done');
      root.classList.remove('is-loading');
      body.classList.remove('is-loading');
      revealHero();
    }, 180);
  }

  function runPreloader() {
    if (!preloader || reduce || window.location.protocol === 'file:') {
      if (preloader) preloader.classList.add('is-done');
      root.classList.remove('is-loading');
      body.classList.remove('is-loading');
      revealHero();
      return;
    }
    let value = 0;
    const start = performance.now();
    const duration = 1250;
    const tick = (now) => {
      const p = clamp((now - start) / duration, 0, 1);
      value = Math.round(100 * (1 - Math.pow(1 - p, 3)));
      if (countEl) countEl.textContent = String(value);
      if (lineEl) lineEl.style.width = value + '%';
      if (p < 1) {
        requestAnimationFrame(tick);
      } else {
        finishPreloader();
      }
    };
    requestAnimationFrame(tick);
    setTimeout(finishPreloader, 2600);
  }

  /* ---------------- text splitting ---------------- */
  function splitInto(node, counter) {
    const frag = doc.createDocumentFragment();
    Array.from(node.childNodes).forEach((child) => {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(doc.createTextNode(' '));
            return;
          }
          const word = doc.createElement('span');
          word.className = 'w';
          word.style.setProperty('--i', counter.n++);
          const inner = doc.createElement('i');
          inner.textContent = part;
          word.appendChild(inner);
          frag.appendChild(word);
        });
      } else if (child.nodeType === 1) {
        if (child.tagName === 'BR') {
          frag.appendChild(doc.createElement('br'));
        } else {
          const clone = child.cloneNode(false);
          clone.appendChild(splitInto(child, counter));
          frag.appendChild(clone);
        }
      }
    });
    return frag;
  }

  function splitElement(el) {
    const counter = { n: 0 };
    const frag = splitInto(el, counter);
    el.textContent = '';
    el.appendChild(frag);
    el.classList.add('is-split');
  }

  $$('[data-split]').forEach((el) => {
    if (el.classList.contains('display')) {
      const lines = $$('.display__line', el);
      if (lines.length) {
        lines.forEach((line) => splitElement(line));
        el.classList.add('is-split');
        return;
      }
    }
    splitElement(el);
  });

  /* ---------------- reveal ---------------- */
  const revealEls = $$('[data-reveal]');
  const splitEls = $$('[data-split]');

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    revealEls.forEach((el) => io.observe(el));
    splitEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
    splitEls.forEach((el) => el.classList.add('is-in'));
  }

  function revealHero() {
    $$('.hero [data-reveal], .hero [data-split]').forEach((el, i) => {
      setTimeout(() => el.classList.add('is-in'), 90 * i);
    });
  }

  /* ---------------- scroll progress + nav ---------------- */
  const progress = $('.progress__bar');
  const nav = $('#nav');
  const floatCta = $('[data-float]');
  const contactSection = $('#contact');
  let lastY = window.scrollY;
  let ticking = false;

  function onScroll() {
    const y = window.scrollY;
    const max = doc.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';

    if (nav) {
      nav.classList.toggle('is-scrolled', y > 40);
      const down = y > lastY;
      if (y > 680 && down) nav.classList.add('is-hidden');
      if (!down || y < 200) nav.classList.remove('is-hidden');
    }

    if (floatCta) {
      const contactTop = contactSection ? contactSection.getBoundingClientRect().top : Infinity;
      floatCta.classList.toggle('is-visible', y > 760 && contactTop > window.innerHeight * 0.75);
    }

    updateSteps();
    lastY = y;
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(onScroll);
      ticking = true;
    }
  }, { passive: true });

  /* ---------------- mobile menu ---------------- */
  const burger = $('.nav__burger');
  const mobile = $('#mobile-menu');

  function closeMenu() {
    if (!burger || !mobile) return;
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    mobile.classList.remove('is-open');
    mobile.setAttribute('aria-hidden', 'true');
    body.style.overflow = '';
  }

  if (burger && mobile) {
    burger.addEventListener('click', () => {
      const open = !mobile.classList.contains('is-open');
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      mobile.classList.toggle('is-open', open);
      mobile.setAttribute('aria-hidden', String(!open));
      body.style.overflow = open ? 'hidden' : '';
      if (nav) nav.classList.remove('is-hidden');
    });
    $$('a', mobile).forEach((a) => a.addEventListener('click', closeMenu));
  }

  /* ---------------- smooth anchors ---------------- */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id === '#') return;
      const target = $(id);
      if (!target) return;
      e.preventDefault();
      const offset = nav ? nav.getBoundingClientRect().height + 8 : 0;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    });
  });

  /* ---------------- cursor ---------------- */
  if (fine && !reduce) {
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;

    document.addEventListener('mousemove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (dot) dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
    }, { passive: true });

    (function loopCursor() {
      rx = lerp(rx, mx, 0.16);
      ry = lerp(ry, my, 0.16);
      if (ring) ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      requestAnimationFrame(loopCursor);
    })();

    document.addEventListener('mouseover', (e) => {
      const hit = e.target.closest('a, button, .shot__btn, .dish, .service, input, select, textarea');
      if (cursor) cursor.classList.toggle('is-hover', Boolean(hit));
    });
    document.addEventListener('mousedown', () => cursor && cursor.classList.add('is-down'));
    document.addEventListener('mouseup', () => cursor && cursor.classList.remove('is-down'));
    document.addEventListener('mouseleave', () => cursor && (cursor.style.opacity = '0'));
    document.addEventListener('mouseenter', () => cursor && (cursor.style.opacity = '1'));
  }

  /* ---------------- hero parallax ---------------- */
  const hero = $('.hero');
  const plates = $$('.plate');
  if (hero && plates.length && fine && !reduce) {
    hero.addEventListener('mousemove', (e) => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      plates.forEach((plate) => {
        const depth = Number(plate.dataset.depth || 20);
        plate.style.setProperty('--px', (x * depth).toFixed(2) + 'px');
        plate.style.setProperty('--py', (y * depth).toFixed(2) + 'px');
      });
    });
    hero.addEventListener('mouseleave', () => {
      plates.forEach((plate) => {
        plate.style.setProperty('--px', '0px');
        plate.style.setProperty('--py', '0px');
      });
    });
  }

  /* ---------------- magnetic buttons ---------------- */
  if (fine && !reduce) {
    $$('[data-magnetic]').forEach((el) => {
      el.addEventListener('mousemove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.14}px, ${y * 0.18}px)`;
      });
      el.addEventListener('mouseleave', () => {
        el.style.transform = '';
      });
    });
  }

  /* ---------------- tilt cards ---------------- */
  if (fine && !reduce) {
    $$('.tilt').forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-4px)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* ---------------- progressive images ---------------- */
  const lazyImages = $$('img[data-full]');
  function loadFull(img) {
    if (!img || img.dataset.loaded) return;
    img.dataset.loaded = '1';
    const full = img.dataset.full;
    if (!full) return;
    const pre = new Image();
    pre.onload = () => {
      img.src = full;
      img.classList.add('is-loaded');
    };
    pre.onerror = () => img.classList.add('is-loaded');
    pre.src = full;
  }
  if (lazyImages.length) {
    if ('IntersectionObserver' in window) {
      const lio = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            loadFull(entry.target);
            lio.unobserve(entry.target);
          }
        });
      }, { rootMargin: '700px 0px' });
      lazyImages.forEach((img) => lio.observe(img));
    } else {
      lazyImages.forEach(loadFull);
    }
  }
  /* ---------------- counters ---------------- */
  function animateCount(el) {
    const target = Number(el.dataset.count || 0);
    const decimals = Number(el.dataset.decimals || 0);
    const duration = 1400;
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const value = target * eased;
      el.textContent = decimals
        ? value.toFixed(decimals).replace('.', ',')
        : String(Math.round(value));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  const counters = $$('[data-count]');
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCount(entry.target);
          cio.unobserve(entry.target);
        }
      });
    }, { threshold: 0.5 });
    counters.forEach((el) => cio.observe(el));
  } else {
    counters.forEach(animateCount);
  }

  /* ---------------- filters ---------------- */
  function setupFilter(group, gridSelector) {
    const grid = $(gridSelector);
    if (!group || !grid) return;
    const buttons = $$('.filter', group);
    const items = $$('[data-cat]', grid);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter;
        buttons.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        items.forEach((item) => {
          const show = filter === 'all' || item.dataset.cat === filter;
          if (show) {
            item.classList.remove('is-hidden');
            item.animate(
              [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
              { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'none' }
            );
          } else {
            item.classList.add('is-hidden');
          }
        });
      });
    });
  }

  setupFilter($('[data-filters="menu"]'), '[data-grid="menu"]');
  setupFilter($('[data-filters="gallery"]'), '[data-gallery]');

  /* ---------------- gallery lightbox ---------------- */
  const gallery = $('[data-gallery]');
  const lightbox = $('[data-lightbox]');
  const lbImg = $('[data-lb-img]');
  const lbCap = $('[data-lb-cap]');
  const lbCount = $('[data-lb-count]');
  let lbItems = [];
  let lbIndex = 0;
  let lbToken = 0;
  let lastFocus = null;

  function visibleShots() {
    return $$('.shot', gallery).filter((s) => !s.classList.contains('is-hidden'));
  }

  function renderLb() {
    const shot = lbItems[lbIndex];
    if (!shot) return;
    const img = $('img', shot);
    const cap = $('figcaption', shot);
    if (lbImg && img) {
      const token = ++lbToken;
      lbImg.src = img.dataset.full || img.currentSrc || img.src;
      lbImg.alt = img.alt;
      const original = img.dataset.original;
      if (original) {
        const pre = new Image();
        pre.onload = () => {
          if (token === lbToken) lbImg.src = original;
        };
        pre.src = original;
      }
    }
    if (lbCap && cap) lbCap.textContent = cap.textContent.trim();
    if (lbCount) lbCount.textContent = `${lbIndex + 1} / ${lbItems.length}`;
  }

  function openLb(shot) {
    if (!lightbox) return;
    lbItems = visibleShots();
    lbIndex = Math.max(0, lbItems.indexOf(shot));
    lastFocus = doc.activeElement;
    renderLb();
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    body.classList.add('lb-open');
    const close = $('[data-lb-close]');
    if (close) close.focus();
  }

  function closeLb() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    body.classList.remove('lb-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function stepLb(dir) {
    if (!lbItems.length) return;
    lbIndex = (lbIndex + dir + lbItems.length) % lbItems.length;
    renderLb();
  }

  if (gallery && lightbox) {
    $$('.shot', gallery).forEach((shot) => {
      const btn = $('.shot__btn', shot);
      if (btn) btn.addEventListener('click', () => openLb(shot));
    });
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLb();
    });
    const close = $('[data-lb-close]');
    const prev = $('[data-lb-prev]');
    const next = $('[data-lb-next]');
    if (close) close.addEventListener('click', closeLb);
    if (prev) prev.addEventListener('click', () => stepLb(-1));
    if (next) next.addEventListener('click', () => stepLb(1));
    document.addEventListener('keydown', (e) => {
      if (!lightbox.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeLb();
      if (e.key === 'ArrowLeft') stepLb(-1);
      if (e.key === 'ArrowRight') stepLb(1);
    });
  }

  /* ---------------- reviews carousel ---------------- */
  const carousel = $('[data-carousel]');
  if (carousel) {
    const track = $('[data-track]', carousel);
    const prev = $('[data-prev]', carousel);
    const next = $('[data-next]', carousel);
    const step = () => {
      const card = track && $('.review', track);
      return card ? card.getBoundingClientRect().width + 16 : 360;
    };
    if (prev) prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
    if (next) next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
  }

  /* ---------------- accordion ---------------- */
  $$('.acc').forEach((acc) => {
    const btn = $('.acc__btn', acc);
    const panel = $('.acc__panel', acc);
    if (!btn || !panel) return;
    btn.addEventListener('click', () => {
      const open = acc.classList.contains('is-open');
      $$('.acc').forEach((other) => {
        if (other !== acc) {
          other.classList.remove('is-open');
          const b = $('.acc__btn', other);
          const p = $('.acc__panel', other);
          if (b) b.setAttribute('aria-expanded', 'false');
          if (p) p.style.height = '0px';
        }
      });
      acc.classList.toggle('is-open', !open);
      btn.setAttribute('aria-expanded', String(!open));
      panel.style.height = open ? '0px' : panel.scrollHeight + 'px';
    });
  });

  window.addEventListener('resize', () => {
    $$('.acc.is-open .acc__panel').forEach((panel) => {
      panel.style.height = 'auto';
      const h = panel.scrollHeight;
      panel.style.height = h + 'px';
    });
  });

  /* ---------------- steps progress ---------------- */
  const steps = $('[data-steps]');
  const stepsFill = $('.steps__fill');
  function updateSteps() {
    if (!steps || !stepsFill) return;
    const r = steps.getBoundingClientRect();
    const vh = window.innerHeight;
    const p = clamp((vh * 0.72 - r.top) / (r.height + vh * 0.18), 0, 1);
    stepsFill.style.width = (p * 100).toFixed(1) + '%';
  }

  /* ---------------- form ---------------- */
  const form = $('[data-form]');
  if (form) {
    const phoneInput = $('#f-phone', form);

    const setError = (name, msg) => {
      const err = $(`[data-err="${name}"]`, form);
      const input = form.elements[name];
      if (err) err.textContent = msg || '';
      if (input) input.closest('.field').classList.toggle('has-error', Boolean(msg));
    };

    const validPhone = (value) => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    };

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.elements.name.value.trim();
      const phone = form.elements.phone.value.trim();
      let ok = true;

      if (name.length < 2) {
        setError('name', 'Напишите, как к вам обращаться');
        ok = false;
      } else {
        setError('name', '');
      }

      if (!validPhone(phone)) {
        setError('phone', 'Укажите телефон в формате +7 999 123-45-67');
        ok = false;
      } else {
        setError('phone', '');
      }

      if (!ok) {
        const first = $('.field.has-error input', form);
        if (first) first.focus();
        return;
      }

      const lines = [
        'Здравствуйте! Хочу обсудить событие.',
        '',
        `Имя: ${name}`,
        `Телефон: ${phone}`,
        `Формат: ${form.elements.format.value}`,
        form.elements.date.value ? `Дата: ${form.elements.date.value}` : '',
        form.elements.guests.value ? `Гостей: ${form.elements.guests.value}` : '',
        form.elements.message.value.trim() ? `Комментарий: ${form.elements.message.value.trim()}` : ''
      ].filter(Boolean);

      const url = 'https://wa.me/79994488598?text=' + encodeURIComponent(lines.join('\n'));
      form.classList.add('is-sent');
      setTimeout(() => form.classList.remove('is-sent'), 700);
      window.open(url, '_blank', 'noopener');
    });

    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        if (phoneInput.closest('.field').classList.contains('has-error')) {
          if (validPhone(phoneInput.value)) setError('phone', '');
        }
      });
    }
  }

  /* ---------------- year ---------------- */
  const year = $('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------------- boot ---------------- */
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', runPreloader);
  } else {
    runPreloader();
  }

  window.addEventListener('load', () => {
    setTimeout(finishPreloader, 300);
  });

  onScroll();
})();




