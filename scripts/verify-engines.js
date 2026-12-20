'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const Tafqeet = require(path.join(ROOT, 'js', 'tafqeet.js'));
const Mirath = require(path.join(ROOT, 'js', 'mirath-engine.js'));
const Estate = require(path.join(ROOT, 'js', 'estate-calculator.js'));
const Rights = require(path.join(ROOT, 'js', 'rights-data.js'));
const Iddah = require(path.join(ROOT, 'js', 'iddah-calculator.js'));
const Zakat = require(path.join(ROOT, 'js', 'zakat-calculator.js'));
const FK = require(path.join(ROOT, 'js', 'fitr-kaffarah.js'));

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('✓ PASS:', name);
  } catch (err) {
    failed++;
    console.error('✗ FAIL:', name, '->', err.message);
  }
}

function shareMap(res) {
  const m = {};
  res.shares.forEach((s) => { m[s.key] = s; });
  return m;
}

function approx(a, b, eps = 1e-6) {
  return Math.abs(a - b) <= eps;
}

// 1. Tafqeet tests
test('Tafqeet: zero and positive EGP/SAR', () => {
  assert.ok(Tafqeet.tafqeet(0, 'EGP').includes('صفر'));
  const s1 = Tafqeet.tafqeet(125000, 'EGP');
  assert.ok(s1.includes('مائة وخمسة وعشرون ألف'), 'got: ' + s1);
  assert.ok(s1.includes('جنيهاً مصرياً') || s1.includes('جنيه'), 'got: ' + s1);
  const s2 = Tafqeet.tafqeet(250.5, 'SAR');
  assert.ok(s2.includes('مائتان وخمسون'), 'got: ' + s2);
  assert.ok(s2.includes('هللة'), 'got: ' + s2);
});

// 2. Mirath tests (14 canonical cases)
test('Mirath 1: Wife + Mother + 2 Sons + 1 Daughter = 1', () => {
  const r = Mirath.calculate({ estateAmount: 240000, heirs: { wife: 1, mother: 1, son: 2, daughter: 1 } });
  const m = shareMap(r);
  assert.strictEqual(r.valid, true);
  assert.strictEqual(m.wife.fraction, '1/8');
  assert.strictEqual(m.mother.fraction, '1/6');
  assert.ok(approx(r.totalRatio, 1));
  assert.ok(approx(m.wife.totalAmount, 30000));
  assert.ok(approx(m.mother.totalAmount, 40000));
  assert.ok(approx(m.son.totalAmount + m.daughter.totalAmount, 170000));
});

test('Mirath 2: Awl (زوج + أختان شقيقتان = 3/6 + 4/6 -> 3/7 + 4/7)', () => {
  const r = Mirath.calculate({ estateAmount: 70000, heirs: { husband: 1, full_sister: 2 } });
  const m = shareMap(r);
  assert.strictEqual(r.caseType, 'عول');
  assert.strictEqual(r.baseDenom, '6');
  assert.strictEqual(r.finalDenom, '7');
  assert.strictEqual(m.husband.fraction, '3/7');
  assert.strictEqual(m.full_sister.fraction, '4/7');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 3: Awl Al-Minbariyyah (زوجة + أب + أم + بنتان -> عالت من 24 إلى 27)', () => {
  const r = Mirath.calculate({ estateAmount: 270000, heirs: { wife: 1, father: 1, mother: 1, daughter: 2 } });
  const m = shareMap(r);
  assert.strictEqual(r.caseType, 'عول');
  assert.strictEqual(r.baseDenom, '24');
  assert.strictEqual(r.finalDenom, '27');
  assert.ok(approx(m.wife.totalAmount, 30000));
  assert.ok(approx(m.father.totalAmount, 40000));
  assert.ok(approx(m.mother.totalAmount, 40000));
  assert.ok(approx(m.daughter.totalAmount, 160000));
});

test('Mirath 4: Umariyya 1 (زوج + أم + أب)', () => {
  const r = Mirath.calculate({ estateAmount: 60000, heirs: { husband: 1, mother: 1, father: 1 } });
  const m = shareMap(r);
  assert.strictEqual(m.husband.fraction, '1/2');
  assert.strictEqual(m.mother.fraction, '1/6');
  assert.strictEqual(m.father.fraction, '1/3');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 5: Umariyya 2 (زوجة + أم + أب)', () => {
  const r = Mirath.calculate({ estateAmount: 40000, heirs: { wife: 1, mother: 1, father: 1 } });
  const m = shareMap(r);
  assert.strictEqual(m.wife.fraction, '1/4');
  assert.strictEqual(m.mother.fraction, '1/4');
  assert.strictEqual(m.father.fraction, '1/2');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 6: Radd without spouse (بنت + أم -> 3/4 + 1/4)', () => {
  const r = Mirath.calculate({ estateAmount: 80000, heirs: { daughter: 1, mother: 1 } });
  const m = shareMap(r);
  assert.strictEqual(r.caseType, 'رد');
  assert.strictEqual(m.daughter.fraction, '3/4');
  assert.strictEqual(m.mother.fraction, '1/4');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 7: Radd with spouse (زوجة + بنت -> زوجة 1/8، بنت 7/8)', () => {
  const r = Mirath.calculate({ estateAmount: 80000, heirs: { wife: 1, daughter: 1 } });
  const m = shareMap(r);
  assert.strictEqual(r.caseType, 'رد');
  assert.strictEqual(m.wife.fraction, '1/8');
  assert.strictEqual(m.daughter.fraction, '7/8');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 8: Takmilat Al-Thuluthayn (بنت + بنت ابن + عم شقيق)', () => {
  const r = Mirath.calculate({ estateAmount: 60000, heirs: { daughter: 1, sons_daughter: 1, full_uncle: 1 } });
  const m = shareMap(r);
  assert.strictEqual(m.daughter.fraction, '1/2');
  assert.strictEqual(m.sons_daughter.fraction, '1/6');
  assert.strictEqual(m.full_uncle.fraction, '1/3');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 9: Blocking (أب + جد + ابن + أخ شقيق + عم)', () => {
  const r = Mirath.calculate({
    estateAmount: 120000,
    heirs: { father: 1, grandfather: 1, son: 1, full_brother: 1, full_uncle: 1 }
  });
  const m = shareMap(r);
  assert.strictEqual(m.father.fraction, '1/6');
  assert.strictEqual(m.son.fraction, '5/6');
  assert.strictEqual(r.blocked.length, 3);
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 10: Maternal siblings equal share (أم + أخ لأم + أخت لأم + عم)', () => {
  const r = Mirath.calculate({
    estateAmount: 60000,
    heirs: { mother: 1, maternal_brother: 1, maternal_sister: 1, full_uncle: 1 }
  });
  const m = shareMap(r);
  assert.strictEqual(m.mother.fraction, '1/6'); // 2 siblings reduce mother to 1/6
  assert.strictEqual(m.maternal_brother.fraction, '1/6');
  assert.strictEqual(m.maternal_sister.fraction, '1/6');
  assert.strictEqual(m.full_uncle.fraction, '1/2');
  assert.ok(approx(r.totalRatio, 1));
});

test('Mirath 11: Akhdariyyah (زوج + أم + جد + أخت شقيقة على مذهب الجمهور = 9/27, 6/27, 8/27, 4/27)', () => {
  const r = Mirath.calculate({
    estateAmount: 27000,
    doctrine: 'majority',
    heirs: { husband: 1, mother: 1, grandfather: 1, full_sister: 1 }
  });
  const m = shareMap(r);
  assert.strictEqual(r.finalDenom, '27');
  assert.ok(approx(m.husband.totalAmount, 9000));
  assert.ok(approx(m.mother.totalAmount, 6000));
  assert.ok(approx(m.grandfather.totalAmount, 8000));
  assert.ok(approx(m.full_sister.totalAmount, 4000));
});

test('Mirath 12: Grandfather vs Siblings (Hanafi blocks brothers)', () => {
  const r = Mirath.calculate({
    estateAmount: 100000,
    doctrine: 'hanafi',
    heirs: { grandfather: 1, full_brother: 2 }
  });
  const m = shareMap(r);
  assert.strictEqual(m.grandfather.fraction, '1');
  assert.strictEqual(r.blocked.length, 1);
});

test('Mirath 13: Grandfather with 1 Full Brother (Majority muqasama = 1/2 each)', () => {
  const r = Mirath.calculate({
    estateAmount: 100000,
    doctrine: 'majority',
    heirs: { grandfather: 1, full_brother: 1 }
  });
  const m = shareMap(r);
  assert.strictEqual(m.grandfather.fraction, '1/2');
  assert.strictEqual(m.full_brother.fraction, '1/2');
});

test('Mirath 14: Dhawi al-Arham (عمة + خال -> 2/3 + 1/3)', () => {
  const r = Mirath.calculate({
    estateAmount: 90000,
    heirs: { paternal_aunt: 1, maternal_uncle: 1 }
  });
  const m = shareMap(r);
  assert.strictEqual(r.caseType, 'ذوو الأرحام');
  assert.strictEqual(m.paternal_aunt.fraction, '2/3');
  assert.strictEqual(m.maternal_uncle.fraction, '1/3');
  assert.ok(approx(r.totalRatio, 1));
});

// 3. Estate liquidation
test('Estate: caps will at 1/3 and alerts when excess not approved', () => {
  const res = Estate.liquidate({
    grossEstate: 1000000,
    funeralCosts: 10000,
    debts: 90000,
    willAmount: 400000, // exceeds 300,000
    heirsApprovedExcessWill: false,
    currency: 'EGP',
    heirsShares: [{ name: 'الابن', count: 1, ratio: 1, fraction: '1' }],
    assets: [{ type: 'stocks', name: 'أسهم', quantity: 101, unit: 'سهم', estimatedValue: 10100 }]
  });
  assert.strictEqual(res.afterDebts, 900000);
  assert.strictEqual(res.thirdLimit, 300000);
  assert.strictEqual(res.exceedsThird, true);
  assert.strictEqual(res.appliedWill, 300000);
  assert.strictEqual(res.netEstate, 600000);
  assert.ok(res.alerts.length >= 1);
});

// 4. Rights data
test('RightsData: has all 7 required tabs', () => {
  assert.strictEqual(Rights.TABS.length, 7);
  const titles = Rights.TABS.map((t) => t.title).join(' ');
  ['الزوجة', 'المطلقة', 'الأرملة', 'الابن', 'البنت', 'العم', 'الخال'].forEach((k) => {
    assert.ok(titles.includes(k), 'Missing tab: ' + k);
  });
});

// 5. Iddah calculator
test('Iddah: death = 4 lunar months + 10 days (126-132 days)', () => {
  const r = Iddah.calculate({ type: 'death', startDate: '2026-12-01' });
  assert.ok(r.durationDays >= 126 && r.durationDays <= 132, 'got days: ' + r.durationDays);
  assert.ok(r.endHijri.includes('هـ'));
  assert.ok(r.endGreg.includes('م'));
});

test('Iddah: divorce before consummation = 0 days', () => {
  const r = Iddah.calculate({ type: 'divorce_before_consummation', startDate: '2026-12-01' });
  assert.strictEqual(r.durationDays, 0);
});

test('Iddah: divorce menstruating 3 cycles = 84 days for 28-day cycle', () => {
  const r = Iddah.calculate({ type: 'divorce_menstruating', startDate: '2026-12-01', cycleLength: 28 });
  assert.strictEqual(r.durationDays, 84);
});

// 6. Zakat calculator
test('Zakat: gold carat conversion and nisab threshold', () => {
  const r = Zakat.calculate({
    currency: 'EGP',
    nisabStandard: 'gold',
    goldPrice24: 4000,
    silverPrice: 50,
    cashOnHand: 300000,
    gold21Grams: 48 // 42g pure 24k -> 168,000
  });
  assert.ok(approx(r.pureGoldGrams, 42));
  assert.strictEqual(r.nisabValue, 340000);
  assert.strictEqual(r.reachesNisab, true);
  assert.ok(approx(r.totalZakatable, 468000));
  assert.ok(approx(r.totalZakat, 468000 * 0.025));
});

// 7. Fitr & Kaffarah
test('Fitr & Kaffarah: Egypt and Saudi presets', () => {
  const eg = FK.calculate({ country: 'EG', fitrPeople: 4, fidyaDays: 10, oathsCount: 1 });
  assert.strictEqual(eg.currency, 'EGP');
  assert.strictEqual(eg.fitr.total, 4 * 35);
  assert.strictEqual(eg.kaffarah.total, 10 * 50);

  const sa = FK.calculate({ country: 'SA', fitrPeople: 5, fidyaDays: 0, oathsCount: 2 });
  assert.strictEqual(sa.currency, 'SAR');
  assert.strictEqual(sa.fitr.total, 5 * 25);
  assert.strictEqual(sa.kaffarah.total, 20 * 25);
});

// 8. Manifest, Sitemap, and HTML asset reference integrity
test('PWA/SEO files and index.html local asset links exist', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  assert.strictEqual(manifest.dir, 'rtl');
  assert.strictEqual(manifest.lang, 'ar');
  manifest.icons.forEach((ic) => {
    assert.ok(fs.existsSync(path.join(ROOT, ic.src)), 'Missing icon: ' + ic.src);
  });

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes('<h1>حاسبة المواريث والزكاة والحقوق الشرعية</h1>'));
  assert.ok(html.includes('capture="environment"'));
  assert.ok(html.includes('unified-footer.js'));
  assert.ok(html.includes('abuelkher-unified-footer'));

  const refRegex = /(?:src|href)="(css\/[^"]+|js\/[^"]+|assets\/[^"]+|manifest\.webmanifest|privacy\.html)"/g;
  let m;
  let count = 0;
  while ((m = refRegex.exec(html)) !== null) {
    count++;
    assert.ok(fs.existsSync(path.join(ROOT, m[1])), 'Missing referenced file: ' + m[1]);
  }
  assert.ok(count >= 12, 'Expected >=12 local refs, got ' + count);

  const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('https://abuelkher3344-del.github.io/mirath-zakat-calc/'));
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
