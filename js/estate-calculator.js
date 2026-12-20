/* ==========================================================================
   EstateCalculator — حاسبة تصفية التركة وتوزيع الأعيان (عقار / أرض / أسهم)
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
    root.EstateCalculator = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Tafqeet) {
  'use strict';

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  /**
   * @param {object} input
   *   grossEstate: number
   *   funeralCosts: number
   *   debts: number
   *   willAmount: number
   *   heirsApprovedExcessWill: boolean
   *   currency: string
   *   heirsShares: Array<{ name, count, ratio, fraction }>
   *   assets: Array<{ id, type: 'property'|'land'|'stocks'|'cash', name, quantity, unit, estimatedValue }>
   */
  function liquidate(input) {
    input = input || {};
    const currency = input.currency || 'EGP';
    const grossEstate = num(input.grossEstate);
    const funeralCosts = num(input.funeralCosts);
    const debts = num(input.debts);
    const requestedWill = num(input.willAmount);
    const heirsApprovedExcess = Boolean(input.heirsApprovedExcessWill);
    const heirsShares = Array.isArray(input.heirsShares) ? input.heirsShares : [];
    const assets = Array.isArray(input.assets) ? input.assets : [];

    const alerts = [];

    const afterFuneral = Math.max(0, grossEstate - funeralCosts);
    if (funeralCosts > grossEstate) {
      alerts.push({
        level: 'warning',
        text: 'مؤن التجهيز والدفن تتجاوز إجمالي التركة المدخل. يرجى مراجعة الأرقام.'
      });
    }

    const afterDebts = Math.max(0, afterFuneral - debts);
    if (debts > afterFuneral) {
      alerts.push({
        level: 'danger',
        text: 'الديون تستغرق كامل التركة المتبقية بعد مؤن التجهيز (لا يتبقى شيء للوصية أو الورثة، ويتحمل الدين بقدر التركة فقط شرعاً).'
      });
    }

    // حد الثلث الشرعي من الباقي بعد التجهيز والديون
    const thirdLimit = afterDebts / 3;
    const exceedsThird = requestedWill > thirdLimit + 0.0001;

    let appliedWill = requestedWill;
    let excessWill = 0;

    if (exceedsThird) {
      excessWill = requestedWill - thirdLimit;
      if (heirsApprovedExcess) {
        appliedWill = Math.min(requestedWill, afterDebts);
        alerts.push({
          level: 'warning',
          text: 'الوصية تتجاوز الثلث الشرعي بمقدار ' + formatNum(excessWill) + ' — تم اعتمادها كاملاً بناءً على خيار «إجازة الورثة للزائد».'
        });
      } else {
        appliedWill = thirdLimit;
        alerts.push({
          level: 'danger',
          text: 'تنبيه شرعي: الوصية المدخلة تتجاوز حد الثلث المسموح به شرعاً (' + formatNum(thirdLimit) + '). تم تقييدها تلقائياً عند الثلث، وما زاد (' + formatNum(excessWill) + ') لا ينفذ إلا بإجازة الورثة الرشداء.'
        });
      }
    }

    const netEstate = Math.max(0, afterDebts - appliedWill);

    // توزيع صافي التركة نقداً على الورثة
    const cashDistribution = heirsShares.map((h) => {
      const ratio = num(h.ratio);
      const count = Math.max(1, Math.floor(Number(h.count) || 1));
      const totalAmt = netEstate * ratio;
      const perPerson = totalAmt / count;
      return {
        name: h.name,
        count,
        fraction: h.fraction || '',
        percentage: ratio * 100,
        qirat: ratio * 24, // حصة من 24 قيراطاً
        totalAmount: totalAmt,
        perPersonAmount: perPerson,
        totalTafqeet: Tafqeet ? Tafqeet.tafqeet(totalAmt, currency) : ''
      };
    });

    // توزيع الأعيان (عقار / أرض / أسهم)
    const assetsDistribution = assets
      .filter((a) => num(a.quantity) > 0 || num(a.estimatedValue) > 0)
      .map((a) => {
        const qty = num(a.quantity);
        const estVal = num(a.estimatedValue);
        const isDiscreteStocks = a.type === 'stocks';

        let distributedSum = 0;
        const rows = heirsShares.map((h) => {
          const ratio = num(h.ratio);
          const count = Math.max(1, Math.floor(Number(h.count) || 1));
          const exactQty = qty * ratio;
          const allocatedQty = isDiscreteStocks ? Math.floor(exactQty) : exactQty;
          const remainderFraction = isDiscreteStocks ? exactQty - allocatedQty : 0;
          distributedSum += allocatedQty;

          const qiratShare = ratio * 24;
          const estShare = estVal * ratio;
          const unitPrice = qty > 0 && estVal > 0 ? estVal / qty : 0;
          const cashAdjustment = isDiscreteStocks ? remainderFraction * unitPrice : 0;

          return {
            name: h.name,
            count,
            percentage: ratio * 100,
            qirat: qiratShare,
            exactQty,
            allocatedQty,
            perPersonQty: allocatedQty / count,
            estimatedShare: estShare,
            cashAdjustment
          };
        });

        const leftoverUnits = isDiscreteStocks ? Math.max(0, Math.round(qty - distributedSum)) : 0;

        return {
          id: a.id || '',
          type: a.type || 'property',
          name: a.name || defaultAssetLabel(a.type),
          unit: a.unit || defaultUnitLabel(a.type),
          quantity: qty,
          estimatedValue: estVal,
          isDiscreteStocks,
          leftoverUnits,
          rows
        };
      });

    return {
      currency,
      grossEstate,
      funeralCosts,
      afterFuneral,
      debts,
      afterDebts,
      thirdLimit,
      requestedWill,
      exceedsThird,
      excessWill,
      heirsApprovedExcess,
      appliedWill,
      netEstate,
      netEstateTafqeet: Tafqeet ? Tafqeet.tafqeet(netEstate, currency) : '',
      thirdLimitTafqeet: Tafqeet ? Tafqeet.tafqeet(thirdLimit, currency) : '',
      alerts,
      cashDistribution,
      assetsDistribution
    };
  }

  function defaultAssetLabel(type) {
    switch (type) {
      case 'property': return 'عقار سكني / تجاري';
      case 'land': return 'أرض زراعية / بناء';
      case 'stocks': return 'أسهم وحصص مالية';
      default: return 'أصل مالي / نقد';
    }
  }

  function defaultUnitLabel(type) {
    switch (type) {
      case 'property': return 'م²';
      case 'land': return 'م²';
      case 'stocks': return 'سهم';
      default: return 'وحدة';
    }
  }

  function formatNum(v) {
    return Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  return {
    liquidate,
    defaultAssetLabel,
    defaultUnitLabel
  };
});
