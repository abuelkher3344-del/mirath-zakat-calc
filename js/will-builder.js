/* ==========================================================================
   WillBuilder — صانع مسودة الوصية الشرعية (معاينة A4، طباعة PDF، واتساب)
   ========================================================================== */
(function (root, factory) {
  const tafqeet =
    typeof module !== 'undefined' && module.exports
      ? require('./tafqeet.js')
      : root && root.ArabicTafqeet;
  const api = factory(tafqeet);
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.WillBuilder = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Tafqeet) {
  'use strict';

  const STORAGE_KEY = 'mirath_zakat_will_draft_v1';

  const DEFAULT_DATA = {
    fullName: '',
    nationalId: '',
    city: '',
    dateStr: '',
    currency: 'EGP',
    estimatedEstate: '',
    debtsOwedByMe: '',
    debtsOwedToMe: '',
    trusts: '',
    charitableWill: '',
    charitableAmount: '',
    executorName: '',
    funeralWishes: 'التجهيز والدفن على السنة النبوية دون إسراف أو بدع، وسداد الديون من التركة أولاً.',
    witness1: '',
    witness2: '',
    extraNotes: ''
  };

  function loadDraft() {
    if (typeof localStorage === 'undefined') return Object.assign({}, DEFAULT_DATA);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_DATA);
      return Object.assign({}, DEFAULT_DATA, JSON.parse(raw));
    } catch (_) {
      return Object.assign({}, DEFAULT_DATA);
    }
  }

  function saveDraft(data) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Ignore quota errors
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function lineOrDots(val, placeholder) {
    const clean = String(val || '').trim();
    return clean ? escapeHtml(clean) : '<span class="will-dots">' + escapeHtml(placeholder || '........................') + '</span>';
  }

  function checkThirdLimit(data) {
    const est = Number(data.estimatedEstate) || 0;
    const chAmt = Number(data.charitableAmount) || 0;
    const third = est > 0 ? est / 3 : 0;
    const exceeds = est > 0 && chAmt > third + 0.001;
    return { est, chAmt, third, exceeds };
  }

  function renderPreviewHtml(data, attachedDocsCount) {
    const curr = Tafqeet ? Tafqeet.getCurrency(data.currency || 'EGP') : { symbol: 'ج.م' };
    const limit = checkThirdLimit(data);
    const amountLine = limit.chAmt > 0
      ? Number(limit.chAmt).toLocaleString('en-US') + ' ' + curr.symbol +
        (Tafqeet ? ' (' + Tafqeet.tafqeet(limit.chAmt, data.currency) + ')' : '')
      : '';

    const warningHtml = limit.exceeds
      ? '<div class="will-inline-warn">تنبيه شرعي: مبلغ الوصية الخيرية (' + Number(limit.chAmt).toLocaleString('en-US') + ' ' + curr.symbol + ') يتجاوز ثلث التركة التقديرية (' + Number(limit.third.toFixed(2)).toLocaleString('en-US') + ' ' + curr.symbol + '). لا ينفذ الزائد إلا بإجازة الورثة الرشداء.</div>'
      : '';

    const attachedLine = attachedDocsCount > 0
      ? '<p class="will-meta-attach">عدد المستندات والوصايا المصوّرة المحفوظة محلياً في أرشيف هذا الجهاز: <strong>' + attachedDocsCount + '</strong> مستند.</p>'
      : '';

    return (
      '<div class="will-paper">' +
        '<div class="will-bismillah">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' +
        '<h3 class="will-doc-title">مسودة وصية شرعية استرشادية</h3>' +
        '<p class="will-doc-sub">مُعدّة محلياً داخل المتصفح — يُنصح بتوثيقها رسمياً لدى الجهة المختصة</p>' +
        '<hr class="will-divider">' +
        '<p class="will-para">' +
          'أنا الموصي/الموصية الموقع أدناه، بكامل أهليتي الشرعية والقانونية واختياري الحر، أشهد أن لا إله إلا الله وحده لا شريك له وأن محمداً عبده ورسوله، وأُوصي بما يلي بعد وفاتي:' +
        '</p>' +
        '<div class="will-info-grid">' +
          '<div><strong>الاسم الكامل:</strong> ' + lineOrDots(data.fullName, '....................................') + '</div>' +
          '<div><strong>رقم الهوية / الرقم القومي:</strong> ' + lineOrDots(data.nationalId, '........................') + '</div>' +
          '<div><strong>المدينة / الدولة:</strong> ' + lineOrDots(data.city, '........................') + '</div>' +
          '<div><strong>التاريخ:</strong> ' + lineOrDots(data.dateStr, '.... / .... / 202..') + '</div>' +
        '</div>' +
        '<div class="will-clause"><h4>أولاً: التجهيز والدفن</h4><p>' + lineOrDots(data.funeralWishes, 'التجهيز والدفن على السنة النبوية دون إسراف.') + '</p></div>' +
        '<div class="will-clause"><h4>ثانياً: الديون التي عليّ (واجبة السداد من التركة قبل القسمة)</h4><p>' + lineOrDots(data.debtsOwedByMe, 'لا يوجد ديون مسجلة حالياً / تُذكر هنا بالتفصيل والمبلغ واسم الدائن') + '</p></div>' +
        '<div class="will-clause"><h4>ثالثاً: الديون والمستحقات التي لي عند الغير</h4><p>' + lineOrDots(data.debtsOwedToMe, 'تُذكر هنا الأسماء والمبالغ والوثائق المثبتة إن وجدت') + '</p></div>' +
        '<div class="will-clause"><h4>رابعاً: الأمانات والودائع</h4><p>' + lineOrDots(data.trusts, 'تُرد جميع الأمانات إلى أصحابها فور التحقق منها') + '</p></div>' +
        '<div class="will-clause"><h4>خامساً: الوصية الخيرية / لغير وارث (في حدود الثلث الشرعي)</h4>' +
          warningHtml +
          '<p>' + lineOrDots(data.charitableWill, 'أوصي بما لا يتجاوز ثلث التركة لوجوه البر والصدقة الجارية / غير الوارث') + '</p>' +
          (amountLine ? '<p><strong>المبلغ المقدّر للوصية:</strong> ' + escapeHtml(amountLine) + '</p>' : '') +
          '<p class="will-rule-note">قاعدة شرعية: «لا وصية لوارث إلا بإجازة الورثة»، و«الثلث والثلث كثير».</p>' +
        '</div>' +
        '<div class="will-clause"><h4>سادساً: الوصي المختار لتنفيذ الوصية</h4><p>' + lineOrDots(data.executorName, 'اسم الوصي / منفّذ الوصية وصلته') + '</p></div>' +
        (String(data.extraNotes || '').trim()
          ? '<div class="will-clause"><h4>سابعاً: توجيهات وإيضاحات إضافية</h4><p>' + escapeHtml(data.extraNotes) + '</p></div>'
          : '') +
        attachedLine +
        '<div class="will-sign-grid">' +
          '<div class="will-sign-box"><div class="will-sign-label">توقيع الموصي / الموصية</div><div class="will-sign-name">' + lineOrDots(data.fullName, '................') + '</div><div class="will-sign-line">التوقيع: ........................</div></div>' +
          '<div class="will-sign-box"><div class="will-sign-label">الشاهد الأول</div><div class="will-sign-name">' + lineOrDots(data.witness1, '................') + '</div><div class="will-sign-line">التوقيع: ........................</div></div>' +
          '<div class="will-sign-box"><div class="will-sign-label">الشاهد الثاني</div><div class="will-sign-name">' + lineOrDots(data.witness2, '................') + '</div><div class="will-sign-line">التوقيع: ........................</div></div>' +
        '</div>' +
        '<p class="will-footer-disclaimer">تنبيه: هذه المسودة استرشادية أُنشئت عبر «حاسبة المواريث والزكاة والحقوق الشرعية» ولا تغني عن المراجعة القانونية أو الشرعية أو التوثيق الرسمي لدى المحكمة/الشهر العقاري/كتابة العدل.</p>' +
      '</div>'
    );
  }

  function buildWhatsAppText(data) {
    const curr = Tafqeet ? Tafqeet.getCurrency(data.currency || 'EGP') : { symbol: 'ج.م' };
    const limit = checkThirdLimit(data);
    const lines = [
      'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
      '📄 *مسودة وصية شرعية استرشادية*',
      '━━━━━━━━━━━━━',
      '• الموصي: ' + (data.fullName || 'غير محدد'),
      '• المدينة: ' + (data.city || 'غير محدد'),
      '• التاريخ: ' + (data.dateStr || 'غير محدد'),
      '',
      '1) *الديون التي عليّ:* ' + (data.debtsOwedByMe || 'لا يوجد'),
      '2) *الديون التي لي:* ' + (data.debtsOwedToMe || 'لا يوجد'),
      '3) *الأمانات:* ' + (data.trusts || 'لا يوجد'),
      '4) *الوصية الخيرية (في حدود الثلث):* ' + (data.charitableWill || 'غير محدد')
    ];
    if (limit.chAmt > 0) {
      lines.push('   المبلغ: ' + Number(limit.chAmt).toLocaleString('en-US') + ' ' + curr.symbol + (limit.exceeds ? ' ⚠️ (يتجاوز الثلث)' : ''));
    }
    if (data.executorName) lines.push('5) *الوصي المختار:* ' + data.executorName);
    if (data.witness1 || data.witness2) {
      lines.push('6) *الشهود:* ' + [data.witness1, data.witness2].filter(Boolean).join(' — '));
    }
    lines.push('');
    lines.push('⚠️ *تنبيه:* هذه المسودة استرشادية وتُراجع وتُوثق رسمياً.');
    lines.push('أُعدّت عبر حاسبة المواريث والزكاة والحقوق الشرعية.');
    return lines.join('\n');
  }

  function getSampleData() {
    return {
      fullName: 'عبد الله محمود أحمد',
      nationalId: '28001011234567',
      city: 'القاهرة — مصر',
      dateStr: new Date().toISOString().slice(0, 10),
      currency: 'EGP',
      estimatedEstate: '900000',
      debtsOwedByMe: 'مبلغ 40,000 جنيه مستحق لـ أحمد علي (ثمن بضاعة مؤجل).',
      debtsOwedToMe: 'مبلغ 25,000 جنيه عند محمود حسن بموجب إيصال موقّع.',
      trusts: 'حقيبة أوراق ومجوهرات خاصة بأختي فاطمة محفوظة في الخزانة المنزلية.',
      charitableWill: 'تخصيص مبلغ لكفالة الأيتام وسقيا الماء وصدقة جارية لوالديّ.',
      charitableAmount: '150000',
      executorName: 'أخي محمد محمود أحمد',
      funeralWishes: 'التجهيز والدفن وفق السنة النبوية دون إسراف، والمبادرة بسداد الديون من التركة قبل القسمة.',
      witness1: 'سعيد حسن إبراهيم',
      witness2: 'طارق فؤاد سالم',
      extraNotes: 'أوصي أبنائي وبناتي بتقوى الله والبر وصلة الرحم، والقسمة العادلة بالشرع دون تأخير.'
    };
  }

  return {
    DEFAULT_DATA,
    loadDraft,
    saveDraft,
    checkThirdLimit,
    renderPreviewHtml,
    buildWhatsAppText,
    getSampleData
  };
});
