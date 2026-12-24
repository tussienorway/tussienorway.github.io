/* ============================================================================
   Lindal Modul — Felles navigasjon, Arkitektverktøy-popover & mobilmeny (js/nav.js)
   ============================================================================ */
(() => {
  'use strict';

  function positionBelow(trigger, panel) {
    if (!trigger || !panel) return;
    const r = trigger.getBoundingClientRect();
    panel.style.position = 'fixed';
    panel.style.top = Math.round(r.bottom + 8) + 'px';
    const maxLeft = Math.max(12, window.innerWidth - Math.min(340, window.innerWidth - 24) - 12);
    panel.style.left = Math.min(maxLeft, Math.max(12, Math.round(r.left))) + 'px';
    panel.style.right = 'auto';
  }

  function wirePopover(btnId, panelId) {
    const btn = document.getElementById(btnId);
    const panel = document.getElementById(panelId);
    if (!btn || !panel) return;

    const hasNativePopover = Object.hasOwn(HTMLElement.prototype, 'popover');

    if (hasNativePopover) {
      panel.addEventListener('toggle', (ev) => {
        const open = ev.newState === 'open';
        btn.setAttribute('aria-expanded', String(open));
        if (open) positionBelow(btn, panel);
      });
      window.addEventListener('resize', () => {
        if (panel.matches(':popover-open')) positionBelow(btn, panel);
      });
    } else {
      panel.removeAttribute('popover');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = !panel.classList.contains(':popover-open');
        panel.classList.toggle(':popover-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (open) positionBelow(btn, panel);
      });
      document.addEventListener('click', (e) => {
        if (!panel.contains(e.target) && e.target !== btn) {
          panel.classList.remove(':popover-open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          panel.classList.remove(':popover-open');
          btn.setAttribute('aria-expanded', 'false');
        }
      });
    }
  }

  function markCurrentPage() {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const archPages = ['ifc-arkitekt.html', 'jev-arkitekt.html', 'egenskaper.html', 'hjelpemidler.html'];
    document.querySelectorAll('.topbar a[href], #archToolsMenu a[href], #mobileNavMenu a[href]').forEach((a) => {
      const href = (a.getAttribute('href') || '').split('#')[0].toLowerCase() || 'index.html';
      if (href === file) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const archBtn = document.getElementById('archToolsBtn');
    if (archBtn && archPages.includes(file)) {
      archBtn.setAttribute('aria-current', 'page');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    markCurrentPage();
    wirePopover('archToolsBtn', 'archToolsMenu');
    wirePopover('mobileNavBtn', 'mobileNavMenu');
  });
})();
