/* ==========================================================================
   ZakatCalculator — حاسبة الزكاة الشاملة (النقد، الذهب، الفضة، عروض التجارة، الأسهم)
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
    root.ZakatCalculator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Tafqeet) {
  'use strict';

  const GOLD_NISAB_GRAMS = 85;
  const SILVER_NISAB_GRAMS = 595;
  const RATE_HIJRI = 0.025; // 2.5%
  const RATE_GREG = 0.025775; // 2.5775%

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  function calculate(input) {
    input = input || {};
    const currency = input.currency || 'EGP';
    const nisabStandard = input.nisabStandard === 'silver' ? 'silver' : 'gold';
    const calendarType = input.calendarType === 'greg' ? 'greg' : 'hijri';
    const rate = calendarType === 'greg' ? RATE_GREG : RATE_HIJRI;

    const goldPrice24 = num(input.goldPrice24);
    const silverPrice = num(input.silverPrice);

    // 1. النقد والمدخرات
    const cashOnHand = num(input.cashOnHand);
    const bankDeposits = num(input.bankDeposits);
    const receivableDebts = num(input.receivableDebts); // ديون مرجوة السداد
    const payableDebts = num(input.payableDebts); // ديون حالّة عليه
    const netCash = cashOnHand + bankDeposits + receivableDebts - payableDebts;

    // 2. الذهب والفضة
    const gold24Grams = num(input.gold24Grams);
    const gold21Grams = num(input.gold21Grams);
    const gold18Grams = num(input.gold18Grams);
    const includeJewelry = Boolean(input.includeJewelry);

    const pureGoldGrams =
      gold24Grams +
      gold21Grams * (21 / 24) +
      gold18Grams * (18 / 24);
    const goldValue = pureGoldGrams * goldPrice24;

    const silverGrams = num(input.silverGrams);
    const silverValue = silverGrams * silverPrice;

    // 3. عروض التجارة
    const inventoryValue = num(input.inventoryValue);
    const tradeCash = num(input.tradeCash);
    const tradeReceivables = num(input.tradeReceivables);
    const tradePayables = num(input.tradePayables);
    const netTrade = inventoryValue + tradeCash + tradeReceivables - tradePayables;

    // 4. الأسهم والاستثمارات
    const tradingStocksValue = num(input.tradingStocksValue); // أسهم مضاربة
    const investStocksValue = num(input.investStocksValue); // أسهم استثمار طويلة الأجل
    const investZakatPct = Math.min(100, Math.max(0, num(input.investZakatPct || 30))) / 100;
    const zakatableStocks = tradingStocksValue + investStocksValue * investZakatPct;

    // إجمالي الوعاء الزكوي (لا يقل عن 0)
    const rawTotal = netCash + goldValue + silverValue + netTrade + zakatableStocks;
    const totalZakatable = Math.max(0, rawTotal);

    // النصاب
    const goldNisabValue = GOLD_NISAB_GRAMS * goldPrice24;
    const silverNisabValue = SILVER_NISAB_GRAMS * silverPrice;
    let nisabValue = nisabStandard === 'silver' ? silverNisabValue : goldNisabValue;
    let nisabNote = '';
    if (nisabValue <= 0) {
      nisabNote = nisabStandard === 'gold'
        ? 'يرجى إدخال سعر جرام الذهب عيار 24 لتحديد قيمة النصاب تلقائياً.'
        : 'يرجى إدخال سعر جرام الفضة لتحديد قيمة النصاب تلقائياً.';
    }

    const reachesNisab = nisabValue > 0 && totalZakatable >= nisabValue;
    const totalZakat = reachesNisab ? totalZakatable * rate : 0;

    const breakdown = [
      {
        id: 'cash',
        label: 'النقد والمدخرات (بعد خصم الديون الحالة)',
        value: Math.max(0, netCash),
        zakat: reachesNisab ? Math.max(0, netCash) * rate : 0
      },
      {
        id: 'gold',
        label: 'الذهب (مكافئ ' + pureGoldGrams.toFixed(2) + ' جم عيار 24)',
        value: goldValue,
        zakat: reachesNisab ? goldValue * rate : 0
      },
      {
        id: 'silver',
        label: 'الفضة (' + silverGrams.toFixed(2) + ' جم)',
        value: silverValue,
        zakat: reachesNisab ? silverValue * rate : 0
      },
      {
        id: 'trade',
        label: 'عروض التجارة الصافية',
        value: Math.max(0, netTrade),
        zakat: reachesNisab ? Math.max(0, netTrade) * rate : 0
      },
      {
        id: 'stocks',
        label: 'الأسهم (المضاربة + النسبة الزكوية للاستثمار)',
        value: zakatableStocks,
        zakat: reachesNisab ? zakatableStocks * rate : 0
      }
    ];

    const notes = [];
    if (nisabNote) notes.push(nisabNote);
    if (!includeJewelry && pureGoldGrams > 0) {
      notes.push('أُدخل الذهب على أساس أنه للادخار أو الاستثمار؛ أما حُلي الزينة المعتادة ففي وجوب زكاتها خلاف مشهور بين أهل العلم (أوجبها الحنفية ولم يوجبها الجمهور).');
    } else if (includeJewelry) {
      notes.push('تم احتساب حُلي الذهب ضمن الوعاء الزكوي وفق قول الأحناف والأحوط.');
    }
    if (rawTotal < 0) {
      notes.push('الديون الحالية تتجاوز الأصول المدخلة، لذا لا تجب الزكاة حالياً.');
    }

    return {
      currency,
      nisabStandard,
      calendarType,
      rate,
      ratePercent: rate * 100,
      goldPrice24,
      silverPrice,
      pureGoldGrams,
      goldNisabValue,
      silverNisabValue,
      nisabValue,
      nisabTafqeet: Tafqeet ? Tafqeet.tafqeet(nisabValue, currency) : '',
      totalZakatable,
      totalZakatableTafqeet: Tafqeet ? Tafqeet.tafqeet(totalZakatable, currency) : '',
      reachesNisab,
      totalZakat,
      totalZakatTafqeet: Tafqeet ? Tafqeet.tafqeet(totalZakat, currency) : '',
      monthlyEquivalent: totalZakat / 12,
      breakdown,
      notes
    };
  }

  return {
    GOLD_NISAB_GRAMS,
    SILVER_NISAB_GRAMS,
    RATE_HIJRI,
    RATE_GREG,
    calculate
  };
});
