/* ==========================================================================
   أبو الخير للتقنية | Abu Elkher Tech
   ملف الإعدادات المركزي للإعلانات (Google AdSense) وشريط ملفات تعريف الارتباط
   --------------------------------------------------------------------------
   لتفعيل الإعلانات لاحقاً بخطوة واحدة بعد اعتماد حساب Google AdSense:
     1) غيّر ADS_ENABLED إلى true
     2) ضع معرّف الناشر داخل ADSENSE_CLIENT_ID مثل: "ca-pub-XXXXXXXXXXXXXXXX"
     3) ضع أرقام الوحدات الإعلانية (Slot IDs) داخل SLOTS لكل موقع/موضع
     4) فعّل السطر في ملف ads.txt في جذر كل موقع
   ملاحظة: لا تُعرض أي إعلانات أو نوافذ كوكيز داخل وضع التطبيق المستقل (PWA Standalone)
           ولا داخل وضع الطباعة وحفظ PDF، ولا في التطبيقات الدينية المستقلة.
   ========================================================================== */
(function () {
  'use strict';

  var DEFAULT_SITE = (document.documentElement && document.documentElement.getAttribute('data-ad-site')) || 'mirath';

  var CONFIG = {
    ADS_ENABLED: false,
    ADSENSE_CLIENT_ID: '', // مثال عند التفعيل: "ca-pub-XXXXXXXXXXXXXXXX"
    DEFAULT_SITE: DEFAULT_SITE,
    RESPECT_STANDALONE_PWA: true,
    DISABLE_ON_APP_SUBPATH: true,
    COOKIE_CONSENT_KEY: 'akt_cookie_consent_v1',
    PRIVACY_URL: 'https://abuelkher3344-del.github.io/privacy-policy.html',
    TERMS_URL: 'https://abuelkher3344-del.github.io/terms.html',
    ABOUT_URL: 'https://abuelkher3344-del.github.io/about.html',
    CONTACT_URL: 'https://abuelkher3344-del.github.io/contact.html',
    SLOTS: {
      portal: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      portalDetail: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      construction: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      contracts: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      mirath: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      ayatStudio: {
        header: '',
        inContent: '',
        beforeFooter: ''
      },
      fastSafeMoving: {
        header: '',
        inContent: '',
        beforeFooter: ''
      }
    }
  };

  window.ABUELKHER_ADS_CONFIG = CONFIG;

  function isStandaloneMode() {
    try {
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (window.navigator && window.navigator.standalone === true) return true;
    } catch (e) {}
    return false;
  }

  function isAppSubpath() {
    try {
      var p = (window.location && window.location.pathname) || '';
      return /\/app(\/|$)/i.test(p);
    } catch (e) {
      return false;
    }
  }

  function injectStyles() {
    if (document.getElementById('akt-ads-cookie-styles')) return;
    var style = document.createElement('style');
    style.id = 'akt-ads-cookie-styles';
    style.textContent =
      '.akt-ad-slot{' +
        'position:static;' +
        'display:block;' +
        'width:100%;' +
        'max-width:100%;' +
        'margin:22px auto;' +
        'padding:10px 14px 14px;' +
        'border-radius:14px;' +
        'border:1px solid rgba(148,163,184,0.22);' +
        'background:rgba(15,23,42,0.03);' +
        'text-align:center;' +
        'overflow:hidden;' +
        'box-sizing:border-box;' +
      '}' +
      '[data-theme="dark"] .akt-ad-slot{background:rgba(148,163,184,0.06);border-color:rgba(148,163,184,0.16);}' +
      '.akt-ad-slot[data-ads-active="false"]{display:none !important;}' +
      '.ad-slot[data-ads-active="false"]{display:none !important;}' +
      '.akt-ad-slot-label{' +
        'display:block;' +
        'font-size:0.7rem;' +
        'font-weight:700;' +
        'letter-spacing:0.06em;' +
        'color:#64748b;' +
        'margin-bottom:6px;' +
        'user-select:none;' +
      '}' +
      '.akt-ad-slot-inner{min-height:60px;display:flex;align-items:center;justify-content:center;overflow:hidden;}' +
      '.akt-cookie-banner{' +
        'position:fixed;' +
        'inset-inline:14px;' +
        'bottom:14px;' +
        'z-index:950;' +
        'max-width:960px;' +
        'margin-inline:auto;' +
        'direction:rtl;' +
        'text-align:right;' +
        'font-family:Cairo,Tajawal,"IBM Plex Sans Arabic",system-ui,-apple-system,sans-serif;' +
        'background:#0f172a;' +
        'color:#f1f5f9;' +
        'border:1px solid rgba(52,211,153,0.34);' +
        'border-radius:16px;' +
        'padding:14px 18px;' +
        'box-shadow:0 14px 36px rgba(2,6,23,0.42);' +
        'display:flex;' +
        'flex-wrap:wrap;' +
        'align-items:center;' +
        'justify-content:space-between;' +
        'gap:12px 18px;' +
        'font-size:0.86rem;' +
        'line-height:1.65;' +
      '}' +
      '.akt-cookie-banner *{box-sizing:border-box;}' +
      '.akt-cookie-banner.has-mobile-bar{bottom:14px;}' +
      '@media (max-width:1199px){.akt-cookie-banner.has-mobile-bar{bottom:78px;}}' +
      '.akt-cookie-text{flex:1 1 320px;color:#e2e8f0;}' +
      '.akt-cookie-text strong{color:#f8fafc;}' +
      '.akt-cookie-text a{color:#34d399;text-decoration:underline;font-weight:700;}' +
      '.akt-cookie-actions{display:flex;flex-wrap:wrap;gap:8px;flex-shrink:0;}' +
      '.akt-cookie-btn{' +
        'cursor:pointer;' +
        'font-family:inherit;' +
        'font-size:0.82rem;' +
        'font-weight:800;' +
        'border-radius:10px;' +
        'padding:8px 14px;' +
        'border:1px solid transparent;' +
        'transition:opacity 0.16s ease,transform 0.16s ease;' +
      '}' +
      '.akt-cookie-btn:hover{opacity:0.93;transform:translateY(-1px);}' +
      '.akt-cookie-btn-accept{background:linear-gradient(135deg,#10b981,#059669);color:#ffffff;}' +
      '.akt-cookie-btn-essential{background:rgba(148,163,184,0.14);color:#e2e8f0;border-color:rgba(148,163,184,0.34);}' +
      '@media print{.akt-ad-slot,.ad-slot,.akt-cookie-banner,.no-print{display:none !important;}}' +
      '@media (display-mode:standalone){.akt-ad-slot,.ad-slot,.akt-cookie-banner,.web-only-section{display:none !important;}}';
    document.head.appendChild(style);
  }

  function loadAdSenseScript(clientId) {
    if (!clientId) return;
    if (document.querySelector('script[data-akt-adsense="true"]')) return;
    var s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.setAttribute('data-akt-adsense', 'true');
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(clientId);
    document.head.appendChild(s);
  }

  function initAdSlots() {
    var slots = document.querySelectorAll('.akt-ad-slot, .ad-slot');
    if (!slots.length) return;

    var clientId = String(CONFIG.ADSENSE_CLIENT_ID || '').trim();
    var canShow = Boolean(CONFIG.ADS_ENABLED && /^ca-pub-\d{8,}$/.test(clientId));

    if (!canShow) {
      for (var i = 0; i < slots.length; i++) {
        slots[i].setAttribute('data-ads-active', 'false');
        slots[i].setAttribute('aria-hidden', 'true');
      }
      return;
    }

    loadAdSenseScript(clientId);

    for (var j = 0; j < slots.length; j++) {
      var el = slots[j];
      var siteKey = el.getAttribute('data-ad-site') || CONFIG.DEFAULT_SITE || 'portal';
      var slotKey = el.getAttribute('data-ad-slot') || el.getAttribute('data-ad-position') || 'header';
      var siteSlots = CONFIG.SLOTS[siteKey] || CONFIG.SLOTS.portal || {};
      var slotId = String(siteSlots[slotKey] || '').trim();

      if (!slotId) {
        el.setAttribute('data-ads-active', 'false');
        el.setAttribute('aria-hidden', 'true');
        continue;
      }

      el.setAttribute('data-ads-active', 'true');
      el.removeAttribute('aria-hidden');

      var inner = el.querySelector('.akt-ad-slot-inner') || el.querySelector('.ad-slot-box') || el;
      if (inner.getAttribute('data-ads-pushed') === 'true') continue;

      inner.innerHTML = '';
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.style.width = '100%';
      ins.setAttribute('data-ad-client', clientId);
      ins.setAttribute('data-ad-slot', slotId);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      inner.appendChild(ins);
      inner.setAttribute('data-ads-pushed', 'true');

      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (e) {}
    }
  }

  function getSavedConsent() {
    try {
      return localStorage.getItem(CONFIG.COOKIE_CONSENT_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveConsent(val) {
    try {
      localStorage.setItem(CONFIG.COOKIE_CONSENT_KEY, val);
    } catch (e) {}
  }

  function resolvePrivacyHref() {
    var localCandidates = document.querySelectorAll('a[href$="privacy-policy.html"], a[href$="privacy.html"]');
    if (localCandidates.length) {
      for (var i = 0; i < localCandidates.length; i++) {
        var h = localCandidates[i].getAttribute('href') || '';
        if (h.indexOf('privacy-policy.html') !== -1) return h;
      }
      var first = localCandidates[0].getAttribute('href');
      if (first) return first;
    }
    return CONFIG.PRIVACY_URL;
  }

  function initCookieBanner() {
    if (getSavedConsent()) return;
    if (document.getElementById('aktCookieBanner')) return;

    var hasMobileBar = Boolean(
      document.querySelector('.mobile-bottom-dock, .mobile-floating-bar, .mobile-sticky-bar')
    );

    var banner = document.createElement('aside');
    banner.id = 'aktCookieBanner';
    banner.className = 'akt-cookie-banner no-print' + (hasMobileBar ? ' has-mobile-bar' : '');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'تنبيه ملفات تعريف الارتباط والخصوصية');

    var privacyHref = resolvePrivacyHref();

    banner.innerHTML =
      '<div class="akt-cookie-text">' +
        '<strong>خصوصيتك وملفات تعريف الارتباط:</strong> ' +
        'نستخدم التخزين المحلي لحفظ تفضيلاتك (مثل الوضع الليلي والمسودات)، وقد تُستخدم ملفات تعريف الارتباط لإعلانات Google AdSense عند تفعيلها على نسخ الويب. ' +
        'اطّلع على <a href="' + privacyHref + '">سياسة الخصوصية</a>.' +
      '</div>' +
      '<div class="akt-cookie-actions">' +
        '<button type="button" class="akt-cookie-btn akt-cookie-btn-accept" data-akt-consent="accepted">موافق على الكل</button>' +
        '<button type="button" class="akt-cookie-btn akt-cookie-btn-essential" data-akt-consent="essential">الأساسية فقط</button>' +
      '</div>';

    banner.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('[data-akt-consent]') : null;
      if (!btn) return;
      var choice = btn.getAttribute('data-akt-consent') || 'essential';
      saveConsent(choice);
      if (banner.parentNode) banner.parentNode.removeChild(banner);
    });

    document.body.appendChild(banner);
  }

  function boot() {
    injectStyles();
    if ((CONFIG.RESPECT_STANDALONE_PWA && isStandaloneMode()) || (CONFIG.DISABLE_ON_APP_SUBPATH && isAppSubpath())) {
      var allSlots = document.querySelectorAll('.akt-ad-slot, .ad-slot');
      for (var i = 0; i < allSlots.length; i++) {
        allSlots[i].setAttribute('data-ads-active', 'false');
        allSlots[i].style.display = 'none';
      }
      return;
    }
    initAdSlots();
    initCookieBanner();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
