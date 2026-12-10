// ==========================================================================
// GSWORLD TOTAL ERP SYSTEM — Theme & Liquid Jelly Motion Engine
// File: js/theme-motion.js
// Implements DESIGN_SYSTEM.md:
//   - Dark Glass (default) / Light Glass toggle persisted in localStorage
//   - Ambient glowing orbs layer
//   - Sidebar Liquid Jelly Active Pill (Stretch -> Squash -> Elastic Wobble)
//   - Segmented Tabs Horizontal Liquid Jelly Slider
//   - Tactile .jelly-pop click bounce
//   - Blur-to-focus page/tab reveal + staggered card cascade
//   - KPI rolling count-up helper (window.animateCountEl)
// ==========================================================================

(function (window, document) {
  'use strict';

  const THEME_STORAGE_KEY = 'gsworld_erp_theme_v2';
  const NAV_PILL_PREV_KEY = 'gsworld_erp_nav_pill_prev_v1';
  const REDUCED_MOTION = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------------------
  // 1. Theme State Management (light-glass default / dark-glass toggle)
  // ------------------------------------------------------------------------
  function getTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light-glass' || saved === 'dark-glass') return saved;
    } catch (_) {}
    return 'light-glass';
  }

  function isEmbeddedChildFrame() {
    if (document.documentElement.classList.contains('erp-embedded')) return true;
    try {
      if (window.name === 'erpContentFrame') return true;
    } catch (_) {}
    try {
      if (new URLSearchParams(window.location.search).get('embed') === '1') return true;
    } catch (_) {}
    try {
      if (window.frameElement && window.frameElement.id === 'erpContentFrame') return true;
    } catch (_) {}
    return false;
  }

  function applyTheme(theme, persist = true) {
    const valid = theme === 'dark-glass' ? 'dark-glass' : 'light-glass';
    document.documentElement.setAttribute('data-theme', valid);
    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, valid);
      } catch (_) {}
    }
    syncThemeToggles(valid);

    // Sync embedded 3D Map / Inventory Status iframe inside inventory.html immediately
    const inv3dFrame = document.getElementById('erpInventory3dIframe');
    if (inv3dFrame && inv3dFrame.contentWindow) {
      try {
        inv3dFrame.contentWindow.postMessage({ type: 'ERP_THEME_CHANGE', theme: valid }, '*');
      } catch (_) {}
    }

    // Sync right-side module iframe immediately on the exact same frame
    const contentFrame = document.getElementById('erpContentFrame');
    if (contentFrame) {
      let appliedDirect = false;
      try {
        const fw = contentFrame.contentWindow;
        const fd = contentFrame.contentDocument;
        if (fw && fw.GSThemeMotion && typeof fw.GSThemeMotion.applyTheme === 'function') {
          fw.GSThemeMotion.applyTheme(valid, false);
          appliedDirect = true;
        } else if (fd && fd.documentElement) {
          fd.documentElement.setAttribute('data-theme', valid);
          appliedDirect = true;
        }
      } catch (_) {}
      if (!appliedDirect) {
        try {
          contentFrame.contentWindow?.postMessage({ type: 'ERP_SHELL_CMD', action: 'theme', theme: valid }, '*');
        } catch (_) {}
      }
    }
  }

  function syncThemeToggles(theme) {
    const isDark = theme === 'dark-glass';
    document.querySelectorAll('input[data-theme-toggle="true"]').forEach((input) => {
      if (input.checked !== isDark) input.checked = isDark;
    });
    document.querySelectorAll('[data-theme-label="true"]').forEach((lbl) => {
      const en = isDark ? 'Dark glass' : 'Light glass';
      const ko = isDark ? 'Dark glass' : 'Light glass';
      lbl.textContent = window.L ? window.L(en, ko) : en;
    });
  }

  // Apply immediately in case inline head script wasn't run
  applyTheme(getTheme(), false);

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY && e.newValue) {
      applyTheme(e.newValue, false);
    }
  });

  // ------------------------------------------------------------------------
  // 2. Ambient Orbs & Theme Switch Mounting
  // ------------------------------------------------------------------------
  function ensureAmbientBg() {
    if (isEmbeddedChildFrame()) return;
    if (!document.body || document.querySelector('.ambient-bg')) return;
    const wrap = document.createElement('div');
    wrap.className = 'ambient-bg';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<span class="ambient-orb orb-1"></span><span class="ambient-orb orb-2"></span>';
    document.body.insertBefore(wrap, document.body.firstChild);
  }

  function mountThemeToggle() {
    if (isEmbeddedChildFrame()) return;
    const isDark = getTheme() === 'dark-glass';

    // ERP Sidebar Controls Row: Theme Toggle + Language Toggle side-by-side (above .sidebar-footer)
    const sidebar = document.querySelector('.sidebar');
    if (sidebar && !sidebar.querySelector('.sidebar-controls-row')) {
      const curLang = (window.ERPI18n && typeof window.ERPI18n.getLang === 'function')
        ? window.ERPI18n.getLang()
        : (localStorage.getItem('gsworld_erp_lang_v1') || 'en');
      const langText = curLang === 'ko' ? '한/EN' : 'EN/KR';

      const row = document.createElement('div');
      row.className = 'sidebar-controls-row';
      row.innerHTML = `
        <div class="sidebar-theme-panel">
          <div class="sidebar-theme-label">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
            </svg>
            <span data-theme-label="true">${isDark ? 'Dark glass' : 'Light glass'}</span>
          </div>
          <label class="toggle-switch" title="Toggle Dark Glass / Light Glass">
            <input type="checkbox" data-theme-toggle="true" ${isDark ? 'checked' : ''} aria-label="Toggle Dark Glass theme">
            <span class="toggle-slider"></span>
          </label>
        </div>
        <button type="button" class="sidebar-lang-btn" id="btnToggleLang" title="Switch Language (English / 한국어)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="m5 8 6 6"></path>
            <path d="m4 14 6-6 2-3"></path>
            <path d="M2 5h12"></path>
            <path d="M7 2h1"></path>
            <path d="m22 22-5-10-5 10"></path>
            <path d="M14 18h6"></path>
          </svg>
          <span class="lang-label">${langText}</span>
        </button>
      `;
      const footer = sidebar.querySelector('.sidebar-footer');
      if (footer) {
        sidebar.insertBefore(row, footer);
      } else {
        sidebar.appendChild(row);
      }

      const langBtn = row.querySelector('#btnToggleLang');
      if (langBtn && !langBtn.dataset.boundLangToggle) {
        langBtn.dataset.boundLangToggle = '1';
        langBtn.addEventListener('click', () => {
          if (window.ERPI18n && typeof window.ERPI18n.toggleLang === 'function') {
            window.ERPI18n.toggleLang();
          }
          const nextLang = (window.ERPI18n && typeof window.ERPI18n.getLang === 'function')
            ? window.ERPI18n.getLang()
            : 'en';
          const lbl = langBtn.querySelector('.lang-label');
          if (lbl) lbl.textContent = nextLang === 'ko' ? '한/EN' : 'EN/KR';
        });
      }
    }

    // Customer Portal Topbar Toggle (portal.html)
    const portalControls = document.querySelector('.portal-auth-controls');
    if (portalControls && !portalControls.querySelector('.portal-theme-pill')) {
      const pill = document.createElement('div');
      pill.className = 'portal-theme-pill';
      pill.innerHTML = `
        <span data-theme-label="true">${isDark ? 'Dark glass' : 'Light glass'}</span>
        <label class="toggle-switch" title="Toggle Dark Glass / Light Glass">
          <input type="checkbox" data-theme-toggle="true" ${isDark ? 'checked' : ''} aria-label="Toggle Dark Glass theme">
          <span class="toggle-slider"></span>
        </label>
      `;
      portalControls.insertBefore(pill, portalControls.firstChild);
    }

    document.querySelectorAll('input[data-theme-toggle="true"]').forEach((input) => {
      if (input.dataset.boundThemeToggle) return;
      input.dataset.boundThemeToggle = '1';
      input.addEventListener('change', () => {
        applyTheme(input.checked ? 'dark-glass' : 'light-glass', true);
      });
    });
  }

  // ------------------------------------------------------------------------
  // 2.5. Shared Tactile .jelly-pop Helper (Spec 7-3)
  // ------------------------------------------------------------------------
  function triggerJellyPop(el) {
    if (!el || REDUCED_MOTION() || el.disabled) return;
    el.classList.remove('jelly-pop');
    void el.offsetWidth;
    el.classList.add('jelly-pop');
    clearTimeout(el._jellyTimer);
    el._jellyTimer = setTimeout(() => el.classList.remove('jelly-pop'), 520);
  }

  // ------------------------------------------------------------------------
  // 3. Sidebar Liquid Jelly Active Pill + Smooth GPU-Only Glide
  // ------------------------------------------------------------------------
  let navPillAnim = null;
  let navPillGeom = null;
  let navPillInitialized = false;

  function ensureNavPill() {
    const navEl = document.getElementById('sidebarNavMenu');
    if (!navEl) return null;
    let pill = document.getElementById('navActivePill');
    if (!pill) {
      pill = document.createElement('div');
      pill.id = 'navActivePill';
      pill.className = 'nav-active-pill';
      pill.setAttribute('aria-hidden', 'true');
      navEl.insertBefore(pill, navEl.firstChild);
    }
    navEl.classList.add('has-jelly-pill');
    return pill;
  }

  function isCrossPageAnchor(el) {
    if (!el || el.tagName !== 'A') return false;
    const rawHref = el.getAttribute('href') || '';
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('javascript:')) return false;
    if (el.target && el.target !== '_self') return false;
    try {
      const targetUrl = new URL(el.href, window.location.href);
      return targetUrl.origin === window.location.origin && targetUrl.pathname !== window.location.pathname;
    } catch (_) {
      return false;
    }
  }

  function positionNavPill(animate = true, explicitFrom = null) {
    const navEl = document.getElementById('sidebarNavMenu');
    const pill = ensureNavPill();
    document.documentElement.classList.remove('nav-pill-pending');
    if (!navEl || !pill) return;

    const activeBtn = navEl.querySelector('.nav-item.active');
    if (!activeBtn) {
      pill.classList.remove('ready');
      return;
    }

    const toTop = activeBtn.offsetTop;
    const toHeight = activeBtn.offsetHeight;
    if (toHeight <= 0) return;

    // Do NOT interrupt an active glide that is already heading to the exact same destination
    if (navPillAnim && navPillGeom && Math.abs(navPillGeom.top - toTop) < 2 && Math.abs(navPillGeom.height - toHeight) < 2) {
      return;
    }

    // Resolve starting position in the CURRENT page's layout when fromModule is known
    let fromTop = navPillGeom ? navPillGeom.top : toTop;
    let fromHeight = navPillGeom ? navPillGeom.height : toHeight;
    if (explicitFrom) {
      let matchedStartEl = null;
      if (explicitFrom.fromModule) {
        matchedStartEl = navEl.querySelector(`.nav-item[data-module="${CSS.escape ? CSS.escape(explicitFrom.fromModule) : explicitFrom.fromModule}"]`);
      }
      if (matchedStartEl && matchedStartEl.offsetHeight > 0 && !matchedStartEl.classList.contains('hidden')) {
        fromTop = matchedStartEl.offsetTop;
        fromHeight = matchedStartEl.offsetHeight;
      } else if (typeof explicitFrom.top === 'number') {
        fromTop = explicitFrom.top;
        fromHeight = typeof explicitFrom.height === 'number' && explicitFrom.height > 0 ? explicitFrom.height : toHeight;
      }
    }

    if (navPillAnim) {
      const navRect = navEl.getBoundingClientRect();
      const pillRect = pill.getBoundingClientRect();
      if (pillRect.height > 0) {
        fromTop = pillRect.top - navRect.top + navEl.scrollTop;
        fromHeight = pillRect.height;
      }
      navPillAnim.cancel();
      navPillAnim = null;
    }

    const finalTransform = `translate3d(0, ${toTop}px, 0) scale3d(1, 1, 1)`;

    const commitFinal = () => {
      pill.style.height = `${toHeight}px`;
      pill.style.transform = finalTransform;
      pill.classList.add('ready');
      pill.classList.remove('gliding');
      navPillGeom = { top: toTop, height: toHeight };
    };

    const dy = toTop - fromTop;
    const dist = Math.abs(dy);
    if (!animate || REDUCED_MOTION() || (!navPillGeom && !explicitFrom) || dist < 1 || typeof pill.animate !== 'function') {
      commitFinal();
      return;
    }

    const movingDown = dy > 0;
    // Pure GPU-composited transform-only liquid jelly motion (zero layout reflows per frame)
    const stretchScaleY = Math.min(1.38, Math.max(1.12, 1 + dist / (toHeight * 7.5)));
    const midY = fromTop + dy * 0.44;
    const overshootY = movingDown ? 3.5 : -3.5;
    const reboundY = movingDown ? -1.4 : 1.4;
    const duration = Math.min(480, Math.max(320, Math.round(300 + dist * 0.42)));

    // Pre-commit final inline geometry BEFORE starting WAAPI so onfinish never flickers back
    pill.style.height = `${toHeight}px`;
    pill.style.transform = finalTransform;
    pill.classList.add('ready', 'gliding');
    navPillGeom = { top: toTop, height: toHeight };

    const startScaleY = fromHeight > 0 ? Math.max(0.85, Math.min(1.15, fromHeight / toHeight)) : 1;

    const anim = pill.animate(
      [
        {
          transform: `translate3d(0, ${fromTop}px, 0) scale3d(1, ${startScaleY}, 1)`,
          easing: 'cubic-bezier(0.32, 0, 0.58, 1)'
        },
        {
          transform: `translate3d(0, ${midY}px, 0) scale3d(0.93, ${stretchScaleY}, 1)`,
          offset: 0.36,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        },
        {
          transform: `translate3d(0, ${toTop + overshootY}px, 0) scale3d(1.055, 0.90, 1)`,
          offset: 0.65,
          easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)'
        },
        {
          transform: `translate3d(0, ${toTop + reboundY}px, 0) scale3d(0.978, 1.038, 1)`,
          offset: 0.81,
          easing: 'ease-in-out'
        },
        {
          transform: `translate3d(0, ${toTop}px, 0) scale3d(1.012, 0.99, 1)`,
          offset: 0.92,
          easing: 'ease-out'
        },
        {
          transform: finalTransform
        }
      ],
      { duration, fill: 'none' }
    );
    navPillAnim = anim;
    anim.onfinish = () => {
      if (navPillAnim === anim) {
        navPillAnim = null;
      }
      pill.classList.remove('gliding');
    };
    anim.oncancel = () => {
      if (navPillAnim === anim) {
        navPillAnim = null;
      }
      pill.classList.remove('gliding');
    };
  }

  function initSidebarNavPill() {
    if (navPillInitialized || isEmbeddedChildFrame()) return;
    const navEl = document.getElementById('sidebarNavMenu');
    if (!navEl) {
      document.documentElement.classList.remove('nav-pill-pending');
      return;
    }
    navPillInitialized = true;

    const hasShellIframe = Boolean(document.getElementById('erpContentFrame'));

    // Cross-page glide fallback (only when not using persistent iframe shell)
    let prevFrom = null;
    if (!hasShellIframe) {
      try {
        const raw = sessionStorage.getItem(NAV_PILL_PREV_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          sessionStorage.removeItem(NAV_PILL_PREV_KEY);
          if (parsed && (parsed.fromModule || typeof parsed.top === 'number') && (Date.now() - parsed.ts) < 4000) {
            prevFrom = parsed;
          }
        }
      } catch (_) {}
    } else {
      try { sessionStorage.removeItem(NAV_PILL_PREV_KEY); } catch (_) {}
    }

    // Run synchronously on first paint so there is zero frame delay or flash
    positionNavPill(Boolean(prevFrom), prevFrom);

    // Save current active menu module before navigating (only in standalone non-shell mode)
    navEl.addEventListener('click', (e) => {
      if (document.getElementById('erpContentFrame')) return;
      const item = e.target.closest('.nav-item, .nav-subitem');
      if (!item) return;
      const curActive = navEl.querySelector('.nav-item.active');
      if (curActive) {
        try {
          sessionStorage.setItem(
            NAV_PILL_PREV_KEY,
            JSON.stringify({
              fromModule: curActive.dataset ? (curActive.dataset.module || '') : '',
              top: curActive.offsetTop,
              height: curActive.offsetHeight,
              ts: Date.now()
            })
          );
        } catch (_) {}
      }
      if (!isCrossPageAnchor(item)) {
        requestAnimationFrame(() => positionNavPill(true));
      }
    });

    // Keep synced only when RBAC or submenu visibility genuinely shifts layout
    let obsRaf = null;
    const observer = new MutationObserver((mutations) => {
      let relevant = false;
      for (const m of mutations) {
        const target = m.target;
        if (!target || target.id === 'navActivePill' || target === navEl) continue;
        if (m.attributeName === 'class') {
          const oldCls = m.oldValue || '';
          const newCls = target.className || '';
          const stripJelly = (s) => String(s).replace(/\bjelly-pop\b/g, '').replace(/\s+/g, ' ').trim();
          if (stripJelly(oldCls) === stripJelly(newCls)) continue;
        }
        relevant = true;
        break;
      }
      if (!relevant) return;
      if (obsRaf) cancelAnimationFrame(obsRaf);
      obsRaf = requestAnimationFrame(() => {
        obsRaf = null;
        positionNavPill(false);
      });
    });
    observer.observe(navEl, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ['class', 'style'] });

    window.addEventListener('resize', () => positionNavPill(false));
  }

  // ------------------------------------------------------------------------
  // 4. Segmented Tabs Horizontal Liquid Jelly Slider
  // ------------------------------------------------------------------------
  const sliderGeomStore = new Map();
  const sliderAnimStore = new WeakMap();

  function getTabContainerKey(container) {
    if (container.id) return '#' + container.id;
    const section = container.closest('[id]');
    return (section ? section.id : 'page') + ':' + (container.className || 'tabs').replace(/\bhas-jelly-slider\b/g, '').trim();
  }

  function updateSegmentedSlider(container, animate = true) {
    if (!container || !document.body.contains(container)) return;
    const activeBtn = container.querySelector(':scope > .sub-tab-btn.active, :scope > .module-tab-btn.active, :scope > .tab-btn.active, :scope > .stage-tab-btn.active, :scope > .portal-tab-btn.active');
    if (!activeBtn) return;

    // Only animate single-row horizontal tabs (if wrapped to multiple lines, still position cleanly)
    const toLeft = activeBtn.offsetLeft;
    const toTop = activeBtn.offsetTop;
    const toWidth = activeBtn.offsetWidth;
    const toHeight = activeBtn.offsetHeight;
    if (toWidth <= 0 || toHeight <= 0) return;

    let slider = container.querySelector(':scope > .segmented-slider');
    if (!slider) {
      slider = document.createElement('span');
      slider.className = 'segmented-slider';
      slider.setAttribute('aria-hidden', 'true');
      container.insertBefore(slider, container.firstChild);
    }
    container.classList.add('has-jelly-slider');

    const key = getTabContainerKey(container);
    const prevGeom = sliderGeomStore.get(key) || null;
    const existingAnim = sliderAnimStore.get(slider);

    // Do NOT cancel an in-progress slider glide heading to the same target
    if (existingAnim && prevGeom && Math.abs(prevGeom.left - toLeft) < 1.5 && Math.abs(prevGeom.width - toWidth) < 1.5) {
      return;
    }

    let fromLeft = prevGeom ? prevGeom.left : toLeft;
    let fromTop = prevGeom ? prevGeom.top : toTop;
    let fromWidth = prevGeom ? prevGeom.width : toWidth;

    if (existingAnim) {
      const cRect = container.getBoundingClientRect();
      const sRect = slider.getBoundingClientRect();
      if (sRect.width > 0) {
        fromLeft = sRect.left - cRect.left;
        fromWidth = sRect.width;
      }
      existingAnim.cancel();
      sliderAnimStore.delete(slider);
    }

    const commitFinal = () => {
      slider.style.top = `${toTop}px`;
      slider.style.height = `${toHeight}px`;
      slider.style.width = `${toWidth}px`;
      slider.style.transform = `translate3d(${toLeft}px, 0, 0) scale3d(1, 1, 1)`;
      slider.classList.add('ready');
      slider.classList.remove('gliding');
      sliderGeomStore.set(key, { left: toLeft, top: toTop, width: toWidth, height: toHeight });
    };

    const dx = toLeft - fromLeft;
    const dist = Math.abs(dx);
    const sameRow = Math.abs(toTop - fromTop) < 8;

    if (!animate || REDUCED_MOTION() || !prevGeom || !sameRow || dist < 2 || typeof slider.animate !== 'function') {
      commitFinal();
      return;
    }

    const movingRight = dx > 0;
    const stretchScaleX = Math.min(1.28, Math.max(1.1, 1 + dist / Math.max(120, toWidth * 4.5)));
    const midX = fromLeft + dx * 0.44;
    const overshootX = movingRight ? 3.5 : -3.5;
    const reboundX = movingRight ? -1.4 : 1.4;
    const duration = Math.min(460, Math.max(300, Math.round(280 + dist * 0.35)));
    const startScaleX = toWidth > 0 ? Math.max(0.55, Math.min(1.6, fromWidth / toWidth)) : 1;
    const finalTransform = `translate3d(${toLeft}px, 0, 0) scale3d(1, 1, 1)`;

    slider.style.top = `${toTop}px`;
    slider.style.height = `${toHeight}px`;
    slider.style.width = `${toWidth}px`;
    slider.style.transform = finalTransform;
    slider.classList.add('ready', 'gliding');
    sliderGeomStore.set(key, { left: toLeft, top: toTop, width: toWidth, height: toHeight });

    const anim = slider.animate(
      [
        {
          transform: `translate3d(${fromLeft}px, 0, 0) scale3d(${startScaleX}, 1, 1)`,
          easing: 'cubic-bezier(0.32, 0, 0.58, 1)'
        },
        {
          transform: `translate3d(${midX}px, 0, 0) scale3d(${stretchScaleX}, 0.88, 1)`,
          offset: 0.36,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        },
        {
          transform: `translate3d(${toLeft + overshootX}px, 0, 0) scale3d(0.93, 1.09, 1)`,
          offset: 0.65,
          easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)'
        },
        {
          transform: `translate3d(${toLeft + reboundX}px, 0, 0) scale3d(1.035, 0.965, 1)`,
          offset: 0.81,
          easing: 'ease-in-out'
        },
        {
          transform: `translate3d(${toLeft}px, 0, 0) scale3d(0.99, 1.015, 1)`,
          offset: 0.92,
          easing: 'ease-out'
        },
        {
          transform: finalTransform
        }
      ],
      { duration, fill: 'none' }
    );

    sliderAnimStore.set(slider, anim);
    anim.onfinish = () => {
      sliderAnimStore.delete(slider);
      slider.classList.remove('gliding');
    };
    anim.oncancel = () => {
      sliderAnimStore.delete(slider);
      slider.classList.remove('gliding');
    };
  }

  function scanSegmentedTabs(animate = false) {
    document.querySelectorAll('.sub-tabs, .module-tabs, .tab-bar, .stage-tabs, .portal-tabs').forEach((el) => {
      updateSegmentedSlider(el, animate);
    });
  }

  function initSegmentedTabsWatcher() {
    scanSegmentedTabs(false);

    // Clicking a tab button triggers jelly glide + blur-to-focus reveal
    document.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.sub-tab-btn, .module-tab-btn, .tab-btn, .stage-tab-btn, .portal-tab-btn');
      if (!tabBtn) return;
      const container = tabBtn.closest('.sub-tabs, .module-tabs, .tab-bar, .stage-tabs, .portal-tabs');
      if (!container) return;
      // Record current active geometry before click handler potentially re-renders DOM
      const prevActive = container.querySelector(':scope > .active');
      if (prevActive) {
        sliderGeomStore.set(getTabContainerKey(container), {
          left: prevActive.offsetLeft,
          top: prevActive.offsetTop,
          width: prevActive.offsetWidth,
          height: prevActive.offsetHeight
        });
      }
      requestAnimationFrame(() => {
        scanSegmentedTabs(true);
      });
    }, true);

    // Watch dynamic module renders (orders, inventory, workstatus, accounting, settings)
    let scanTimer = null;
    const domObserver = new MutationObserver((mutations) => {
      let relevant = false;
      for (const m of mutations) {
        if (m.type === 'childList' && (m.addedNodes.length > 0)) {
          relevant = true;
          break;
        }
        if (m.type === 'attributes' && m.target && m.target.classList &&
            (m.target.classList.contains('sub-tab-btn') || m.target.classList.contains('portal-tab-btn'))) {
          relevant = true;
          break;
        }
      }
      if (!relevant) return;
      clearTimeout(scanTimer);
      scanTimer = setTimeout(() => {
        scanSegmentedTabs(true);
      }, 24);
    });

    if (document.body) {
      domObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    window.addEventListener('resize', () => scanSegmentedTabs(false));
  }

  // ------------------------------------------------------------------------
  // 5. Tactile .jelly-pop Click & Movement Bounce (Spec 7-3)
  // ------------------------------------------------------------------------
  function initJellyPopClicks() {
    const JELLY_BTN_SELECTOR = [
      'button',
      '.btn',
      '.btn-mini',
      '.btn-sm',
      '.btn-icon',
      '.btn-db-config',
      '.btn-qty-adj',
      '.btn-close',
      '.nav-item',
      '.nav-subitem',
      '.sub-tab-btn',
      '.module-tab-btn',
      '.tab-btn',
      '.stage-tab-btn',
      '.portal-tab-btn',
      '.gswd-tab-btn',
      '.ord-sys-btn',
      '.ord-pill-btn',
      '.cat-card',
      '.pipeline-stage-box',
      '#btnToggleLang',
      '#btnEmployeeLogout',
      '.btn-portal-top',
      '.login-submit-btn'
    ].join(', ');

    document.addEventListener('click', (e) => {
      if (REDUCED_MOTION()) return;
      const btn = e.target.closest(JELLY_BTN_SELECTOR);
      if (!btn || btn.disabled) return;
      // Avoid firing a bounce that gets abruptly cut off during cross-page navigation
      if (isCrossPageAnchor(btn)) return;
      triggerJellyPop(btn);
    }, true);
  }

  // ------------------------------------------------------------------------
  // 6. Blur-to-Focus Page Entrance & Staggered Card Cascade (Spec 7-4)
  // ------------------------------------------------------------------------
  function triggerViewEntrance(rootEl) {
    if (!rootEl || REDUCED_MOTION()) return;
    const cards = rootEl.querySelectorAll('.cat-card, .kpi-card, .panel-card, .glass-card, .table-container');
    cards.forEach((card, idx) => {
      card.style.setProperty('--stagger', String(Math.min(idx, 10)));
    });
    rootEl.classList.remove('erp-view-entering');
    void rootEl.offsetWidth;
    rootEl.classList.add('erp-view-entering');
    setTimeout(() => rootEl.classList.remove('erp-view-entering'), 900);
  }

  // ------------------------------------------------------------------------
  // 7. KPI Rolling Count-Up (Spec 7-5)
  // ------------------------------------------------------------------------
  function animateCountEl(el, target, options = {}) {
    if (!el) return;
    const end = Number(target) || 0;
    const prefix = options.prefix || '';
    const suffix = options.suffix || '';
    const duration = options.duration || 560;
    const useLocale = Boolean(options.locale);

    if (REDUCED_MOTION() || end === 0) {
      const formatted = useLocale ? Math.round(end).toLocaleString('en-AU') : String(Math.round(end));
      el.textContent = `${prefix}${formatted}${suffix}`;
      return;
    }

    const startTime = performance.now();
    function step(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(end * eased);
      const formatted = useLocale ? val.toLocaleString('en-AU') : String(val);
      el.textContent = `${prefix}${formatted}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function runInitialKpiCountUps() {
    document.querySelectorAll('[data-count-target]').forEach((el) => {
      if (el.dataset.countAnimated === '1') return;
      el.dataset.countAnimated = '1';
      animateCountEl(el, Number(el.dataset.countTarget || 0), {
        prefix: el.dataset.countPrefix || '',
        suffix: el.dataset.countSuffix || '',
        locale: el.dataset.countLocale === '1'
      });
    });
  }

  // ------------------------------------------------------------------------
  // Bootstrap on DOM Ready
  // ------------------------------------------------------------------------
  function bootstrap() {
    ensureAmbientBg();
    mountThemeToggle();
    initSidebarNavPill();
    initSegmentedTabsWatcher();
    initJellyPopClicks();

    const activeView = document.querySelector('.module-view.active, .portal-container');
    if (activeView) {
      triggerViewEntrance(activeView);
    }

    // Animate any KPI numbers rendered shortly after startup
    setTimeout(runInitialKpiCountUps, 120);
  }

  // Start sidebar pill immediately if sidebar DOM is already parsed (avoids pre-DOMContentLoaded flash)
  if (document.getElementById('sidebarNavMenu')) {
    initSidebarNavPill();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }

  // Export public API for modules (dashboard.js, app.js, etc.)
  window.GSThemeMotion = {
    getTheme,
    applyTheme,
    triggerJellyPop,
    positionNavPill,
    scanSegmentedTabs,
    triggerViewEntrance,
    animateCountEl,
    runInitialKpiCountUps
  };
  window.animateCountEl = animateCountEl;
})(window, document);
