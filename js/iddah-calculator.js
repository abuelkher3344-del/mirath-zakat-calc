/* ==========================================================================
   IddahCalculator — حاسبة العدة الشرعية (هجري وميلادي)
   تحويل هجري/ميلادي فلكي مدمج + تنسيق أم القرى عند توفره
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.IddahCalculator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const HIJRI_MONTHS = [
    'محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة',
    'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'
  ];

  const GREG_MONTHS = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  // Kuwaiti/Tabular Julian Day <-> Hijri conversion (reliable fallback in all environments)
  function gregToJDN(y, m, d) {
    let a = Math.floor((14 - m) / 12);
    let yr = y + 4800 - a;
    let mo = m + 12 * a - 3;
    return d + Math.floor((153 * mo + 2) / 5) + 365 * yr + Math.floor(yr / 4) - Math.floor(yr / 100) + Math.floor(yr / 400) - 32045;
  }

  function jdnToHijri(jd) {
    let l = jd - 1948440 + 10632;
    let n = Math.floor((l - 1) / 10631);
    l = l - 10631 * n + 354;
    let j = (Math.floor((10985 - l) / 5316)) * (Math.floor((50 * l) / 17719)) + (Math.floor(l / 5670)) * (Math.floor((43 * l) / 15238));
    l = l - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) - (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
    let month = Math.floor((24 * l) / 709);
    let day = l - Math.floor((709 * month) / 24);
    let year = 30 * n + j - 30;
    return { year, month, day };
  }

  function dateToHijri(date) {
    // Prefer Intl islamic-umalqura when available for accuracy
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
        day: 'numeric',
        month: 'numeric',
        year: 'numeric'
      });
      const parts = fmt.formatToParts(date);
      const y = Number((parts.find((p) => p.type === 'year') || {}).value);
      const m = Number((parts.find((p) => p.type === 'month') || {}).value);
      const d = Number((parts.find((p) => p.type === 'day') || {}).value);
      if (y > 1300 && m >= 1 && m <= 12 && d >= 1 && d <= 30) {
        return { year: y, month: m, day: d };
      }
    } catch (_) {
      // Fall through to tabular algorithm
    }
    const jd = gregToJDN(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
    return jdnToHijri(jd);
  }

  function formatHijri(date) {
    const h = dateToHijri(date);
    const monthName = HIJRI_MONTHS[h.month - 1] || '';
    return h.day + ' ' + monthName + ' ' + h.year + ' هـ';
  }

  function formatGreg(date) {
    return date.getUTCDate() + ' ' + GREG_MONTHS[date.getUTCMonth()] + ' ' + date.getUTCFullYear() + ' م';
  }

  function parseISODate(str) {
    if (!str) return new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()));
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(str).trim());
    if (m) {
      return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    }
    const d = new Date(str);
    return Number.isNaN(d.getTime())
      ? new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()))
      : new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  }

  function addDays(date, days) {
    const res = new Date(date.getTime());
    res.setUTCDate(res.getUTCDate() + Math.round(days));
    return res;
  }

  function toISODate(date) {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  /**
   * Average lunar month ≈ 29.530589 days
   * 4 lunar months + 10 days = 4 * 29.530589 + 10 ≈ 128.12 -> 128 or 129 (often rounded to 130 days as precautionary guidance, we show exact lunar month count)
   * Note: We compute 4 lunar months + 10 days precisely using Hijri calendar advancing 4 months and 10 days!
   */
  function addLunarMonthsAndDays(startDate, months, extraDays) {
    const startH = dateToHijri(startDate);
    let targetMonth = startH.month + months;
    let targetYear = startH.year;
    while (targetMonth > 12) {
      targetMonth -= 12;
      targetYear += 1;
    }

    // Walk forward up to 150 days to find matching Hijri date
    let cur = addDays(startDate, Math.max(0, months * 28));
    let matched = null;
    for (let i = 0; i < 40; i++) {
      const h = dateToHijri(cur);
      if (h.year === targetYear && h.month === targetMonth && h.day >= Math.min(startH.day, 29)) {
        // Check exact day match or end of month if start was 30 and target month has 29 days
        if (h.day === startH.day) {
          matched = cur;
          break;
        }
        const nextH = dateToHijri(addDays(cur, 1));
        if (nextH.month !== targetMonth) {
          matched = cur;
          break;
        }
      }
      cur = addDays(cur, 1);
    }

    if (!matched) {
      matched = addDays(startDate, Math.round(months * 29.53059));
    }

    return addDays(matched, extraDays || 0);
  }

  function calculate(input) {
    input = input || {};
    const type = input.type || 'death';
    const startDate = parseISODate(input.startDate);
    const cycleLength = Math.min(45, Math.max(21, Number(input.cycleLength) || 28));
    const expectedDelivery = input.expectedDelivery ? parseISODate(input.expectedDelivery) : null;

    const today = new Date();
    const todayUTC = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()));

    let endDate = null;
    let durationLabel = '';
    let durationDays = 0;
    let evidence = '';
    let rules = [];
    let title = '';
    let note = '';

    switch (type) {
      case 'death': {
        title = 'عدة الوفاة (غير الحامل)';
        endDate = addLunarMonthsAndDays(startDate, 4, 10);
        durationDays = Math.round((endDate - startDate) / 86400000);
        durationLabel = '4 أشهر هجرية و10 أيام (نحو ' + durationDays + ' يوماً)';
        evidence = '﴿وَالَّذِينَ يُتَوَفَّوْنَ مِنكُمْ وَيَذَرُونَ أَزْوَاجًا يَتَرَبَّصْنَ بِأَنفُسِهِنَّ أَرْبَعَةَ أَشْهُرٍ وَعَشْرًا﴾ (البقرة: 234)';
        rules = [
          'يلزم الإحداد خلال المدة: اجتناب الزينة والطيب والحلي واللباس الزاهي لغير ضرورة.',
          'تعتد في بيت الزوجية الذي توفي زوجها وهي فيه، ويجوز الخروج نهاراً للحاجة والعمل والعلاج.',
          'تبدأ عدة الوفاة من يوم الوفاة نفسه، ولا يجوز الخطبة التصريحية خلال العدة (ويجوز التعريض).',
          'الاعتبار الشرعي بالأشهر القمرية (الهجرية)، فإن كان يوم الوفاة في أثناء الشهر أُتمت الشهور القمرية بالأيام بحسب ما أفتى به أهل العلم (نحو 128–130 يوماً).'
        ];
        break;
      }
      case 'death_pregnant': {
        title = 'عدة الوفاة (الحامل)';
        if (expectedDelivery && expectedDelivery > startDate) {
          endDate = expectedDelivery;
          durationDays = Math.round((endDate - startDate) / 86400000);
          durationLabel = 'تنتهي بوضع الحمل (تاريخ متوقع: نحو ' + durationDays + ' يوماً)';
        } else {
          durationLabel = 'تنتهي بوضع الحمل ولو بعد الوفاة بأيام قليلة أو أشهر';
        }
        evidence = '﴿وَأُولَاتُ الْأَحْمَالِ أَجَلُهُنَّ أَن يَضَعْنَ حَمْلَهُنَّ﴾ (الطلاق: 4)';
        rules = [
          'تنتهي عدة الحامل المتوفى عنها زوجها بوضع الحمل كاملاً، سواء قصرت المدة أم طالت.',
          'تلزمها أحكام الإحداد المعتادة حتى الولادة.'
        ];
        break;
      }
      case 'divorce_menstruating': {
        title = 'عدة الطلاق (ذات الحيض)';
        durationDays = cycleLength * 3;
        endDate = addDays(startDate, durationDays);
        durationLabel = 'ثلاثة قروء (تقديراً: ' + durationDays + ' يوماً بمتوسط دورة ' + cycleLength + ' يوماً)';
        evidence = '﴿وَالْمُطَلَّقَاتُ يَتَرَبَّصْنَ بِأَنفُسِهِنَّ ثَلَاثَةَ قُرُوءٍ﴾ (البقرة: 228)';
        note = 'الموعد محسوب تقديرياً بناءً على متوسط طول الدورة، والمعيار الشرعي الفعلي هو انتهاء الحيضة الثالثة (عند الحنفية والحنابلة) أو الطهر الثالث (عند الشافعية والمالكية).';
        rules = [
          'لا تنتهي العدة بمجرد الحساب الزمني وحده، بل بتمام ثلاث حيضات/أطهار فعلية.',
          'في الطلاق الرجعي يجوز للزوج مراجعة زوجته خلال العدة، وتثبت لها النفقة والسكنى.',
          'لا يجوز زواج المطلقة من غير زوجها حتى تنقضي العدة.'
        ];
        break;
      }
      case 'divorce_months': {
        title = 'عدة الطلاق (غير ذات حيض: آيسة أو صغيرة)';
        endDate = addLunarMonthsAndDays(startDate, 3, 0);
        durationDays = Math.round((endDate - startDate) / 86400000);
        durationLabel = '3 أشهر هجرية (نحو ' + durationDays + ' يوماً)';
        evidence = '﴿وَاللَّائِي يَئِسْنَ مِنَ الْمَحِيضِ مِن نِّسَائِكُمْ إِنِ ارْتَبْتُمْ فَعِدَّتُهُنَّ ثَلَاثَةُ أَشْهُرٍ وَاللَّائِي لَمْ يَحِضْنَ﴾ (الطلاق: 4)';
        rules = [
          'تُحسب العدة بالأشهر القمرية (الهجرية) لا بالأشهر الميلادية.',
          'تبدأ من تاريخ وقوع الطلاق.'
        ];
        break;
      }
      case 'divorce_pregnant': {
        title = 'عدة الطلاق (الحامل)';
        if (expectedDelivery && expectedDelivery > startDate) {
          endDate = expectedDelivery;
          durationDays = Math.round((endDate - startDate) / 86400000);
          durationLabel = 'تنتهي بوضع الحمل (تاريخ متوقع: نحو ' + durationDays + ' يوماً)';
        } else {
          durationLabel = 'تنتهي بوضع الحمل';
        }
        evidence = '﴿وَأُولَاتُ الْأَحْمَالِ أَجَلُهُنَّ أَن يَضَعْنَ حَمْلَهُنَّ﴾ (الطلاق: 4)';
        rules = [
          'تستحق المطلقة الحامل النفقة والسكنى حتى تضع حملها.',
          'تنتهي العدة بمجرد وضع الحمل.'
        ];
        break;
      }
      case 'divorce_before_consummation': {
        title = 'الطلاق قبل الدخول والخلوة الصحيحة';
        endDate = startDate;
        durationDays = 0;
        durationLabel = 'لا عدة عليها (صفر يوم)';
        evidence = '﴿يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا نَكَحْتُمُ الْمُؤْمِنَاتِ ثُمَّ طَلَّقْتُمُوهُنَّ مِن قَبْلِ أَن تَمَسُّوهُنَّ فَمَا لَكُمْ عَلَيْهِنَّ مِنْ عِدَّةٍ تَعْتَدُّونَهَا﴾ (الأحزاب: 49)';
        rules = [
          'لا تجب العدة إذا وقع الطلاق قبل الدخول الحقيقي والخلوة الصحيحة (فيما يتعلق بالخلوة يُرجع للقانون والمذهب المعتمد).'
        ];
        break;
      }
      case 'khul': {
        title = 'عدة الخُلع';
        const onePeriod = addDays(startDate, cycleLength);
        const threePeriods = addDays(startDate, cycleLength * 3);
        endDate = threePeriods;
        durationDays = cycleLength * 3;
        durationLabel = 'حيضة واحدة (نحو ' + cycleLength + ' يوماً) أو ثلاثة قروء (نحو ' + durationDays + ' يوماً)';
        evidence = 'في المسألة قولان مشهوران لأهل العلم: أحدهما حيضة واحدة (اختيار ابن تيمية وابن القيم وبعض المحاكم)، والآخر ثلاثة قروء كالمطلقة (قول الجمهور والمعتمد في بعض القوانين كالقانون المصري).';
        note = 'التاريخ الاسترشادي الأوّل (حيضة واحدة): ' + formatHijri(onePeriod) + ' (' + formatGreg(onePeriod) + ') — والاحتياط (ثلاثة قروء): ' + formatHijri(threePeriods) + ' (' + formatGreg(threePeriods) + '). يُرجع للقضاء أو دار الإفتاء في بلدك.';
        rules = [
          'لا رجعة للزوج في الخُلع لأنه فسخ أو طلاق بائن صغرى بعوض.',
          'أكثر القوانين المصرية تأخذ بثلاثة قروء، بينما تأخذ بعض الفتاوى والمحاكم السعودية بقول حيضة واحدة لاستبراء الرحم.'
        ];
        break;
      }
      default:
        return calculate(Object.assign({}, input, { type: 'death' }));
    }

    const remainingDays = endDate ? Math.round((endDate - todayUTC) / 86400000) : null;
    const isCompleted = remainingDays !== null && remainingDays <= 0;

    return {
      type,
      title,
      startISO: toISODate(startDate),
      startHijri: formatHijri(startDate),
      startGreg: formatGreg(startDate),
      endISO: endDate ? toISODate(endDate) : '',
      endHijri: endDate ? formatHijri(endDate) : 'بوضع الحمل',
      endGreg: endDate ? formatGreg(endDate) : 'عند تاريخ الولادة الفعلي',
      durationDays,
      durationLabel,
      remainingDays,
      isCompleted,
      evidence,
      note,
      rules
    };
  }

  return {
    calculate,
    dateToHijri,
    formatHijri,
    formatGreg,
    addLunarMonthsAndDays
  };
});
