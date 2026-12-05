/* =========================================================================
   ICA - MAIN.JS
   Handles: partial injection (navbar/footer), mobile menu, smooth scroll,
   navbar shrink on scroll, active nav highlighting.
   ========================================================================= */

(function () {
  'use strict';

  /* ─────────────────────────────────────────────────────────────────────
     Resolve base path so partials load whether the page is at:
       /                                  (custom domain root)
       /repo-name/                        (GitHub Pages project site)
       /repo-name/pages/<file>.html       (inner page on Pages)
       file:///.../index.html             (won't work without a server,
                                           but we still try gracefully)
     Strategy: walk UP from the current URL until we reach the project root.
     The project root is wherever index.html lives (one level above /pages/).
     ─────────────────────────────────────────────────────────────────── */
  function basePath() {
    // The 404 pages are served at any address, so they state their base.
    const fixed = document.documentElement.getAttribute('data-base');
    if (fixed) return fixed;
    const path = window.location.pathname;
    // Inside /pages/ - go up one level.
    if (/\/pages\//.test(path)) return '../';
    return './';
  }

  /* The English pages live in a mirror of the site under /en/. For them the
     base path above is the /en/ folder, so they load en/partials/. */
  const isEnglish = document.documentElement.lang === 'en';

  /* ─────────────────────────────────────────────────────────────────────
     AR / EN switch: point each option at the same page in that language.
     ─────────────────────────────────────────────────────────────────── */
  function initLangSwitch() {
    const root = new URL(basePath(), window.location.href);
    const page = window.location.pathname.slice(root.pathname.length);
    document.querySelectorAll('.lang-switch [data-lang]').forEach(a => {
      const lang = a.getAttribute('data-lang');
      const current = (lang === 'en') === isEnglish;
      const url = current
        ? new URL(window.location.href)
        : new URL((lang === 'en' ? 'en/' : '../') + page, root);
      url.search = window.location.search;
      url.hash = window.location.hash;
      a.href = url.href;
      if (current) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  /* ─────────────────────────────────────────────────────────────────────
     Inject a partial (navbar / footer) into a container.
     Uses URL constructor (not string concat) so it works on every host.
     Fallback: render a minimal inline navbar/footer if fetch fails so
     the page never appears as "raw text."
     ─────────────────────────────────────────────────────────────────── */
  async function injectPartial(targetSelector, partialName) {
    const target = document.querySelector(targetSelector);
    if (!target) return;

    // Build the partial URL relative to the CURRENT document URL.
    // new URL('../partials/x', currentUrl) handles every deployment scenario
    // including subpaths like /repo-name/pages/foo.html.
    const partialUrl = new URL(basePath() + 'partials/' + partialName, window.location.href).href;

    try {
      const res = await fetch(partialUrl);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let html = await res.text();

      // Rewrite hrefs, src, and srcset values that came from the partial as
      // bare paths (e.g. href="pages/courses.html" or src="assets/img/logo.png")
      // into URLs relative to the current page.
      const rewrite = (p) => new URL(basePath() + p, window.location.href).href;

      // href + src - single URL value
      html = html.replace(/(href|src)="(?!https?:|mailto:|tel:|#|\/|data:)([^"]+)"/g,
        (m, attr, p1) => attr + '="' + rewrite(p1) + '"');

      // srcset - multiple URLs with descriptors, e.g. "x.png 1x, y.png 2x"
      html = html.replace(/srcset="([^"]+)"/g, (m, value) => {
        const rewritten = value.split(',').map(entry => {
          const trimmed = entry.trim();
          // Split into URL + optional descriptor
          const parts = trimmed.split(/\s+/);
          const url = parts[0];
          const descriptor = parts.slice(1).join(' ');
          // Skip absolute URLs and data URIs
          if (/^(https?:|mailto:|tel:|#|\/|data:)/.test(url)) return trimmed;
          return rewrite(url) + (descriptor ? ' ' + descriptor : '');
        }).join(', ');
        return 'srcset="' + rewritten + '"';
      });
      target.innerHTML = html;
    } catch (err) {
      console.warn('[ICA] Partial fetch failed for ' + partialName + ':', err.message);
      console.warn('[ICA] Tried URL:', partialUrl);
      console.warn('[ICA] If you are opening the file via file:// - partials require a web server. Use GitHub Pages, or run: python3 -m http.server');
      // Fallback: inline minimal markup so the page is still usable.
      injectFallback(target, partialName);
    }
  }

  /* ─────────────────────────────────────────────────────────────────────
     Fallback partials - used only if fetch fails (e.g. file:// protocol
     or partials/ folder didn't deploy). Keeps the page navigable.
     ─────────────────────────────────────────────────────────────────── */
  function injectFallback(target, partialName) {
    const bp = basePath();
    const text = isEnglish ? {
      menu: 'Main menu', openMenu: 'Open menu', brand: 'Intelligent Career Academy', brandSub: '',
      home: 'Home', cta: 'Consultation', rights: 'Intelligent Career Academy. All rights reserved.',
      links: ['Courses', 'Conferences', 'Designs', 'Labs', 'Competitions', 'About Us']
    } : {
      menu: 'القائمة الرئيسية', openMenu: 'فتح القائمة', brand: 'أكاديمية المهن الذكية', brandSub: 'Intelligent Career Academy',
      home: 'الرئيسية', cta: 'طلب استشارة', rights: 'أكاديمية المهن الذكية. جميع الحقوق محفوظة.',
      links: ['الدورات', 'المؤتمرات', 'التصاميم', 'المختبرات', 'المسابقات', 'من نحن']
    };
    if (partialName === 'navbar.html') {
      const ids = ['courses', 'conferences', 'designs', 'labs', 'competitions', 'about'];
      const link = (id, i, cls) => `<a ${cls} href="${bp}pages/${id}.html" data-page="${id}">${text.links[i]}</a>`;
      const cta = `<a class="nav-cta" href="${bp}pages/consultation.html" data-page="consultation">${text.cta}</a>`;
      const sub = text.brandSub ? `<span class="nav-brand-en">${text.brandSub}</span>` : '';
      target.innerHTML = `
        <nav class="navbar" aria-label="${text.menu}">
          <a class="nav-brand" href="${bp}index.html" data-page="home">
            <img class="nav-logo-img" src="${bp}${isEnglish ? '../' : ''}assets/img/logo-mark-nav@1x.png" alt="ICA" width="72" height="29" decoding="async">
            <span class="nav-brand-text">
              <span class="nav-brand-name">${text.brand}</span>
              ${sub}
            </span>
          </a>
          <ul class="nav-links">
            ${ids.map((id, i) => '<li>' + link(id, i, '') + '</li>').join('')}
          </ul>
          <div class="nav-actions">
            ${cta}
            <div class="lang-switch" role="group" aria-label="Language">
              <a data-lang="ar" lang="ar" href="#">AR</a>
              <a data-lang="en" lang="en" href="#">EN</a>
            </div>
            <button class="menu-toggle" aria-label="${text.openMenu}" aria-expanded="false">
              <span></span><span></span><span></span>
            </button>
          </div>
        </nav>
        <div class="mobile-menu" aria-hidden="true">
          <a href="${bp}index.html" data-page="home">${text.home}</a>
          ${ids.map((id, i) => link(id, i, '')).join('')}
          ${cta}
        </div>
      `;
    } else if (partialName === 'footer.html') {
      target.innerHTML = `
        <footer class="footer" role="contentinfo">
          <div class="footer-inner">
            <div class="footer-bottom" style="border-top:none;padding-top:0;justify-content:center;">
              <span>© ${new Date().getFullYear()} ${text.rights}</span>
            </div>
          </div>
        </footer>
      `;
    }
  }

  /* ─────────────────────────────────────────────────────────────────────
     Mobile menu toggle
     ─────────────────────────────────────────────────────────────────── */
  function initMobileMenu() {
    const toggle = document.querySelector('.menu-toggle');
    const overlay = document.querySelector('.mobile-menu');
    if (!toggle || !overlay) return;

    const close = () => {
      toggle.classList.remove('active');
      overlay.classList.remove('open');
      document.body.style.overflow = '';
      toggle.setAttribute('aria-expanded', 'false');
    };
    const open = () => {
      toggle.classList.add('active');
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
      toggle.setAttribute('aria-expanded', 'true');
    };

    toggle.addEventListener('click', () => {
      if (toggle.classList.contains('active')) close();
      else open();
    });
    // Close on link click
    overlay.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
    // Close on Escape
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  /* ─────────────────────────────────────────────────────────────────────
     Navbar shrink on scroll
     ─────────────────────────────────────────────────────────────────── */
  function initNavbarScroll() {
    const navbar = document.querySelector('.navbar');
    if (!navbar) return;
    let ticking = false;
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (window.scrollY > 30) navbar.classList.add('scrolled');
          else navbar.classList.remove('scrolled');
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ─────────────────────────────────────────────────────────────────────
     Mark active page in navbar
     Match on filename (e.g. courses.html → [data-page="courses"]).
     ─────────────────────────────────────────────────────────────────── */
  function markActiveNavLink() {
    const path = window.location.pathname;
    let pageId = 'home';
    if (path.includes('courses')) pageId = 'courses';
    else if (path.includes('conferences')) pageId = 'conferences';
    else if (path.includes('designs')) pageId = 'designs';
    else if (path.includes('labs')) pageId = 'labs';
    else if (path.includes('competitions')) pageId = 'competitions';
    else if (path.includes('about')) pageId = 'about';
    else if (path.includes('consultation')) pageId = 'consultation';
    else if (path.includes('afaq')) pageId = 'afaq';
    else if (path.includes('azar')) pageId = 'azar';

    document.querySelectorAll('[data-page]').forEach(a => {
      if (a.getAttribute('data-page') === pageId) a.classList.add('active');
    });
  }

  /* ─────────────────────────────────────────────────────────────────────
     Smooth-scroll polyfill for in-page anchor links
     ─────────────────────────────────────────────────────────────────── */
  function initSmoothScroll() {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const href = a.getAttribute('href');
      if (href === '#' || href.length < 2) return;
      const target = document.querySelector(href);
      if (!target) return;
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: 'smooth' });
    });
  }

  /* ─────────────────────────────────────────────────────────────────────
     Coming-Soon: pull "from" param to enrich back-link copy
     ─────────────────────────────────────────────────────────────────── */
  function initComingSoonContext() {
    const ctxEl = document.querySelector('[data-coming-context]');
    if (!ctxEl) return;
    const params = new URLSearchParams(window.location.search);
    const from = params.get('from');
    if (!from) return;
    const labelMap = isEnglish ? {
      courses: 'Courses',
      conferences: 'Conferences',
      labs: 'Labs',
      designs: 'Designs',
      competitions: 'Competitions',
      afaq: 'Afaq Program',
      azar: 'Azar Program'
    } : {
      courses: 'الدورات',
      conferences: 'المؤتمرات',
      labs: 'المختبرات',
      designs: 'التصاميم',
      competitions: 'المسابقات',
      afaq: 'برنامج آفاق',
      azar: 'برنامج آزار'
    };
    const label = labelMap[from];
    if (label) ctxEl.textContent = label;
  }

  /* ─────────────────────────────────────────────────────────────────────
     Init
     ─────────────────────────────────────────────────────────────────── */
  async function init() {
    // Inject partials in parallel, then init the rest.
    await Promise.all([
      injectPartial('[data-include="navbar"]', 'navbar.html'),
      injectPartial('[data-include="footer"]', 'footer.html')
    ]);
    initLangSwitch();
    initMobileMenu();
    initNavbarScroll();
    markActiveNavLink();
    initSmoothScroll();
    initComingSoonContext();

    // Tell other scripts that partials are loaded
    document.dispatchEvent(new CustomEvent('ica:ready'));
  }

  window.addEventListener('hashchange', initLangSwitch);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
