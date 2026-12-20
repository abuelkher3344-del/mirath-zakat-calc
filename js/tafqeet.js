/* ==========================================================================
   ArabicTafqeet — تحويل الأرقام إلى كلمات عربية سليمة (التفقيط)
   يدعم العملات: EGP, SAR, AED, KWD, USD
   ========================================================================== */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.ArabicTafqeet = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const CURRENCIES = {
    EGP: {
      code: 'EGP',
      symbol: 'ج.م',
      name: 'جنيه مصري',
      major: ['جنيه مصري', 'جنيهان مصريان', 'جنيهات مصرية', 'جنيهاً مصرياً'],
      minor: ['قرش', 'قرشان', 'قروش', 'قرشاً'],
      decimals: 2
    },
    SAR: {
      code: 'SAR',
      symbol: 'ر.س',
      name: 'ريال سعودي',
      major: ['ريال سعودي', 'ريالان سعوديان', 'ريالات سعودية', 'ريالاً سعودياً'],
      minor: ['هللة', 'هللتان', 'هللات', 'هللة'],
      decimals: 2
    },
    AED: {
      code: 'AED',
      symbol: 'د.إ',
      name: 'درهم إماراتي',
      major: ['درهم إماراتي', 'درهمان إماراتيان', 'دراهم إماراتية', 'درهماً إماراتياً'],
      minor: ['فلس', 'فلسان', 'فلوس', 'فلساً'],
      decimals: 2
    },
    KWD: {
      code: 'KWD',
      symbol: 'د.ك',
      name: 'دينار كويتي',
      major: ['دينار كويتي', 'ديناران كويتيان', 'دنانير كويتية', 'ديناراً كويتياً'],
      minor: ['فلس', 'فلسان', 'فلوس', 'فلساً'],
      decimals: 3
    },
    USD: {
      code: 'USD',
      symbol: '$',
      name: 'دولار أمريكي',
      major: ['دولار أمريكي', 'دولاران أمريكيان', 'دولارات أمريكية', 'دولاراً أمريكياً'],
      minor: ['سنت', 'سنتان', 'سنتات', 'سنتاً'],
      decimals: 2
    }
  };

  const ONES = [
    '', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
    'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر',
    'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'
  ];

  const TENS = [
    '', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'
  ];

  const HUNDREDS = [
    '', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة',
    'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'
  ];

  const SCALES = [
    { forms: ['', '', '', ''] },
    { forms: ['ألف', 'ألفان', 'آلاف', 'ألفاً'] },
    { forms: ['مليون', 'مليونان', 'ملايين', 'مليوناً'] },
    { forms: ['مليار', 'ملياران', 'مليارات', 'ملياراً'] },
    { forms: ['تريليون', 'تريليونان', 'تريليونات', 'تريليوناً'] }
  ];

  function convertUnder1000(n) {
    n = Math.floor(n);
    if (n === 0) return '';
    const parts = [];
    const h = Math.floor(n / 100);
    const rem = n % 100;
    if (h > 0) parts.push(HUNDREDS[h]);
    if (rem > 0) {
      if (rem < 20) {
        parts.push(ONES[rem]);
      } else {
        const o = rem % 10;
        const t = Math.floor(rem / 10);
        if (o > 0) {
          parts.push(ONES[o] + ' و' + TENS[t]);
        } else {
          parts.push(TENS[t]);
        }
      }
    }
    return parts.join(' و');
  }

  function unitForm(value, forms) {
    const abs = Math.floor(Math.abs(value));
    if (abs === 1) return forms[0];
    if (abs === 2) return forms[1];
    const mod100 = abs % 100;
    if (mod100 >= 3 && mod100 <= 10) return forms[2];
    if (mod100 >= 11 && mod100 <= 99) return forms[3];
    return forms[0];
  }

  function numberToWords(num) {
    if (!Number.isFinite(num)) return 'صفر';
    const negative = num < 0;
    const abs = Math.floor(Math.abs(num));
    if (abs === 0) return 'صفر';

    const groups = [];
    let temp = abs;
    while (temp > 0) {
      groups.push(temp % 1000);
      temp = Math.floor(temp / 1000);
    }

    const parts = [];
    for (let i = groups.length - 1; i >= 0; i--) {
      const g = groups[i];
      if (g === 0) continue;

      if (i === 0) {
        parts.push(convertUnder1000(g));
      } else {
        const forms = SCALES[i] ? SCALES[i].forms : SCALES[SCALES.length - 1].forms;
        if (g === 1) {
          parts.push(forms[0]);
        } else if (g === 2) {
          parts.push(forms[1]);
        } else {
          parts.push(convertUnder1000(g) + ' ' + unitForm(g, forms));
        }
      }
    }

    return (negative ? 'سالب ' : '') + parts.join(' و');
  }

  function formatAmountWithCurrency(amount, currencyCode) {
    const curr = CURRENCIES[currencyCode] || CURRENCIES.EGP;
    if (!Number.isFinite(amount)) amount = 0;
    const neg = amount < 0;
    const factor = Math.pow(10, curr.decimals);
    const totalMinor = Math.round(Math.abs(amount) * factor);
    const majorVal = Math.floor(totalMinor / factor);
    const minorVal = totalMinor % factor;

    const pieces = [];

    if (majorVal === 0 && minorVal === 0) {
      return 'صفر ' + curr.major[0] + ' فقط لا غير';
    }

    if (majorVal > 0) {
      if (majorVal === 1) {
        pieces.push(curr.major[0] + ' واحد');
      } else if (majorVal === 2) {
        pieces.push(curr.major[1]);
      } else {
        pieces.push(numberToWords(majorVal) + ' ' + unitForm(majorVal, curr.major));
      }
    }

    if (minorVal > 0) {
      if (minorVal === 1) {
        pieces.push(curr.minor[0] + ' واحد');
      } else if (minorVal === 2) {
        pieces.push(curr.minor[1]);
      } else {
        pieces.push(numberToWords(minorVal) + ' ' + unitForm(minorVal, curr.minor));
      }
    }

    return (neg ? 'سالب ' : '') + pieces.join(' و') + ' فقط لا غير';
  }

  function formatNumber(amount, decimals) {
    if (!Number.isFinite(amount)) return '0';
    const d = typeof decimals === 'number' ? decimals : 2;
    return Number(amount).toLocaleString('en-US', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  }

  function getCurrency(code) {
    return CURRENCIES[code] || CURRENCIES.EGP;
  }

  return {
    CURRENCIES,
    getCurrency,
    numberToWords,
    tafqeet: formatAmountWithCurrency,
    formatNumber
  };
});
