// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Bilingual Language Switcher (EN / KR)
// Default: English ('en') — Zero Korean shown unless switched to 'ko'
// ============================================================
(function (window) {
    'use strict';

    const LANG_STORAGE_KEY = 'gsworld_erp_lang_v1';

    function getLang() {
        const saved = localStorage.getItem(LANG_STORAGE_KEY);
        return saved === 'ko' ? 'ko' : 'en';
    }

    function setLang(lang) {
        const next = lang === 'ko' ? 'ko' : 'en';
        localStorage.setItem(LANG_STORAGE_KEY, next);
        document.documentElement.lang = next;
        applyDomTranslations(next);
        updateLangButtons(next);
        window.dispatchEvent(new CustomEvent('erp-language-changed', { detail: { lang: next } }));
        if (typeof window.ERPState !== 'undefined' && typeof window.ERPState.notify === 'function') {
            window.ERPState.notify('language', { lang: next });
        }

        // Propagate language change into embedded 3D Map / Inventory Status iframe if present
        const inv3dFrame = document.getElementById('erpInventory3dIframe');
        if (inv3dFrame && inv3dFrame.contentWindow) {
            try {
                inv3dFrame.contentWindow.postMessage({ type: 'ERP_LANG_CHANGE', lang: next }, '*');
            } catch (_) {}
        }

        // Propagate language change immediately into the active right-side content iframe
        const contentFrame = document.getElementById('erpContentFrame');
        if (contentFrame) {
            let appliedDirect = false;
            try {
                const fw = contentFrame.contentWindow;
                if (fw && fw !== window && fw.ERPI18n && typeof fw.ERPI18n.setLang === 'function') {
                    fw.ERPI18n.setLang(next);
                    appliedDirect = true;
                }
            } catch (_) {}
            if (!appliedDirect) {
                try {
                    contentFrame.contentWindow?.postMessage({ type: 'ERP_SHELL_CMD', action: 'lang', lang: next }, '*');
                } catch (_) {}
            }
        }
        return next;
    }

    function toggleLang() {
        return setLang(getLang() === 'en' ? 'ko' : 'en');
    }

    // Inline helper for JS modules: returns English by default, Korean when 'ko'
    function L(enText, koText) {
        return getLang() === 'ko' && koText ? koText : enText;
    }

    function applyDomTranslations(lang = getLang()) {
        document.querySelectorAll('[data-en]').forEach(el => {
            const text = lang === 'ko' && el.dataset.ko ? el.dataset.ko : el.dataset.en;
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                if (el.hasAttribute('placeholder')) {
                    el.setAttribute('placeholder', text);
                }
            } else {
                el.textContent = text;
            }
        });

        document.querySelectorAll('[data-en-placeholder]').forEach(el => {
            const text = lang === 'ko' && el.dataset.koPlaceholder ? el.dataset.koPlaceholder : el.dataset.enPlaceholder;
            el.setAttribute('placeholder', text);
        });

        document.querySelectorAll('[data-en-title]').forEach(el => {
            const text = lang === 'ko' && el.dataset.koTitle ? el.dataset.koTitle : el.dataset.enTitle;
            el.setAttribute('title', text);
        });
    }

    function updateLangButtons(lang = getLang()) {
        const btn = document.getElementById('btnToggleLang');
        if (btn) {
            const label = btn.querySelector('.lang-label');
            const compactLabel = lang === 'ko' ? '한/EN' : 'EN/KR';
            if (label) {
                label.textContent = compactLabel;
            } else {
                btn.textContent = compactLabel;
            }
        }
        const portalBtn = document.getElementById('btnPortalToggleLang');
        if (portalBtn) {
            portalBtn.textContent = lang === 'en' ? 'EN / 한국어' : '한국어 / EN';
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        const current = getLang();
        document.documentElement.lang = current;
        applyDomTranslations(current);
        updateLangButtons(current);
    });

    window.ERPI18n = {
        getLang,
        setLang,
        toggleLang,
        L,
        applyDomTranslations,
        updateLangButtons
    };
    window.L = L;
})(window);
