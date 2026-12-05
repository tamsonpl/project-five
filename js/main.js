/* ==========================================================================
   Global interactions — sticky header, mobile menu, reveal, steps, carousel
   ========================================================================== */

(function () {
  'use strict';

  var header = document.querySelector('[data-header]');

  /* ---------- Sticky header state ---------- */

  if (header) {
    var syncHeader = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
    };
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  /* ---------- Mobile menu ---------- */

  var menuToggle = document.querySelector('[data-menu-toggle]');

  if (header && menuToggle) {
    var closeMenu = function () {
      header.classList.remove('is-menu-open');
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.setAttribute('aria-label', 'باز کردن منو');
    };

    menuToggle.addEventListener('click', function () {
      var isOpen = header.classList.toggle('is-menu-open');
      menuToggle.setAttribute('aria-expanded', String(isOpen));
      menuToggle.setAttribute('aria-label', isOpen ? 'بستن منو' : 'باز کردن منو');
    });

    document.querySelectorAll('[data-menu-link]').forEach(function (link) {
      link.addEventListener('click', closeMenu);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMenu();
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth > 1100) closeMenu();
    });
  }

  /* ---------- Scroll reveal ---------- */

  var revealItems = document.querySelectorAll('[data-reveal]');

  if ('IntersectionObserver' in window && revealItems.length) {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -48px 0px' }
    );

    revealItems.forEach(function (item) {
      revealObserver.observe(item);
    });
  } else {
    revealItems.forEach(function (item) {
      item.classList.add('is-visible');
    });
  }

  /* ---------- Scrollspy for nav links ---------- */

  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav__link'));
  var sections = document.querySelectorAll('main section[id], footer[id]');

  if ('IntersectionObserver' in window && navLinks.length && sections.length) {
    var linkFor = {};
    navLinks.forEach(function (link) {
      var href = link.getAttribute('href') || '';
      if (href.charAt(0) === '#') linkFor[href.slice(1)] = link;
    });

    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var active = linkFor[entry.target.id];
          if (!active) return;
          navLinks.forEach(function (link) {
            link.classList.toggle('is-active', link === active);
          });
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );

    sections.forEach(function (section) {
      spy.observe(section);
    });
  }

  /* ---------- How-it-works thread progress ---------- */

  var steps = document.querySelector('[data-steps]');

  if (steps) {
    var progressTicking = false;

    var updateProgress = function () {
      progressTicking = false;
      var rect = steps.getBoundingClientRect();
      var viewport = window.innerHeight || document.documentElement.clientHeight;
      var start = viewport * 0.86;
      var travel = rect.height + viewport * 0.25;
      var progress = (start - rect.top) / travel;
      progress = Math.min(1, Math.max(0, progress));
      steps.style.setProperty('--p', progress.toFixed(3));
    };

    var requestProgress = function () {
      if (progressTicking) return;
      progressTicking = true;
      window.requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', requestProgress, { passive: true });
    window.addEventListener('resize', requestProgress);
  }

  /* ---------- Portfolio carousel ---------- */

  var carousel = document.querySelector('[data-carousel]');

  if (carousel) {
    var track = carousel.querySelector('.carousel__track');
    var prevButton = document.querySelector('[data-carousel-prev]');
    var nextButton = document.querySelector('[data-carousel-next]');
    var isRtl = track && getComputedStyle(track).direction === 'rtl';

    var cardStep = function () {
      var card = track && track.querySelector('.carousel__item');
      if (!card) return 320;
      var styles = getComputedStyle(track);
      var gap = parseFloat(styles.columnGap || styles.gap || '20') || 20;
      return card.getBoundingClientRect().width + gap;
    };

    var scrollCards = function (direction) {
      if (!track) return;
      var amount = cardStep() * direction;
      track.scrollBy({ left: isRtl ? -amount : amount, behavior: 'smooth' });
    };

    if (prevButton) prevButton.addEventListener('click', function () { scrollCards(-1); });
    if (nextButton) nextButton.addEventListener('click', function () { scrollCards(1); });
  }
})();
