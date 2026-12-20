/* ==========================================================================
   app.js — وحدة الربط والتفاعل لمنصة حاسبة المواريث والزكاة والحقوق الشرعية
   ========================================================================== */
(function () {
  'use strict';

  const THEME_KEY = 'mirath_zakat_theme';
  const FONT_KEY = 'mirath_zakat_font';

  let lastMirathResult = null;
  let attachedDocsCount = 0;

  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const fmt = (n, decimals) => ArabicTafqeet.formatNumber(n, decimals);

  // ==================== 1. Theme & Font Switchers ====================
  function initThemeAndFonts() {
    const themeBtn = document.getElementById('themeToggleBtn');
    const themeIcon = document.getElementById('themeToggleIcon');
    const themeLabel = document.getElementById('themeToggleLabel');
    const fontSelect = document.getElementById('fontModeSelect');

    function applyTheme(mode) {
      document.documentElement.setAttribute('data-theme', mode);
      try { localStorage.setItem(THEME_KEY, mode); } catch (_) {}
      if (themeIcon) themeIcon.textContent = mode === 'dark' ? '☀️' : '🌙';
      if (themeLabel) themeLabel.textContent = mode === 'dark' ? 'نهاري' : 'ليلي';
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', mode === 'dark' ? '#0c1411' : '#0f5132');
    }

    function applyFont(mode) {
      document.documentElement.setAttribute('data-font', mode);
      try { localStorage.setItem(FONT_KEY, mode); } catch (_) {}
      if (fontSelect && fontSelect.value !== mode) fontSelect.value = mode;
    }

    const savedTheme = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(savedTheme);

    const savedFont = document.documentElement.getAttribute('data-font') || 'auto';
    applyFont(savedFont);

    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        applyTheme(cur);
      });
    }
    if (fontSelect) {
      fontSelect.addEventListener('change', () => applyFont(fontSelect.value));
    }
  }

  // ==================== 2. Dropdown Navigation ====================
  function initDropdownNav() {
    const dropdowns = Array.from(document.querySelectorAll('.nav-dropdown'));
    const mobileBtn = document.getElementById('mobileMenuToggle');
    const mainNav = document.getElementById('mainNav');

    function closeAll(except) {
      dropdowns.forEach((dd) => {
        if (dd !== except) {
          dd.classList.remove('open');
          const btn = dd.querySelector('.dropdown-toggle');
          if (btn) btn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    dropdowns.forEach((dd) => {
      const btn = dd.querySelector('.dropdown-toggle');
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = dd.classList.contains('open');
        closeAll(dd);
        dd.classList.toggle('open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
      });
      dd.querySelectorAll('.dropdown-menu a').forEach((link) => {
        link.addEventListener('click', () => {
          closeAll();
          if (mainNav) mainNav.classList.remove('open');
          if (mobileBtn) mobileBtn.setAttribute('aria-expanded', 'false');
        });
      });
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.nav-dropdown')) closeAll();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAll();
        if (mainNav) mainNav.classList.remove('open');
      }
    });

    if (mobileBtn && mainNav) {
      mobileBtn.addEventListener('click', () => {
        const open = mainNav.classList.toggle('open');
        mobileBtn.setAttribute('aria-expanded', String(open));
      });
    }
  }

  // ==================== 3. Mirath Calculator ====================
  const HEIR_GROUPS = [
    {
      title: 'الزوجان',
      items: [
        { key: 'husband', label: 'الزوج', max: 1 },
        { key: 'wife', label: 'الزوجة / الزوجات', max: 4 }
      ]
    },
    {
      title: 'الأصول (الآباء والأمهات)',
      items: [
        { key: 'father', label: 'الأب', max: 1 },
        { key: 'mother', label: 'الأم', max: 1 },
        { key: 'grandfather', label: 'الجد الصحيح (أب الأب)', max: 1 },
        { key: 'grandmother_maternal', label: 'الجدة لأم', max: 1 },
        { key: 'grandmother_paternal', label: 'الجدة لأب', max: 1 }
      ]
    },
    {
      title: 'الفروع (الأبناء والبنات)',
      items: [
        { key: 'son', label: 'الأبناء (ذكور)', max: 20 },
        { key: 'daughter', label: 'البنات (إناث)', max: 20 },
        { key: 'sons_son', label: 'أبناء الابن', max: 20 },
        { key: 'sons_daughter', label: 'بنات الابن', max: 20 }
      ]
    },
    {
      title: 'الحواشي (الإخوة والأخوات)',
      items: [
        { key: 'full_brother', label: 'الأخ الشقيق', max: 20 },
        { key: 'full_sister', label: 'الأخت الشقيقة', max: 20 },
        { key: 'paternal_brother', label: 'الأخ لأب', max: 20 },
        { key: 'paternal_sister', label: 'الأخت لأب', max: 20 },
        { key: 'maternal_brother', label: 'الأخ لأم', max: 20 },
        { key: 'maternal_sister', label: 'الأخت لأم', max: 20 }
      ]
    },
    {
      title: 'الأعمام وأبناء الإخوة وبنو الأعمام',
      items: [
        { key: 'full_nephew', label: 'ابن الأخ الشقيق', max: 20 },
        { key: 'paternal_nephew', label: 'ابن الأخ لأب', max: 20 },
        { key: 'full_uncle', label: 'العم الشقيق', max: 20 },
        { key: 'paternal_uncle', label: 'العم لأب', max: 20 },
        { key: 'full_cousin', label: 'ابن العم الشقيق', max: 20 },
        { key: 'paternal_cousin', label: 'ابن العم لأب', max: 20 }
      ]
    },
    {
      title: 'ذوو الأرحام (يرثون عند انعدام الفروض والعصبات)',
      items: [
        { key: 'daughters_son', label: 'ابن البنت', max: 20 },
        { key: 'daughters_daughter', label: 'بنت البنت', max: 20 },
        { key: 'maternal_uncle', label: 'الخال', max: 20 },
        { key: 'maternal_aunt', label: 'الخالة', max: 20 },
        { key: 'paternal_aunt', label: 'العمة', max: 20 }
      ]
    }
  ];

  function initMirath() {
    const container = document.getElementById('heirsGroupsContainer');
    const estateInput = document.getElementById('mirathEstateAmount');
    const currencySelect = document.getElementById('mirathCurrency');
    const doctrineSelect = document.getElementById('mirathDoctrine');
    const calcBtn = document.getElementById('mirathCalcBtn');
    const resetBtn = document.getElementById('mirathResetBtn');
    const exampleBtn = document.getElementById('mirathExampleBtn');
    const sendToEstateBtn = document.getElementById('sendToEstateBtn');
    const printBtn = document.getElementById('printMirathBtn');
    const outputEl = document.getElementById('mirathOutput');

    if (!container) return;

    container.innerHTML = HEIR_GROUPS.map((g) => (
      '<div class="heir-group">' +
        '<div class="heir-group-title">' + esc(g.title) + '</div>' +
        '<div class="heir-grid">' +
          g.items.map((it) => (
            '<div class="heir-tile" data-tile="' + it.key + '">' +
              '<label for="heir_' + it.key + '">' + esc(it.label) + '</label>' +
              '<div class="stepper">' +
                '<button type="button" data-step="1" data-target="heir_' + it.key + '" data-max="' + it.max + '" aria-label="زيادة ' + esc(it.label) + '">+</button>' +
                '<input id="heir_' + it.key + '" data-heir="' + it.key + '" type="number" min="0" max="' + it.max + '" value="0" inputmode="numeric">' +
                '<button type="button" data-step="-1" data-target="heir_' + it.key + '" data-max="' + it.max + '" aria-label="إنقاص ' + esc(it.label) + '">−</button>' +
              '</div>' +
            '</div>'
          )).join('') +
        '</div>' +
      '</div>'
    )).join('');

    function syncTileStyles() {
      container.querySelectorAll('input[data-heir]').forEach((inp) => {
        const val = Number(inp.value) || 0;
        const tile = inp.closest('.heir-tile');
        if (tile) tile.classList.toggle('has-value', val > 0);
      });
    }

    container.querySelectorAll('.stepper button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-target');
        const step = Number(btn.getAttribute('data-step'));
        const max = Number(btn.getAttribute('data-max'));
        const inp = document.getElementById(targetId);
        if (!inp) return;
        let next = Math.min(max, Math.max(0, (Number(inp.value) || 0) + step));
        // Auto-clear opposite spouse for smooth UX
        if (targetId === 'heir_husband' && next > 0) {
          const w = document.getElementById('heir_wife');
          if (w) w.value = 0;
        }
        if (targetId === 'heir_wife' && next > 0) {
          const hu = document.getElementById('heir_husband');
          if (hu) hu.value = 0;
        }
        inp.value = next;
        syncTileStyles();
        runMirath();
      });
    });

    container.querySelectorAll('input[data-heir]').forEach((inp) => {
      inp.addEventListener('input', () => {
        syncTileStyles();
        runMirath();
      });
    });

    function readHeirs() {
      const heirs = {};
      container.querySelectorAll('input[data-heir]').forEach((inp) => {
        heirs[inp.getAttribute('data-heir')] = Number(inp.value) || 0;
      });
      return heirs;
    }

    function runMirath() {
      const estateAmount = Number(estateInput ? estateInput.value : 0) || 0;
      const currency = currencySelect ? currencySelect.value : 'EGP';
      const doctrine = doctrineSelect ? doctrineSelect.value : 'majority';
      const res = MirathEngine.calculate({
        estateAmount,
        currency,
        doctrine,
        heirs: readHeirs()
      });
      lastMirathResult = res;
      renderMirath(res);
      // Keep Estate Calculator synced automatically
      if (typeof window.__syncEstateFromMirath === 'function') {
        window.__syncEstateFromMirath(res);
      }
    }

    function renderMirath(res) {
      if (!outputEl) return;
      if (!res.valid) {
        outputEl.innerHTML = res.warnings.map((w) => '<div class="alert alert-warning">' + esc(w) + '</div>').join('');
        return;
      }
      const curr = ArabicTafqeet.getCurrency(res.currency);
      const baseChanged = res.baseDenom !== res.finalDenom;
      const kpis =
        '<div class="kpi-grid">' +
          '<div class="kpi-box is-primary">' +
            '<div class="kpi-label">نوع المسألة</div>' +
            '<div class="kpi-value">' + esc(res.caseType) + '</div>' +
            '<div class="kpi-sub">المذهب: ' + (res.doctrine === 'hanafi' ? 'أبو حنيفة' : 'الجمهور') + '</div>' +
          '</div>' +
          '<div class="kpi-box">' +
            '<div class="kpi-label">أصل المسألة</div>' +
            '<div class="kpi-value">' + (baseChanged ? res.baseDenom + ' ← ' + res.finalDenom : res.finalDenom) + '</div>' +
            '<div class="kpi-sub">إجمالي السهام: ' + esc(res.totalFraction) + '</div>' +
          '</div>' +
          '<div class="kpi-box is-gold">' +
            '<div class="kpi-label">التركة الموزعة</div>' +
            '<div class="kpi-value">' + fmt(res.estateAmount, curr.decimals) + ' ' + curr.symbol + '</div>' +
            '<div class="kpi-sub">' + esc(ArabicTafqeet.tafqeet(res.estateAmount, res.currency)) + '</div>' +
          '</div>' +
          '<div class="kpi-box">' +
            '<div class="kpi-label">عدد الورثة المستحقين</div>' +
            '<div class="kpi-value">' + res.totalHeirsCount + '</div>' +
            '<div class="kpi-sub">المحجوبون: ' + res.blocked.reduce((s, b) => s + b.count, 0) + '</div>' +
          '</div>' +
        '</div>';

      const rowsHtml = res.shares.map((s) => (
        '<tr>' +
          '<td><strong>' + esc(s.name) + '</strong>' + (s.count > 1 ? ' <span class="badge">العدد: ' + s.count + '</span>' : '') + '</td>' +
          '<td><span class="badge badge-gold">' + esc(s.type) + '</span><br><small style="color:var(--text-soft)">' + esc(s.basis) + '</small></td>' +
          '<td><strong>' + esc(s.fraction) + '</strong><br><small>' + s.saham + ' / ' + res.finalDenom + ' سهم</small></td>' +
          '<td><strong>' + s.percentage.toFixed(2) + '%</strong></td>' +
          '<td><strong>' + fmt(s.totalAmount, curr.decimals) + ' ' + curr.symbol + '</strong>' +
            '<span class="tafqeet-cell">' + esc(s.totalTafqeet) + '</span></td>' +
          '<td><strong>' + fmt(s.perPersonAmount, curr.decimals) + ' ' + curr.symbol + '</strong>' +
            (s.count > 1 ? '<br><small>للفرد: ' + esc(s.perPersonFraction) + '</small>' : '') +
          '</td>' +
        '</tr>'
      )).join('');

      const blockedHtml = res.blocked.length
        ? '<div class="alert alert-info" style="margin-top:14px;"><strong>المحجوبون من الميراث وسبب الحجب:</strong><ul style="margin:6px 0 0;padding-right:20px;">' +
          res.blocked.map((b) => '<li><strong>' + esc(b.name) + '</strong> (العدد: ' + b.count + ') — ' + esc(b.reason) + '</li>').join('') +
          '</ul></div>'
        : '';

      const notesHtml = res.notes.length
        ? res.notes.map((n) => '<div class="alert alert-ok">' + esc(n) + '</div>').join('')
        : '';

      outputEl.innerHTML =
        kpis +
        '<div class="table-wrap"><table class="data-table">' +
          '<thead><tr>' +
            '<th>الوارث</th><th>نوع الإرث والتعليل</th><th>النصيب / السهام</th><th>النسبة</th><th>المبلغ الإجمالي والتفقيط</th><th>نصيب الفرد الواحد</th>' +
          '</tr></thead>' +
          '<tbody>' + rowsHtml + '</tbody>' +
        '</table></div>' +
        blockedHtml +
        notesHtml;
    }

    if (estateInput) estateInput.addEventListener('input', runMirath);
    if (currencySelect) currencySelect.addEventListener('change', runMirath);
    if (doctrineSelect) doctrineSelect.addEventListener('change', runMirath);
    if (calcBtn) calcBtn.addEventListener('click', runMirath);

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        container.querySelectorAll('input[data-heir]').forEach((inp) => { inp.value = 0; });
        syncTileStyles();
        runMirath();
      });
    }

    if (exampleBtn) {
      exampleBtn.addEventListener('click', () => {
        container.querySelectorAll('input[data-heir]').forEach((inp) => { inp.value = 0; });
        const sample = { wife: 1, mother: 1, son: 2, daughter: 1, full_brother: 1 };
        Object.keys(sample).forEach((k) => {
          const el = document.getElementById('heir_' + k);
          if (el) el.value = sample[k];
        });
        if (estateInput) estateInput.value = 240000;
        syncTileStyles();
        runMirath();
      });
    }

    if (sendToEstateBtn) {
      sendToEstateBtn.addEventListener('click', () => {
        if (!lastMirathResult || !lastMirathResult.valid) return;
        const gross = document.getElementById('estateGross');
        const curr = document.getElementById('estateCurrency');
        if (gross) gross.value = lastMirathResult.estateAmount;
        if (curr) curr.value = lastMirathResult.currency;
        if (typeof window.__syncEstateFromMirath === 'function') {
          window.__syncEstateFromMirath(lastMirathResult);
        }
        const sec = document.getElementById('estate-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth' });
      });
    }

    if (printBtn) {
      printBtn.addEventListener('click', () => {
        document.body.classList.remove('print-mode-will');
        document.body.classList.add('print-mode-mirath');
        window.print();
        setTimeout(() => document.body.classList.remove('print-mode-mirath'), 400);
      });
    }

    // Load default example so visitors immediately see live results
    const initSample = { wife: 1, mother: 1, son: 2, daughter: 1 };
    Object.keys(initSample).forEach((k) => {
      const el = document.getElementById('heir_' + k);
      if (el) el.value = initSample[k];
    });
    syncTileStyles();
    runMirath();
  }

  // ==================== 4. Estate Liquidation & Assets ====================
  function initEstate() {
    const grossEl = document.getElementById('estateGross');
    const funeralEl = document.getElementById('estateFuneral');
    const debtsEl = document.getElementById('estateDebts');
    const willEl = document.getElementById('estateWill');
    const approveEl = document.getElementById('estateApproveExcess');
    const currEl = document.getElementById('estateCurrency');
    const addAssetBtn = document.getElementById('addAssetBtn');
    const assetsListEl = document.getElementById('estateAssetsList');
    const outputEl = document.getElementById('estateOutput');

    if (!grossEl || !outputEl) return;

    let assets = [
      { id: 'a1', type: 'property', name: 'شقة سكنية / عقار', quantity: 180, unit: 'م²', estimatedValue: 1200000 },
      { id: 'a2', type: 'stocks', name: 'أسهم شركة', quantity: 500, unit: 'سهم', estimatedValue: 100000 }
    ];

    function renderAssetInputs() {
      if (!assetsListEl) return;
      assetsListEl.innerHTML = assets.map((a, idx) => (
        '<div class="asset-row" data-idx="' + idx + '">' +
          '<div class="field" style="margin:0"><label>النوع</label>' +
            '<select class="input" data-field="type">' +
              '<option value="property"' + (a.type === 'property' ? ' selected' : '') + '>عقار</option>' +
              '<option value="land"' + (a.type === 'land' ? ' selected' : '') + '>أرض</option>' +
              '<option value="stocks"' + (a.type === 'stocks' ? ' selected' : '') + '>أسهم</option>' +
            '</select></div>' +
          '<div class="field" style="margin:0"><label>الوصف</label>' +
            '<input class="input" data-field="name" type="text" value="' + esc(a.name) + '" placeholder="مثال: قطعة أرض زراعية"></div>' +
          '<div class="field" style="margin:0"><label>الكمية / المساحة</label>' +
            '<input class="input" data-field="quantity" type="number" min="0" step="any" value="' + a.quantity + '"></div>' +
          '<div class="field" style="margin:0"><label>الوحدة</label>' +
            '<input class="input" data-field="unit" type="text" value="' + esc(a.unit) + '" placeholder="م² / سهم"></div>' +
          '<div class="field" style="margin:0"><label>القيمة التقديرية</label>' +
            '<input class="input" data-field="estimatedValue" type="number" min="0" step="any" value="' + a.estimatedValue + '"></div>' +
          '<button type="button" class="btn btn-sm btn-danger-outline" data-remove="' + idx + '" aria-label="حذف العين">حذف</button>' +
        '</div>'
      )).join('');

      assetsListEl.querySelectorAll('.asset-row').forEach((row) => {
        const idx = Number(row.getAttribute('data-idx'));
        row.querySelectorAll('[data-field]').forEach((el) => {
          el.addEventListener('input', () => {
            const f = el.getAttribute('data-field');
            if (f === 'type') {
              assets[idx].type = el.value;
              assets[idx].unit = EstateCalculator.defaultUnitLabel(el.value);
              const uEl = row.querySelector('[data-field="unit"]');
              if (uEl) uEl.value = assets[idx].unit;
            } else if (f === 'quantity' || f === 'estimatedValue') {
              assets[idx][f] = Number(el.value) || 0;
            } else {
              assets[idx][f] = el.value;
            }
            runEstate();
          });
        });
        const rm = row.querySelector('[data-remove]');
        if (rm) {
          rm.addEventListener('click', () => {
            assets.splice(idx, 1);
            renderAssetInputs();
            runEstate();
          });
        }
      });
    }

    function runEstate() {
      const shares = lastMirathResult && lastMirathResult.valid ? lastMirathResult.shares : [];
      const currency = currEl ? currEl.value : 'EGP';
      const curr = ArabicTafqeet.getCurrency(currency);

      const res = EstateCalculator.liquidate({
        grossEstate: Number(grossEl.value) || 0,
        funeralCosts: Number(funeralEl ? funeralEl.value : 0) || 0,
        debts: Number(debtsEl ? debtsEl.value : 0) || 0,
        willAmount: Number(willEl ? willEl.value : 0) || 0,
        heirsApprovedExcessWill: Boolean(approveEl && approveEl.checked),
        currency,
        heirsShares: shares,
        assets
      });

      const alertsHtml = res.alerts.map((a) => (
        '<div class="alert alert-' + (a.level === 'danger' ? 'danger' : 'warning') + '">' + esc(a.text) + '</div>'
      )).join('');

      const summary =
        '<div class="kpi-grid">' +
          '<div class="kpi-box"><div class="kpi-label">المتبقي بعد التجهيز والديون</div><div class="kpi-value">' + fmt(res.afterDebts, curr.decimals) + ' ' + curr.symbol + '</div></div>' +
          '<div class="kpi-box is-gold"><div class="kpi-label">حد الثلث الشرعي للوصية</div><div class="kpi-value">' + fmt(res.thirdLimit, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">أقصى ما يُنفّذ دون إجازة الورثة</div></div>' +
          '<div class="kpi-box"><div class="kpi-label">الوصية المعتمدة</div><div class="kpi-value">' + fmt(res.appliedWill, curr.decimals) + ' ' + curr.symbol + '</div></div>' +
          '<div class="kpi-box is-primary"><div class="kpi-label">صافي التركة للورثة</div><div class="kpi-value">' + fmt(res.netEstate, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.netEstateTafqeet) + '</div></div>' +
        '</div>';

      const cashTable = res.cashDistribution.length
        ? '<h4 style="margin:14px 0 8px;">توزيع صافي التركة نقداً وبالقيراط (من 24 قيراطاً)</h4>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>الوارث</th><th>النسبة</th><th>القيراط (من 24)</th><th>إجمالي النصيب والتفقيط</th><th>للفرد الواحد</th></tr></thead><tbody>' +
          res.cashDistribution.map((r) => (
            '<tr><td><strong>' + esc(r.name) + '</strong>' + (r.count > 1 ? ' (' + r.count + ')' : '') + '</td>' +
            '<td>' + r.percentage.toFixed(2) + '%</td>' +
            '<td>' + r.qirat.toFixed(2) + ' قيراط</td>' +
            '<td><strong>' + fmt(r.totalAmount, curr.decimals) + ' ' + curr.symbol + '</strong><span class="tafqeet-cell">' + esc(r.totalTafqeet) + '</span></td>' +
            '<td>' + fmt(r.perPersonAmount, curr.decimals) + ' ' + curr.symbol + '</td></tr>'
          )).join('') +
          '</tbody></table></div>'
        : '<div class="alert alert-info">أدخل الورثة في «حاسبة المواريث الشرعية» بالأعلى ليظهر توزيع الصافي والأعيان تلقائياً.</div>';

      const assetsTables = res.assetsDistribution.map((ad) => (
        '<div style="margin-top:16px;">' +
          '<h4 style="margin:0 0 8px;">توزيع العين: ' + esc(ad.name) + ' <span class="badge">' + fmt(ad.quantity, ad.isDiscreteStocks ? 0 : 2) + ' ' + esc(ad.unit) + '</span></h4>' +
          '<div class="table-wrap"><table class="data-table"><thead><tr><th>الوارث</th><th>النسبة</th><th>بالقيراط</th><th>النصيب من العين</th><th>القيمة التقديرية</th>' + (ad.isDiscreteStocks ? '<th>فرق تسوية نقدي</th>' : '') + '</tr></thead><tbody>' +
          ad.rows.map((r) => (
            '<tr><td><strong>' + esc(r.name) + '</strong>' + (r.count > 1 ? ' (' + r.count + ')' : '') + '</td>' +
            '<td>' + r.percentage.toFixed(2) + '%</td>' +
            '<td>' + r.qirat.toFixed(2) + ' قيراط</td>' +
            '<td><strong>' + fmt(r.allocatedQty, ad.isDiscreteStocks ? 0 : 2) + ' ' + esc(ad.unit) + '</strong>' + (r.count > 1 ? '<br><small>للفرد: ' + fmt(r.perPersonQty, ad.isDiscreteStocks ? 2 : 2) + '</small>' : '') + '</td>' +
            '<td>' + fmt(r.estimatedShare, curr.decimals) + ' ' + curr.symbol + '</td>' +
            (ad.isDiscreteStocks ? '<td>' + fmt(r.cashAdjustment, curr.decimals) + ' ' + curr.symbol + '</td>' : '') +
            '</tr>'
          )).join('') +
          '</tbody></table></div>' +
          (ad.isDiscreteStocks && ad.leftoverUnits > 0 ? '<small style="display:block;margin-top:5px;color:var(--text-muted);">ملاحظة: يتبقى <strong>' + ad.leftoverUnits + '</strong> سهم ككسور تُباع أو تُسوّى نقداً بين الورثة حسب فروق التسوية.</small>' : '') +
        '</div>'
      )).join('');

      outputEl.innerHTML = alertsHtml + summary + cashTable + assetsTables;
    }

    window.__syncEstateFromMirath = () => runEstate();

    [grossEl, funeralEl, debtsEl, willEl, approveEl, currEl].forEach((el) => {
      if (el) el.addEventListener('input', runEstate);
      if (el) el.addEventListener('change', runEstate);
    });

    if (addAssetBtn) {
      addAssetBtn.addEventListener('click', () => {
        assets.push({ id: 'a_' + Date.now(), type: 'land', name: 'قطعة أرض', quantity: 200, unit: 'م²', estimatedValue: 500000 });
        renderAssetInputs();
        runEstate();
      });
    }

    renderAssetInputs();
    runEstate();
  }

  // ==================== 5. Rights & Family Tabs ====================
  function initRightsTabs() {
    const bar = document.getElementById('rightsTabsBar');
    const panel = document.getElementById('rightsTabPanel');
    if (!bar || !panel || !window.RightsData) return;

    const tabs = RightsData.TABS;
    bar.innerHTML = tabs.map((t, i) => (
      '<button type="button" class="tab-btn' + (i === 0 ? ' active' : '') + '" role="tab" aria-selected="' + (i === 0) + '" data-tab-id="' + t.id + '">' + esc(t.title) + '</button>'
    )).join('');

    function showTab(id) {
      const t = tabs.find((x) => x.id === id) || tabs[0];
      bar.querySelectorAll('.tab-btn').forEach((b) => {
        const active = b.getAttribute('data-tab-id') === t.id;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      panel.innerHTML =
        '<div class="card">' +
          '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px;">' +
            '<h3 style="margin:0;font-size:1.25rem;color:var(--primary);">حقوق ' + esc(t.title) + '</h3>' +
            '<span class="badge badge-gold">' + esc(t.badge) + '</span>' +
          '</div>' +
          '<p style="margin:0 0 12px;color:var(--text-muted);">' + esc(t.summary) + '</p>' +
          '<div class="rights-grid">' +
            t.rights.map((r) => '<div class="right-item"><h4>' + esc(r.title) + '</h4><p>' + esc(r.desc) + '</p></div>').join('') +
          '</div>' +
          '<h4 style="margin:16px 0 6px;">الآيات والأدلة الشرعية العامة</h4>' +
          t.evidences.map((ev) => '<div class="verse-box">' + esc(ev.text) + '<span class="verse-ref">' + esc(ev.ref) + '</span></div>').join('') +
          (t.notes.length ? '<div class="alert alert-info" style="margin-top:12px;"><strong>تنبيهات عملية:</strong><ul style="margin:6px 0 0;padding-right:20px;">' + t.notes.map((n) => '<li>' + esc(n) + '</li>').join('') + '</ul></div>' : '') +
        '</div>';
    }

    bar.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => showTab(btn.getAttribute('data-tab-id')));
    });

    showTab(tabs[0].id);
  }

  // ==================== 6. Iddah Calculator ====================
  function initIddah() {
    const typeEl = document.getElementById('iddahType');
    const startEl = document.getElementById('iddahStartDate');
    const cycleWrap = document.getElementById('iddahCycleWrap');
    const cycleEl = document.getElementById('iddahCycleLength');
    const deliveryWrap = document.getElementById('iddahDeliveryWrap');
    const deliveryEl = document.getElementById('iddahDeliveryDate');
    const outputEl = document.getElementById('iddahOutput');
    if (!typeEl || !startEl || !outputEl) return;

    startEl.value = new Date().toISOString().slice(0, 10);

    function runIddah() {
      const type = typeEl.value;
      const showCycle = type === 'divorce_menstruating' || type === 'khul';
      const showDelivery = type === 'death_pregnant' || type === 'divorce_pregnant';
      if (cycleWrap) cycleWrap.hidden = !showCycle;
      if (deliveryWrap) deliveryWrap.hidden = !showDelivery;

      const res = IddahCalculator.calculate({
        type,
        startDate: startEl.value,
        cycleLength: cycleEl ? Number(cycleEl.value) : 28,
        expectedDelivery: deliveryEl ? deliveryEl.value : ''
      });

      const statusText = res.type === 'divorce_before_consummation'
        ? 'لا عدة عليها'
        : res.remainingDays === null
          ? 'تُحسب بوضع الحمل'
          : res.isCompleted
            ? 'انتهت المدة التقديرية'
            : 'المتبقي تقديرياً: ' + res.remainingDays + ' يوماً';

      outputEl.innerHTML =
        '<div class="kpi-grid">' +
          '<div class="kpi-box is-primary"><div class="kpi-label">بداية العدة</div><div class="kpi-value" style="font-size:1.05rem;">' + esc(res.startHijri) + '</div><div class="kpi-sub">' + esc(res.startGreg) + '</div></div>' +
          '<div class="kpi-box is-gold"><div class="kpi-label">نهاية العدة (تقديرياً)</div><div class="kpi-value" style="font-size:1.05rem;">' + esc(res.endHijri) + '</div><div class="kpi-sub">' + esc(res.endGreg) + '</div></div>' +
          '<div class="kpi-box"><div class="kpi-label">المدة الشرعية</div><div class="kpi-value" style="font-size:1.02rem;">' + esc(res.durationLabel) + '</div><div class="kpi-sub">' + esc(statusText) + '</div></div>' +
        '</div>' +
        '<div class="verse-box">' + esc(res.evidence) + '</div>' +
        (res.note ? '<div class="alert alert-warning">' + esc(res.note) + '</div>' : '') +
        '<div class="alert alert-ok"><strong>أحكام وملاحظات:</strong><ul style="margin:6px 0 0;padding-right:20px;">' +
          res.rules.map((r) => '<li>' + esc(r) + '</li>').join('') +
        '</ul></div>';
    }

    [typeEl, startEl, cycleEl, deliveryEl].forEach((el) => {
      if (el) {
        el.addEventListener('input', runIddah);
        el.addEventListener('change', runIddah);
      }
    });

    runIddah();
  }

  // ==================== 7. Zakat Calculator ====================
  function initZakat() {
    const form = document.getElementById('zakatForm');
    const outputEl = document.getElementById('zakatOutput');
    if (!form || !outputEl) return;

    function v(id) {
      const el = document.getElementById(id);
      return el ? el.value : '';
    }

    function runZakat() {
      const res = ZakatCalculator.calculate({
        currency: v('zakatCurrency') || 'EGP',
        nisabStandard: v('zakatNisabStd') || 'gold',
        calendarType: v('zakatCalType') || 'hijri',
        goldPrice24: Number(v('zakatGoldPrice')) || 0,
        silverPrice: Number(v('zakatSilverPrice')) || 0,
        cashOnHand: Number(v('zakatCash')) || 0,
        bankDeposits: Number(v('zakatBank')) || 0,
        receivableDebts: Number(v('zakatReceivable')) || 0,
        payableDebts: Number(v('zakatPayable')) || 0,
        gold24Grams: Number(v('zakatGold24')) || 0,
        gold21Grams: Number(v('zakatGold21')) || 0,
        gold18Grams: Number(v('zakatGold18')) || 0,
        includeJewelry: Boolean(document.getElementById('zakatIncludeJewelry') && document.getElementById('zakatIncludeJewelry').checked),
        silverGrams: Number(v('zakatSilverGrams')) || 0,
        inventoryValue: Number(v('zakatInventory')) || 0,
        tradeCash: Number(v('zakatTradeCash')) || 0,
        tradeReceivables: Number(v('zakatTradeRec')) || 0,
        tradePayables: Number(v('zakatTradePay')) || 0,
        tradingStocksValue: Number(v('zakatStocksTrading')) || 0,
        investStocksValue: Number(v('zakatStocksInvest')) || 0,
        investZakatPct: Number(v('zakatStocksPct')) || 30
      });

      const curr = ArabicTafqeet.getCurrency(res.currency);
      const statusHtml = res.nisabValue <= 0
        ? '<span class="badge badge-gold">أدخل سعر الجرام لحساب النصاب</span>'
        : res.reachesNisab
          ? '<span class="badge">بلغ النصاب — تجب الزكاة</span>'
          : '<span class="badge badge-danger">دون النصاب — لا تجب الزكاة حالياً</span>';

      outputEl.innerHTML =
        '<div style="margin-bottom:10px;">' + statusHtml + '</div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-box"><div class="kpi-label">قيمة النصاب (' + (res.nisabStandard === 'silver' ? 'فضة 595 جم' : 'ذهب 85 جم ع24') + ')</div><div class="kpi-value">' + fmt(res.nisabValue, curr.decimals) + ' ' + curr.symbol + '</div></div>' +
          '<div class="kpi-box"><div class="kpi-label">إجمالي الوعاء الزكوي</div><div class="kpi-value">' + fmt(res.totalZakatable, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.totalZakatableTafqeet) + '</div></div>' +
          '<div class="kpi-box is-primary"><div class="kpi-label">الزكاة الواجبة (' + res.ratePercent.toFixed(4).replace(/\.?0+$/, '') + '%)</div><div class="kpi-value">' + fmt(res.totalZakat, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.totalZakatTafqeet) + '</div></div>' +
          '<div class="kpi-box is-gold"><div class="kpi-label">ما يعادلها شهرياً</div><div class="kpi-value">' + fmt(res.monthlyEquivalent, curr.decimals) + ' ' + curr.symbol + '</div></div>' +
        '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>البند</th><th>القيمة الزكوية</th><th>مقدار الزكاة</th></tr></thead><tbody>' +
        res.breakdown.map((b) => (
          '<tr><td>' + esc(b.label) + '</td><td>' + fmt(b.value, curr.decimals) + ' ' + curr.symbol + '</td><td><strong>' + fmt(b.zakat, curr.decimals) + ' ' + curr.symbol + '</strong></td></tr>'
        )).join('') +
        '</tbody></table></div>' +
        res.notes.map((n) => '<div class="alert alert-info">' + esc(n) + '</div>').join('');
    }

    form.querySelectorAll('input, select').forEach((el) => {
      el.addEventListener('input', runZakat);
      el.addEventListener('change', runZakat);
    });
    runZakat();
  }

  // ==================== 8. Fitr, Fidya & Kaffarah ====================
  function initFitrKaffarah() {
    const countryEl = document.getElementById('fkCountry');
    const fitrPeopleEl = document.getElementById('fkFitrPeople');
    const fitrUnitEl = document.getElementById('fkFitrUnit');
    const fidyaDaysEl = document.getElementById('fkFidyaDays');
    const fidyaUnitEl = document.getElementById('fkFidyaUnit');
    const oathsEl = document.getElementById('fkOathsCount');
    const mealCostEl = document.getElementById('fkMealCost');
    const outputEl = document.getElementById('fkOutput');
    if (!countryEl || !outputEl) return;

    function applyPreset() {
      const preset = FitrKaffarahCalculator.COUNTRY_PRESETS[countryEl.value] || FitrKaffarahCalculator.COUNTRY_PRESETS.EG;
      if (fitrUnitEl) fitrUnitEl.value = preset.fitrPerPerson;
      if (fidyaUnitEl) fidyaUnitEl.value = preset.fidyaPerDay;
      if (mealCostEl) mealCostEl.value = preset.kaffarahMealPerPoor;
      runFK();
    }

    function runFK() {
      const res = FitrKaffarahCalculator.calculate({
        country: countryEl.value,
        fitrPeople: Number(fitrPeopleEl ? fitrPeopleEl.value : 0),
        fitrUnit: Number(fitrUnitEl ? fitrUnitEl.value : 0),
        fidyaDays: Number(fidyaDaysEl ? fidyaDaysEl.value : 0),
        fidyaUnit: Number(fidyaUnitEl ? fidyaUnitEl.value : 0),
        oathsCount: Number(oathsEl ? oathsEl.value : 0),
        mealCost: Number(mealCostEl ? mealCostEl.value : 0)
      });
      const curr = ArabicTafqeet.getCurrency(res.currency);

      outputEl.innerHTML =
        '<div class="kpi-grid">' +
          '<div class="kpi-box is-primary"><div class="kpi-label">زكاة الفطر (' + res.fitr.people + ' فرد)</div><div class="kpi-value">' + fmt(res.fitr.total, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">المكافئ طعاماً: ~' + res.fitr.totalKg.toFixed(2) + ' كجم</div></div>' +
          '<div class="kpi-box"><div class="kpi-label">فدية الصيام (' + res.fidya.days + ' يوم)</div><div class="kpi-value">' + fmt(res.fidya.total, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.fidya.tafqeet) + '</div></div>' +
          '<div class="kpi-box"><div class="kpi-label">كفارة اليمين (' + res.kaffarah.oathsCount + ' يمين / ' + res.kaffarah.poorCount + ' مسكين)</div><div class="kpi-value">' + fmt(res.kaffarah.total, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.kaffarah.tafqeet) + '</div></div>' +
          '<div class="kpi-box is-gold"><div class="kpi-label">الإجمالي الكلي</div><div class="kpi-value">' + fmt(res.grandTotal, curr.decimals) + ' ' + curr.symbol + '</div><div class="kpi-sub">' + esc(res.grandTotalTafqeet) + '</div></div>' +
        '</div>' +
        res.notes.map((n) => '<div class="alert alert-info">' + esc(n) + '</div>').join('');
    }

    countryEl.addEventListener('change', applyPreset);
    [fitrPeopleEl, fitrUnitEl, fidyaDaysEl, fidyaUnitEl, oathsEl, mealCostEl].forEach((el) => {
      if (el) el.addEventListener('input', runFK);
    });
    applyPreset();
  }

  // ==================== 9. Will Builder ====================
  let renderWillPreviewFn = null;

  function initWillBuilder() {
    const form = document.getElementById('willForm');
    const previewEl = document.getElementById('willPreviewBox');
    const printBtn = document.getElementById('willPrintBtn');
    const whatsappBtn = document.getElementById('willWhatsAppBtn');
    const copyBtn = document.getElementById('willCopyBtn');
    const sampleBtn = document.getElementById('willSampleBtn');
    const clearBtn = document.getElementById('willClearBtn');
    const msgEl = document.getElementById('willActionMsg');
    if (!form || !previewEl) return;

    const data = WillBuilder.loadDraft();
    if (!data.dateStr) data.dateStr = new Date().toISOString().slice(0, 10);

    function writeToForm(d) {
      Object.keys(WillBuilder.DEFAULT_DATA).forEach((k) => {
        const el = document.getElementById('will_' + k);
        if (el) el.value = d[k] !== undefined ? d[k] : '';
      });
    }

    function readFromForm() {
      const out = {};
      Object.keys(WillBuilder.DEFAULT_DATA).forEach((k) => {
        const el = document.getElementById('will_' + k);
        out[k] = el ? el.value : '';
      });
      return out;
    }

    function refresh() {
      const cur = readFromForm();
      WillBuilder.saveDraft(cur);
      previewEl.innerHTML = WillBuilder.renderPreviewHtml(cur, attachedDocsCount);
    }

    renderWillPreviewFn = refresh;
    writeToForm(data);
    refresh();

    form.querySelectorAll('input, select, textarea').forEach((el) => {
      el.addEventListener('input', refresh);
      el.addEventListener('change', refresh);
    });

    if (printBtn) {
      printBtn.addEventListener('click', () => {
        document.body.classList.remove('print-mode-mirath');
        document.body.classList.add('print-mode-will');
        window.print();
        setTimeout(() => document.body.classList.remove('print-mode-will'), 400);
      });
    }

    if (whatsappBtn) {
      whatsappBtn.addEventListener('click', () => {
        const txt = WillBuilder.buildWhatsAppText(readFromForm());
        const url = 'https://wa.me/?text=' + encodeURIComponent(txt);
        window.open(url, '_blank', 'noopener,noreferrer');
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const txt = WillBuilder.buildWhatsAppText(readFromForm());
        try {
          await navigator.clipboard.writeText(txt);
          if (msgEl) { msgEl.textContent = 'تم نسخ ملخص الوصية المنسق بنجاح.'; msgEl.hidden = false; }
        } catch (_) {
          if (msgEl) { msgEl.textContent = 'تعذر النسخ التلقائي — يمكنك استخدام زر واتساب أو الطباعة PDF.'; msgEl.hidden = false; }
        }
      });
    }

    if (sampleBtn) {
      sampleBtn.addEventListener('click', () => {
        writeToForm(WillBuilder.getSampleData());
        refresh();
        if (msgEl) { msgEl.textContent = 'تم تحميل مثال تجريبي يمكنك تعديله بحرية.'; msgEl.hidden = false; }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (!confirm('هل تريد مسح جميع بيانات مسودة الوصية الحالية؟')) return;
        const empty = Object.assign({}, WillBuilder.DEFAULT_DATA, { dateStr: new Date().toISOString().slice(0, 10) });
        writeToForm(empty);
        refresh();
        if (msgEl) { msgEl.textContent = 'تم مسح المسودة وإعادة الضبط.'; msgEl.hidden = false; }
      });
    }
  }

  // ==================== 10. Camera & Docs ====================
  function initCameraDocs() {
    if (!window.CameraDocsManager) return;
    CameraDocsManager.createController({
      onDocsChange: (docs) => {
        attachedDocsCount = Array.isArray(docs) ? docs.length : 0;
        if (typeof renderWillPreviewFn === 'function') renderWillPreviewFn();
      }
    });
  }

  // ==================== 11. PWA Service Worker ====================
  function registerSW() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initThemeAndFonts();
    initDropdownNav();
    initMirath();
    initEstate();
    initRightsTabs();
    initIddah();
    initZakat();
    initFitrKaffarah();
    initWillBuilder();
    initCameraDocs();
    registerSW();
  });
})();
