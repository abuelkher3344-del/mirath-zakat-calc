/* ==========================================================================
   FitrKaffarahCalculator — حاسبة زكاة الفطر وفدية الصيام وكفارة اليمين
   إعدادات مسبقة قابلة للتعديل: مصر / السعودية / بلد آخر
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
    root.FitrKaffarahCalculator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Tafqeet) {
  'use strict';

  const COUNTRY_PRESETS = {
    EG: {
      code: 'EG',
      name: 'مصر',
      currency: 'EGP',
      currencySymbol: 'ج.م',
      fitrPerPerson: 35,
      fidyaPerDay: 30,
      kaffarahMealPerPoor: 50,
      saaKg: 2.5,
      note: 'قيم استرشادية قابلة للتعديل وفق إعلان دار الإفتاء المصرية السنوي وأسعار السوق وقت الإخراج.'
    },
    SA: {
      code: 'SA',
      name: 'السعودية',
      currency: 'SAR',
      currencySymbol: 'ر.س',
      fitrPerPerson: 25,
      fidyaPerDay: 20,
      kaffarahMealPerPoor: 25,
      saaKg: 2.75,
      note: 'قيم استرشادية قابلة للتعديل وفق ما تحدده الجهات الرسمية والجمعيات المعتمدة في المملكة (نحو صاع طعام).'
    },
    OTHER: {
      code: 'OTHER',
      name: 'دولة أخرى (مخصص)',
      currency: 'USD',
      currencySymbol: '$',
      fitrPerPerson: 10,
      fidyaPerDay: 10,
      kaffarahMealPerPoor: 12,
      saaKg: 2.5,
      note: 'أدخل القيمة المعتمدة في بلدك حسب فتوى الجهة الشرعية المحلية.'
    }
  };

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function calculate(input) {
    input = input || {};
    const country = COUNTRY_PRESETS[input.country] || COUNTRY_PRESETS.EG;
    const currency = input.currency || country.currency;

    const fitrPeople = Math.max(0, Math.floor(num(input.fitrPeople)));
    const fitrUnit = input.fitrUnit !== undefined ? num(input.fitrUnit) : country.fitrPerPerson;
    const fitrTotal = fitrPeople * fitrUnit;
    const fitrTotalKg = fitrPeople * country.saaKg;

    const fidyaDays = Math.max(0, Math.floor(num(input.fidyaDays)));
    const fidyaUnit = input.fidyaUnit !== undefined ? num(input.fidyaUnit) : country.fidyaPerDay;
    const fidyaTotal = fidyaDays * fidyaUnit;
    const fidyaTotalKg = fidyaDays * 0.75; // نصف صاع تقريبي للوجبة / نحو 750 جم

    const oathsCount = Math.max(0, Math.floor(num(input.oathsCount)));
    const mealCost = input.mealCost !== undefined ? num(input.mealCost) : country.kaffarahMealPerPoor;
    const kaffarahPerOath = mealCost * 10; // إطعام 10 مساكين
    const kaffarahTotal = oathsCount * kaffarahPerOath;

    const grandTotal = fitrTotal + fidyaTotal + kaffarahTotal;

    return {
      country,
      currency,
      fitr: {
        people: fitrPeople,
        unit: fitrUnit,
        total: fitrTotal,
        totalKg: fitrTotalKg,
        tafqeet: Tafqeet ? Tafqeet.tafqeet(fitrTotal, currency) : ''
      },
      fidya: {
        days: fidyaDays,
        unit: fidyaUnit,
        total: fidyaTotal,
        totalKg: fidyaTotalKg,
        tafqeet: Tafqeet ? Tafqeet.tafqeet(fidyaTotal, currency) : ''
      },
      kaffarah: {
        oathsCount,
        mealCost,
        poorCount: oathsCount * 10,
        perOath: kaffarahPerOath,
        total: kaffarahTotal,
        tafqeet: Tafqeet ? Tafqeet.tafqeet(kaffarahTotal, currency) : ''
      },
      grandTotal,
      grandTotalTafqeet: Tafqeet ? Tafqeet.tafqeet(grandTotal, currency) : '',
      notes: [
        country.note,
        'الأصل في زكاة الفطر إخراج صاع من غالب قوت البلد (نحو 2.5 إلى 3 كجم)، ويجوز إخراجها نقداً عند الحنفية ودار الإفتاء المصرية.',
        'ترتيب كفارة اليمين شرعاً: إطعام عشرة مساكين أو كسوتهم أو تحرير رقبة، فمن لم يجد فصيام ثلاثة أيام.'
      ]
    };
  }

  return {
    COUNTRY_PRESETS,
    calculate
  };
});
