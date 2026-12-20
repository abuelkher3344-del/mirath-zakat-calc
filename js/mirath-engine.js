/* ==========================================================================
   MirathEngine — محرك حساب المواريث الشرعية بالكسور المضبوطة
   يدعم الفروض والعصبات والحجب والعمريتين والعول والرد والجد مع الإخوة وذوي الأرحام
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
    root.MirathEngine = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (Tafqeet) {
  'use strict';

  // ==================== Exact Rational Math (BigInt) ====================
  function absBI(a) { return a < 0n ? -a : a; }

  function gcd(a, b) {
    a = absBI(a);
    b = absBI(b);
    while (b !== 0n) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a === 0n ? 1n : a;
  }

  function lcm(a, b) {
    if (a === 0n || b === 0n) return 1n;
    return absBI((a / gcd(a, b)) * b);
  }

  function F(n, d) {
    n = BigInt(n);
    d = d === undefined ? 1n : BigInt(d);
    if (d === 0n) throw new Error('Division by zero in fraction');
    if (n === 0n) return { n: 0n, d: 1n };
    if (d < 0n) { n = -n; d = -d; }
    const g = gcd(n, d);
    return { n: n / g, d: d / g };
  }

  const ZERO = F(0, 1);
  const ONE = F(1, 1);

  function add(a, b) { return F(a.n * b.d + b.n * a.d, a.d * b.d); }
  function sub(a, b) { return F(a.n * b.d - b.n * a.d, a.d * b.d); }
  function mul(a, b) { return F(a.n * b.n, a.d * b.d); }
  function div(a, b) { return F(a.n * b.d, a.d * b.n); }
  function cmp(a, b) {
    const diff = a.n * b.d - b.n * a.d;
    return diff === 0n ? 0 : diff > 0n ? 1 : -1;
  }
  function isPos(a) { return a.n > 0n; }
  function isZero(a) { return a.n === 0n; }
  function toNum(a) { return Number(a.n) / Number(a.d); }
  function fmtFrac(a) {
    if (a.n === 0n) return '0';
    if (a.d === 1n) return a.n.toString();
    return a.n.toString() + '/' + a.d.toString();
  }

  // ==================== Heir Labels & Metadata ====================
  const HEIR_META = {
    husband: { label: 'الزوج', plural: 'الزوج', group: 'spouses' },
    wife: { label: 'الزوجة', plural: 'الزوجات', group: 'spouses' },
    father: { label: 'الأب', plural: 'الأب', group: 'ascendants' },
    mother: { label: 'الأم', plural: 'الأم', group: 'ascendants' },
    grandfather: { label: 'الجد الصحيح (أب الأب)', plural: 'الجد الصحيح', group: 'ascendants' },
    grandmother_maternal: { label: 'الجدة لأم', plural: 'الجدات لأم', group: 'ascendants' },
    grandmother_paternal: { label: 'الجدة لأب', plural: 'الجدات لأب', group: 'ascendants' },
    son: { label: 'ابن', plural: 'الأبناء', group: 'descendants' },
    daughter: { label: 'بنت', plural: 'البنات', group: 'descendants' },
    sons_son: { label: 'ابن ابن', plural: 'أبناء الابن', group: 'descendants' },
    sons_daughter: { label: 'بنت ابن', plural: 'بنات الابن', group: 'descendants' },
    full_brother: { label: 'أخ شقيق', plural: 'الإخوة الأشقاء', group: 'siblings' },
    full_sister: { label: 'أخت شقيقة', plural: 'الأخوات الشقيقات', group: 'siblings' },
    paternal_brother: { label: 'أخ لأب', plural: 'الإخوة لأب', group: 'siblings' },
    paternal_sister: { label: 'أخت لأب', plural: 'الأخوات لأب', group: 'siblings' },
    maternal_brother: { label: 'أخ لأم', plural: 'الإخوة لأم', group: 'siblings' },
    maternal_sister: { label: 'أخت لأم', plural: 'الأخوات لأم', group: 'siblings' },
    full_nephew: { label: 'ابن أخ شقيق', plural: 'أبناء الأخ الشقيق', group: 'collaterals' },
    paternal_nephew: { label: 'ابن أخ لأب', plural: 'أبناء الأخ لأب', group: 'collaterals' },
    full_uncle: { label: 'عم شقيق', plural: 'الأعمام الأشقاء', group: 'collaterals' },
    paternal_uncle: { label: 'عم لأب', plural: 'الأعمام لأب', group: 'collaterals' },
    full_cousin: { label: 'ابن عم شقيق', plural: 'أبناء العم الشقيق', group: 'collaterals' },
    paternal_cousin: { label: 'ابن عم لأب', plural: 'أبناء العم لأب', group: 'collaterals' },
    // ذوو الأرحام
    daughters_son: { label: 'ابن بنت', plural: 'أبناء البنات', group: 'arham', arhamWeight: 2 },
    daughters_daughter: { label: 'بنت بنت', plural: 'بنات البنات', group: 'arham', arhamWeight: 1 },
    maternal_uncle: { label: 'خال', plural: 'الأخوال', group: 'arham', arhamWeight: 2 },
    maternal_aunt: { label: 'خالة', plural: 'الخالات', group: 'arham', arhamWeight: 1 },
    paternal_aunt: { label: 'عمة', plural: 'العمات', group: 'arham', arhamWeight: 1 }
  };

  function toInt(v, max) {
    const n = Math.floor(Number(v) || 0);
    if (n < 0) return 0;
    return max !== undefined ? Math.min(n, max) : n;
  }

  function normalizeHeirs(raw) {
    raw = raw || {};
    const h = {
      husband: toInt(raw.husband, 1),
      wife: toInt(raw.wife, 4),
      father: toInt(raw.father, 1),
      mother: toInt(raw.mother, 1),
      grandfather: toInt(raw.grandfather, 1),
      grandmother_maternal: toInt(raw.grandmother_maternal, 1),
      grandmother_paternal: toInt(raw.grandmother_paternal, 1),
      son: toInt(raw.son, 50),
      daughter: toInt(raw.daughter, 50),
      sons_son: toInt(raw.sons_son, 50),
      sons_daughter: toInt(raw.sons_daughter, 50),
      full_brother: toInt(raw.full_brother, 50),
      full_sister: toInt(raw.full_sister, 50),
      paternal_brother: toInt(raw.paternal_brother, 50),
      paternal_sister: toInt(raw.paternal_sister, 50),
      maternal_brother: toInt(raw.maternal_brother, 50),
      maternal_sister: toInt(raw.maternal_sister, 50),
      full_nephew: toInt(raw.full_nephew, 50),
      paternal_nephew: toInt(raw.paternal_nephew, 50),
      full_uncle: toInt(raw.full_uncle, 50),
      paternal_uncle: toInt(raw.paternal_uncle, 50),
      full_cousin: toInt(raw.full_cousin, 50),
      paternal_cousin: toInt(raw.paternal_cousin, 50),
      daughters_son: toInt(raw.daughters_son, 50),
      daughters_daughter: toInt(raw.daughters_daughter, 50),
      maternal_uncle: toInt(raw.maternal_uncle, 50),
      maternal_aunt: toInt(raw.maternal_aunt, 50),
      paternal_aunt: toInt(raw.paternal_aunt, 50)
    };
    return h;
  }

  function calculate(input) {
    input = input || {};
    const estateAmount = Math.max(0, Number(input.estateAmount) || 0);
    const currency = input.currency || 'EGP';
    const doctrine = input.doctrine === 'hanafi' ? 'hanafi' : 'majority'; // majority | hanafi
    const h = normalizeHeirs(input.heirs || input);

    const warnings = [];
    const notes = [];
    const blocked = [];

    // Guard: cannot have both husband and wife
    if (h.husband > 0 && h.wife > 0) {
      warnings.push('لا يجتمع الزوج والزوجة في مسألة واحدة (المتوفى إما زوجة أو زوج). يرجى تصحيح المدخلات.');
      return {
        valid: false,
        warnings,
        notes,
        blocked,
        shares: [],
        totalHeirsCount: 0,
        estateAmount,
        currency,
        baseDenom: 1,
        finalDenom: 1,
        caseType: 'خطأ في المدخلات'
      };
    }

    const totalPresent = Object.values(h).reduce((a, b) => a + b, 0);
    if (totalPresent === 0) {
      warnings.push('يرجى إدخال وارث واحد على الأقل لبدء الحساب.');
      return {
        valid: false,
        warnings,
        notes,
        blocked,
        shares: [],
        totalHeirsCount: 0,
        estateAmount,
        currency,
        baseDenom: 1,
        finalDenom: 1,
        caseType: 'لا يوجد ورثة'
      };
    }

    const addBlocked = (key, count, reason) => {
      if (count > 0) {
        blocked.push({
          key,
          name: count > 1 ? HEIR_META[key].plural : HEIR_META[key].label,
          count,
          reason
        });
      }
    };

    // ==================== 1. Determine Presence & Blocking (الحجب) ====================
    const hasMaleDesc = h.son > 0 || h.sons_son > 0;
    const hasFemaleDesc = h.daughter > 0 || h.sons_daughter > 0;
    const hasDesc = hasMaleDesc || hasFemaleDesc;

    const eff = Object.assign({}, h);

    // Grandfather blocked by Father
    if (eff.father > 0 && eff.grandfather > 0) {
      addBlocked('grandfather', eff.grandfather, 'محجوب بالأب');
      eff.grandfather = 0;
    }

    // Grandmothers blocked by Mother
    if (eff.mother > 0) {
      if (eff.grandmother_maternal > 0) {
        addBlocked('grandmother_maternal', eff.grandmother_maternal, 'محجوبة بالأم');
        eff.grandmother_maternal = 0;
      }
      if (eff.grandmother_paternal > 0) {
        addBlocked('grandmother_paternal', eff.grandmother_paternal, 'محجوبة بالأم');
        eff.grandmother_paternal = 0;
      }
    } else if (eff.father > 0 && eff.grandmother_paternal > 0) {
      // الجمهور: الأب يحجب الجدة لأب
      addBlocked('grandmother_paternal', eff.grandmother_paternal, 'محجوبة بالأب عند الجمهور');
      eff.grandmother_paternal = 0;
    }

    // Son's children blocked by Son
    if (eff.son > 0) {
      if (eff.sons_son > 0) {
        addBlocked('sons_son', eff.sons_son, 'محجوب بالابن');
        eff.sons_son = 0;
      }
      if (eff.sons_daughter > 0) {
        addBlocked('sons_daughter', eff.sons_daughter, 'محجوبة بالابن');
        eff.sons_daughter = 0;
      }
    }

    // Daughters >= 2 block son's daughter UNLESS there is a son's son (المعصب)
    let sonsDaughterBlockedByDaughters = false;
    if (eff.daughter >= 2 && eff.sons_daughter > 0 && eff.sons_son === 0) {
      addBlocked('sons_daughter', eff.sons_daughter, 'مستغرقة بالبنات (البنتان فأكثر استكملن الثلثين) ولا يوجد ابن ابن يعصّبها');
      eff.sons_daughter = 0;
      sonsDaughterBlockedByDaughters = true;
    }

    // Maternal siblings blocked by Descendants OR Father OR Grandfather
    if (eff.maternal_brother > 0 || eff.maternal_sister > 0) {
      const matReason = hasDesc
        ? 'محجوب بالفرع الوارث'
        : eff.father > 0
          ? 'محجوب بالأب'
          : eff.grandfather > 0
            ? 'محجوب بالجد الصحيح'
            : null;
      if (matReason) {
        addBlocked('maternal_brother', eff.maternal_brother, matReason);
        addBlocked('maternal_sister', eff.maternal_sister, matReason);
        eff.maternal_brother = 0;
        eff.maternal_sister = 0;
      }
    }

    // Full/Paternal siblings blocked by Male Descendants OR Father
    if (hasMaleDesc || eff.father > 0) {
      const reason = eff.son > 0
        ? 'محجوب بالابن'
        : eff.sons_son > 0
          ? 'محجوب بابن الابن'
          : 'محجوب بالأب';
      ['full_brother', 'full_sister', 'paternal_brother', 'paternal_sister'].forEach((k) => {
        if (eff[k] > 0) {
          addBlocked(k, eff[k], reason);
          eff[k] = 0;
        }
      });
    }

    // Under Hanafi doctrine, Grandfather blocks all Full/Paternal siblings
    if (doctrine === 'hanafi' && eff.grandfather > 0) {
      ['full_brother', 'full_sister', 'paternal_brother', 'paternal_sister'].forEach((k) => {
        if (eff[k] > 0) {
          addBlocked(k, eff[k], 'محجوب بالجد الصحيح (على مذهب أبي حنيفة)');
          eff[k] = 0;
        }
      });
    }

    // Full sisters asaba ma'a al-ghayr (with female descendant and no full brother)
    const fullSisterAsabaWithDaughters =
      eff.full_sister > 0 && eff.full_brother === 0 && hasFemaleDesc && !hasMaleDesc && eff.grandfather === 0;

    // Paternal siblings blocking rules
    if (eff.full_brother > 0) {
      if (eff.paternal_brother > 0) {
        addBlocked('paternal_brother', eff.paternal_brother, 'محجوب بالأخ الشقيق');
        eff.paternal_brother = 0;
      }
      if (eff.paternal_sister > 0) {
        addBlocked('paternal_sister', eff.paternal_sister, 'محجوبة بالأخ الشقيق');
        eff.paternal_sister = 0;
      }
    } else if (fullSisterAsabaWithDaughters) {
      if (eff.paternal_brother > 0) {
        addBlocked('paternal_brother', eff.paternal_brother, 'محجوب بالأخت الشقيقة العصبة مع الغير (بقوة الأخ الشقيق)');
        eff.paternal_brother = 0;
      }
      if (eff.paternal_sister > 0) {
        addBlocked('paternal_sister', eff.paternal_sister, 'محجوبة بالأخت الشقيقة العصبة مع الغير');
        eff.paternal_sister = 0;
      }
    } else if (eff.full_sister >= 2 && eff.paternal_sister > 0 && eff.paternal_brother === 0 && eff.grandfather === 0) {
      addBlocked('paternal_sister', eff.paternal_sister, 'مستغرقة بالأخوات الشقيقات (استكملن الثلثين) ولا يوجد أخ لأب يعصّبها');
      eff.paternal_sister = 0;
    }

    // Paternal sisters asaba ma'a al-ghayr
    const paternalSisterAsabaWithDaughters =
      eff.paternal_sister > 0 && eff.paternal_brother === 0 && eff.full_sister === 0 && eff.full_brother === 0 && hasFemaleDesc && !hasMaleDesc && eff.grandfather === 0;

    // Check if there is any active male/female agnate before nephews/uncles/cousins
    const hasCloserAsaba =
      eff.son > 0 ||
      eff.sons_son > 0 ||
      eff.father > 0 ||
      eff.grandfather > 0 ||
      eff.full_brother > 0 ||
      fullSisterAsabaWithDaughters ||
      eff.paternal_brother > 0 ||
      paternalSisterAsabaWithDaughters;

    const collateralOrder = ['full_nephew', 'paternal_nephew', 'full_uncle', 'paternal_uncle', 'full_cousin', 'paternal_cousin'];
    const collateralReasons = {
      full_nephew: 'ابن الأخ الشقيق',
      paternal_nephew: 'ابن الأخ لأب',
      full_uncle: 'العم الشقيق',
      paternal_uncle: 'العم لأب',
      full_cousin: 'ابن العم الشقيق',
      paternal_cousin: 'ابن العم لأب'
    };

    let activeCollateralKey = null;
    if (hasCloserAsaba) {
      const blockerLabel = eff.son > 0
        ? 'الابن'
        : eff.sons_son > 0
          ? 'ابن الابن'
          : eff.father > 0
            ? 'الأب'
            : eff.grandfather > 0
              ? 'الجد الصحيح'
              : eff.full_brother > 0
                ? 'الأخ الشقيق'
                : fullSisterAsabaWithDaughters
                  ? 'الأخت الشقيقة العصبة مع الغير'
                  : eff.paternal_brother > 0
                    ? 'الأخ لأب'
                    : 'الأخت لأب العصبة مع الغير';
      collateralOrder.forEach((k) => {
        if (eff[k] > 0) {
          addBlocked(k, eff[k], 'محجوب بـ ' + blockerLabel);
          eff[k] = 0;
        }
      });
    } else {
      for (const k of collateralOrder) {
        if (eff[k] > 0) {
          if (!activeCollateralKey) {
            activeCollateralKey = k;
          } else {
            addBlocked(k, eff[k], 'محجوب بالأقرب درجة/قرابة (' + collateralReasons[activeCollateralKey] + ')');
            eff[k] = 0;
          }
        }
      }
    }

    // Sibling count for Mother's share reduction (any 2+ siblings from ORIGINAL heirs)
    const totalSiblingsCount =
      h.full_brother + h.full_sister +
      h.paternal_brother + h.paternal_sister +
      h.maternal_brother + h.maternal_sister;

    // ==================== 2. Compute Fixed Shares (الفروض) & Residuary ====================
    const entries = []; // { key, count, share (Fraction), type, basis }

    const pushEntry = (key, count, share, type, basis) => {
      if (count <= 0 || isZero(share)) return;
      entries.push({ key, count, share, type, basis });
    };

    // Check Umariyyatayn (العمريتان): Spouse + Father + Mother, no descendants, <2 siblings
    const onlyUmariyya =
      (eff.husband > 0 || eff.wife > 0) &&
      eff.father > 0 &&
      eff.mother > 0 &&
      !hasDesc &&
      totalSiblingsCount < 2;

    let caseType = 'عادية';

    // Spouses
    let spouseShare = ZERO;
    if (eff.husband > 0) {
      spouseShare = hasDesc ? F(1, 4) : F(1, 2);
      pushEntry('husband', eff.husband, spouseShare, 'فرض', hasDesc ? 'الربع لوجود الفرع الوارث' : 'النصف لعدم وجود الفرع الوارث');
    } else if (eff.wife > 0) {
      spouseShare = hasDesc ? F(1, 8) : F(1, 4);
      pushEntry('wife', eff.wife, spouseShare, 'فرض', hasDesc ? 'الثمن لوجود الفرع الوارث (يشتركن فيه)' : 'الربع لعدم وجود الفرع الوارث (يشتركن فيه)');
    }

    // Special Case 1: Umariyyatayn (العمريتان)
    if (onlyUmariyya) {
      caseType = eff.husband > 0 ? 'مسألة عمرية (زوج + أم + أب)' : 'مسألة عمرية (زوجة + أم + أب)';
      const remAfterSpouse = sub(ONE, spouseShare);
      const motherShare = mul(remAfterSpouse, F(1, 3));
      const fatherShare = sub(remAfterSpouse, motherShare);
      pushEntry('mother', 1, motherShare, 'فرض', 'ثلث الباقي بعد فرض أحد الزوجين (المسألة العمرية)');
      pushEntry('father', 1, fatherShare, 'تعصيب', 'الباقي تعصيباً بالنفس');
      notes.push('هذه إحدى المسألتين العمريتين (الغراوين): تأخذ الأم ثلث الباقي بعد فرض الزوج أو الزوجة لئلا يزيد نصيبها عن ضعف نصيب الأب.');
      return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, sonsDaughterBlockedByDaughters);
    }

    // Special Case 2: Akhdariyyah (الأكدرية): Husband + Mother + Grandfather + 1 Full/Paternal Sister (majority)
    const isAkhdariyyah =
      doctrine === 'majority' &&
      eff.husband === 1 &&
      eff.mother === 1 &&
      eff.grandfather === 1 &&
      eff.father === 0 &&
      !hasDesc &&
      eff.grandmother_maternal === 0 &&
      eff.grandmother_paternal === 0 &&
      eff.full_brother === 0 &&
      eff.paternal_brother === 0 &&
      eff.maternal_brother === 0 &&
      eff.maternal_sister === 0 &&
      ((eff.full_sister === 1 && eff.paternal_sister === 0) || (eff.full_sister === 0 && eff.paternal_sister === 1));

    if (isAkhdariyyah) {
      const sisKey = eff.full_sister === 1 ? 'full_sister' : 'paternal_sister';
      const sisEntries = [];
      sisEntries.push({ key: 'husband', count: 1, share: F(9, 27), type: 'فرض', basis: 'النصف (عالت ثم صُححت في الأكدرية)' });
      sisEntries.push({ key: 'mother', count: 1, share: F(6, 27), type: 'فرض', basis: 'الثلث (عالت ثم صُححت في الأكدرية)' });
      sisEntries.push({ key: 'grandfather', count: 1, share: F(8, 27), type: 'فرض + تعصيب', basis: 'ثلثا مجموع نصيبه ونصيب الأخت (المسألة الأكدرية)' });
      sisEntries.push({ key: sisKey, count: 1, share: F(4, 27), type: 'فرض + تعصيب', basis: 'ثلث مجموع نصيبها ونصيب الجد (المسألة الأكدرية)' });
      notes.push('هذه هي المسألة الأكدرية (مذهب الجمهور/زيد بن ثابت): تُفرض للأخت النصف وللجد السدس وتعول إلى 9، ثم يُجمع نصيب الجد والأخت ويُقسم بينهما للذكر مثل حظ الأنثيين فتصح من 27.');
      return finalizeResult(sisEntries, blocked, warnings, notes, estateAmount, currency, 'المسألة الأكدرية (عول وتصحيح)', doctrine, sonsDaughterBlockedByDaughters, 6n, 27n);
    }

    // Check if there are any primary heirs (furood or asabah) besides spouse
    const hasPrimaryNonSpouse =
      eff.father > 0 || eff.mother > 0 || eff.grandfather > 0 ||
      eff.grandmother_maternal > 0 || eff.grandmother_paternal > 0 ||
      eff.son > 0 || eff.daughter > 0 || eff.sons_son > 0 || eff.sons_daughter > 0 ||
      eff.full_brother > 0 || eff.full_sister > 0 ||
      eff.paternal_brother > 0 || eff.paternal_sister > 0 ||
      eff.maternal_brother > 0 || eff.maternal_sister > 0 ||
      activeCollateralKey !== null;

    const arhamKeys = ['daughters_son', 'daughters_daughter', 'maternal_uncle', 'maternal_aunt', 'paternal_aunt'];
    const presentArham = arhamKeys.filter((k) => eff[k] > 0);

    if (!hasPrimaryNonSpouse) {
      if (presentArham.length > 0) {
        const remForArham = sub(ONE, spouseShare);
        // Priority: descendants (أولاد البنات) before aunts/uncles (العمات والأخوال)
        const descArham = presentArham.filter((k) => k === 'daughters_son' || k === 'daughters_daughter');
        const uncleAuntArham = presentArham.filter((k) => k === 'maternal_uncle' || k === 'maternal_aunt' || k === 'paternal_aunt');

        let activeArham = [];
        if (descArham.length > 0) {
          activeArham = descArham;
          uncleAuntArham.forEach((k) => addBlocked(k, eff[k], 'محجوب بوجود ذوي الأرحام الأقرب درجة (أولاد البنات)'));
        } else {
          // Split 2/3 paternal side (عمة), 1/3 maternal side (خال/خالة) when both sides exist
          const patSide = uncleAuntArham.filter((k) => k === 'paternal_aunt');
          const matSide = uncleAuntArham.filter((k) => k === 'maternal_uncle' || k === 'maternal_aunt');
          if (patSide.length > 0 && matSide.length > 0) {
            pushEntry('paternal_aunt', eff.paternal_aunt, mul(remForArham, F(2, 3)), 'ذوو أرحام', 'ثلثا الباقي لقرابة الأب (العمة)');
            const matPool = mul(remForArham, F(1, 3));
            const matUnits = matSide.reduce((s, k) => s + eff[k] * HEIR_META[k].arhamWeight, 0);
            matSide.forEach((k) => {
              const u = eff[k] * HEIR_META[k].arhamWeight;
              pushEntry(k, eff[k], mul(matPool, F(u, matUnits)), 'ذوو أرحام', 'من ثلث قرابة الأم (للذكر مثل حظ الأنثيين)');
            });
            caseType = 'ذوو الأرحام';
            notes.push('لعدم وجود أصحاب فروض (غير الزوجين) ولا عصبات، تم توريث ذوي الأرحام وفق ترتيب القرابة (ثلثان لجهة الأب وثلث لجهة الأم، وعند التعدد للذكر مثل حظ الأنثيين).');
            return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, false);
          }
          activeArham = uncleAuntArham;
        }

        const totalUnits = activeArham.reduce((s, k) => s + eff[k] * HEIR_META[k].arhamWeight, 0);
        activeArham.forEach((k) => {
          const u = eff[k] * HEIR_META[k].arhamWeight;
          pushEntry(k, eff[k], mul(remForArham, F(u, totalUnits)), 'ذوو أرحام', 'يرثون الباقي باعتبارهم من ذوي الأرحام (للذكر مثل حظ الأنثيين)');
        });
        caseType = 'ذوو الأرحام';
        notes.push('لعدم وجود أصحاب فروض (سوى الزوج/الزوجة إن وجد) ولا عصبات، ينتقل الباقي إلى ذوي الأرحام.');
        return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, false);
      }

      // Only spouse exists
      notes.push('لا يوجد ورثة غير أحد الزوجين؛ يستحق فرضه فقط، وفي بقية التركة خلاف فقهي وقانوني (الرد على أحد الزوجين أو بيت المال/الخزانة العامة).');
      caseType = 'زوج/زوجة فقط (لا يوجد ورثة آخرون)';
      return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, false);
    }

    // If there are primary heirs, block Dhawi al-Arham
    presentArham.forEach((k) => {
      addBlocked(k, eff[k], 'من ذوي الأرحام ولا يرثون مع وجود أصحاب فروض أو عصبات');
    });

    // Mother
    if (eff.mother > 0) {
      if (hasDesc || totalSiblingsCount >= 2) {
        pushEntry('mother', 1, F(1, 6), 'فرض', hasDesc ? 'السدس لوجود الفرع الوارث' : 'السدس لوجود جمع من الإخوة أو الأخوات (اثنين فأكثر)');
      } else {
        pushEntry('mother', 1, F(1, 3), 'فرض', 'الثلث لعدم وجود فرع وارث ولا جمع من الإخوة');
      }
    }

    // Grandmothers (when Mother does not block them)
    const gmCount = eff.grandmother_maternal + eff.grandmother_paternal;
    if (gmCount > 0) {
      if (eff.grandmother_maternal > 0 && eff.grandmother_paternal > 0) {
        pushEntry('grandmother_maternal', 1, F(1, 12), 'فرض', 'تشترك مع الجدة لأب في السدس (نصف السدس)');
        pushEntry('grandmother_paternal', 1, F(1, 12), 'فرض', 'تشترك مع الجدة لأم في السدس (نصف السدس)');
      } else if (eff.grandmother_maternal > 0) {
        pushEntry('grandmother_maternal', eff.grandmother_maternal, F(1, 6), 'فرض', 'السدس لعدم وجود الأم');
      } else {
        pushEntry('grandmother_paternal', eff.grandmother_paternal, F(1, 6), 'فرض', 'السدس لعدم وجود الأم والأب');
      }
    }

    // Father (fixed share part; may also get residuary below)
    let fatherFixed = ZERO;
    if (eff.father > 0) {
      if (hasDesc) {
        fatherFixed = F(1, 6);
        pushEntry('father', 1, fatherFixed, hasMaleDesc ? 'فرض' : 'فرض + تعصيب', hasMaleDesc ? 'السدس فرضاً لوجود الفرع الوارث الذكر' : 'السدس فرضاً + الباقي تعصيباً إن وجد');
      }
    }

    // Maternal siblings (not blocked if still in eff)
    const matCount = eff.maternal_brother + eff.maternal_sister;
    if (matCount > 0) {
      const matTotal = matCount === 1 ? F(1, 6) : F(1, 3);
      if (eff.maternal_brother > 0) {
        pushEntry('maternal_brother', eff.maternal_brother, mul(matTotal, F(eff.maternal_brother, matCount)), 'فرض', matCount === 1 ? 'السدس للانفراد' : 'مشتركون في الثلث بالتساوي (الذكر كالأنثى)');
      }
      if (eff.maternal_sister > 0) {
        pushEntry('maternal_sister', eff.maternal_sister, mul(matTotal, F(eff.maternal_sister, matCount)), 'فرض', matCount === 1 ? 'السدس للانفراد' : 'مشتركات في الثلث بالتساوي (الذكر كالأنثى)');
      }
    }

    // Daughters (when no sons)
    if (eff.daughter > 0 && eff.son === 0) {
      const dShare = eff.daughter === 1 ? F(1, 2) : F(2, 3);
      pushEntry('daughter', eff.daughter, dShare, 'فرض', eff.daughter === 1 ? 'النصف لانفرادها وعدم وجود الابن' : 'الثلثان لتعددهن وعدم وجود الابن');
    }

    // Son's daughters (when no sons and no son's sons)
    if (eff.sons_daughter > 0 && eff.son === 0 && eff.sons_son === 0) {
      if (eff.daughter === 0) {
        const sdShare = eff.sons_daughter === 1 ? F(1, 2) : F(2, 3);
        pushEntry('sons_daughter', eff.sons_daughter, sdShare, 'فرض', eff.sons_daughter === 1 ? 'النصف لانفرادها' : 'الثلثان لتعددهن');
      } else if (eff.daughter === 1) {
        pushEntry('sons_daughter', eff.sons_daughter, F(1, 6), 'فرض', 'السدس تكملة للثلثين مع البنت الواحدة');
      }
    }

    // Check if Grandfather coexists with Full/Paternal Siblings under Majority doctrine
    const hasGFWithSiblings =
      doctrine === 'majority' &&
      eff.grandfather > 0 &&
      !hasMaleDesc &&
      (eff.full_brother > 0 || eff.full_sister > 0 || eff.paternal_brother > 0 || eff.paternal_sister > 0);

    // Grandfather fixed share if NOT in GF+Siblings special competition
    let gfGetsFixedSixth = false;
    if (eff.grandfather > 0 && !hasGFWithSiblings) {
      if (hasDesc) {
        pushEntry('grandfather', 1, F(1, 6), hasMaleDesc ? 'فرض' : 'فرض + تعصيب', hasMaleDesc ? 'السدس فرضاً لوجود الفرع الوارث الذكر' : 'السدس فرضاً + الباقي تعصيباً إن وجد');
        gfGetsFixedSixth = true;
      }
    }

    // Full / Paternal sisters fixed shares (when NOT with GF, NOT with brother, NOT asaba ma'a al-ghayr)
    if (!hasGFWithSiblings) {
      if (eff.full_sister > 0 && eff.full_brother === 0 && !fullSisterAsabaWithDaughters) {
        const fsShare = eff.full_sister === 1 ? F(1, 2) : F(2, 3);
        pushEntry('full_sister', eff.full_sister, fsShare, 'فرض', eff.full_sister === 1 ? 'النصف لانفرادها وعدم وجود المعصّب أو الفرع' : 'الثلثان لتعددهن');
      }
      if (eff.paternal_sister > 0 && eff.paternal_brother === 0 && !paternalSisterAsabaWithDaughters && !fullSisterAsabaWithDaughters && eff.full_brother === 0) {
        if (eff.full_sister === 0) {
          const psShare = eff.paternal_sister === 1 ? F(1, 2) : F(2, 3);
          pushEntry('paternal_sister', eff.paternal_sister, psShare, 'فرض', eff.paternal_sister === 1 ? 'النصف لانفرادها' : 'الثلثان لتعددهن');
        } else if (eff.full_sister === 1) {
          pushEntry('paternal_sister', eff.paternal_sister, F(1, 6), 'فرض', 'السدس تكملة للثلثين مع الأخت الشقيقة الواحدة');
        }
      }
    }

    // Sum fixed shares so far
    let used = entries.reduce((acc, e) => add(acc, e.share), ZERO);
    let rem = sub(ONE, used);

    // ==================== 3. Grandfather + Siblings (مذهب الجمهور) ====================
    if (hasGFWithSiblings) {
      const hasOtherFurood = isPos(used);
      const positiveRem = isPos(rem) ? rem : ZERO;

      // Best share for grandfather among candidates
      const sibUnits =
        eff.full_brother * 2 + eff.full_sister * 1 +
        eff.paternal_brother * 2 + eff.paternal_sister * 1;

      const muqasama = mul(positiveRem, F(2, 2 + sibUnits));
      const oneSixth = F(1, 6);
      const oneThirdRem = mul(positiveRem, F(1, 3));
      const oneThirdTotal = F(1, 3);

      let gfShare;
      let gfBasis;
      if (!hasOtherFurood) {
        if (cmp(muqasama, oneThirdTotal) >= 0) {
          gfShare = muqasama;
          gfBasis = 'المقاسمة مع الإخوة (الأحظ للجد)';
        } else {
          gfShare = oneThirdTotal;
          gfBasis = 'ثلث جميع المال (الأحظ للجد)';
        }
      } else {
        // Choose maximum of (1/6 of total, 1/3 of remainder, muqasama)
        gfShare = oneSixth;
        gfBasis = 'سدس جميع المال (الأحظ للجد)';
        if (cmp(oneThirdRem, gfShare) > 0) {
          gfShare = oneThirdRem;
          gfBasis = 'ثلث الباقي بعد أصحاب الفروض (الأحظ للجد)';
        }
        if (cmp(muqasama, gfShare) > 0) {
          gfShare = muqasama;
          gfBasis = 'المقاسمة مع الإخوة من الباقي (الأحظ للجد)';
        }
      }

      pushEntry('grandfather', 1, gfShare, 'فرض/مقاسمة', gfBasis);
      notes.push('حُسب نصيب الجد مع الإخوة وفق مذهب الجمهور (الأحظ للجد من المقاسمة أو ثلث الباقي أو السدس). يمكن التبديل إلى مذهب أبي حنيفة من خيارات الحساب.');

      used = add(used, gfShare);
      rem = sub(ONE, used);

      if (isPos(rem)) {
        // Full siblings take precedence over paternal siblings in remainder (المعادة)
        if (eff.full_brother > 0) {
          const uTotal = eff.full_brother * 2 + eff.full_sister;
          pushEntry('full_brother', eff.full_brother, mul(rem, F(eff.full_brother * 2, uTotal)), 'تعصيب مع الجد', 'الباقي بين الأشقاء (للذكر مثل حظ الأنثيين)');
          if (eff.full_sister > 0) {
            pushEntry('full_sister', eff.full_sister, mul(rem, F(eff.full_sister, uTotal)), 'تعصيب مع الجد', 'الباقي مع الأخ الشقيق (للذكر مثل حظ الأنثيين)');
          }
          if (eff.paternal_brother > 0 || eff.paternal_sister > 0) {
            addBlocked('paternal_brother', eff.paternal_brother, 'محجوب بالإخوة الأشقاء بعد أخذ الجد حظه');
            addBlocked('paternal_sister', eff.paternal_sister, 'محجوبة بالإخوة الأشقاء بعد أخذ الجد حظه');
          }
          rem = ZERO;
        } else if (eff.full_sister > 0) {
          const target = eff.full_sister === 1 ? F(1, 2) : F(2, 3);
          const actualFullSis = cmp(rem, target) <= 0 ? rem : target;
          pushEntry('full_sister', eff.full_sister, actualFullSis, 'مقاسمة/فرض مع الجد', 'تستوفي فرضها من الباقي بعد الجد (إلى حد النصف أو الثلثين)');
          rem = sub(rem, actualFullSis);
          if (isPos(rem) && (eff.paternal_brother > 0 || eff.paternal_sister > 0)) {
            const uTotal = eff.paternal_brother * 2 + eff.paternal_sister;
            if (eff.paternal_brother > 0) {
              pushEntry('paternal_brother', eff.paternal_brother, mul(rem, F(eff.paternal_brother * 2, uTotal)), 'تعصيب', 'الباقي بعد الجد والأخوات الشقيقات');
            }
            if (eff.paternal_sister > 0) {
              pushEntry('paternal_sister', eff.paternal_sister, mul(rem, F(eff.paternal_sister, uTotal)), 'تعصيب/تكملة', 'الباقي بعد الجد والأخت الشقيقة');
            }
            rem = ZERO;
          } else if (eff.paternal_brother > 0 || eff.paternal_sister > 0) {
            addBlocked('paternal_brother', eff.paternal_brother, 'لم يبقَ له شيء بعد الجد والأخوات الشقيقات');
            addBlocked('paternal_sister', eff.paternal_sister, 'لم يبقَ لها شيء بعد الجد والأخوات الشقيقات');
          }
        } else {
          // Only paternal siblings
          const uTotal = eff.paternal_brother * 2 + eff.paternal_sister;
          if (eff.paternal_brother > 0) {
            pushEntry('paternal_brother', eff.paternal_brother, mul(rem, F(eff.paternal_brother * 2, uTotal)), 'تعصيب مع الجد', 'الباقي بين الإخوة لأب (للذكر مثل حظ الأنثيين)');
          }
          if (eff.paternal_sister > 0) {
            pushEntry('paternal_sister', eff.paternal_sister, mul(rem, F(eff.paternal_sister, uTotal)), 'تعصيب مع الجد', 'الباقي مع الجد (للذكر مثل حظ الأنثيين)');
          }
          rem = ZERO;
        }
      } else {
        ['full_brother', 'full_sister', 'paternal_brother', 'paternal_sister'].forEach((k) => {
          if (eff[k] > 0) addBlocked(k, eff[k], 'لم يبقَ له شيء لاستغراق الفروض والجد للتركة');
        });
      }

      return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, cmp(used, ONE) > 0 ? 'عول' : 'الجد مع الإخوة', doctrine, sonsDaughterBlockedByDaughters);
    }

    // ==================== 4. Distribute Remainder to Residuary (العصبات) ====================
    let asabaAssigned = false;

    if (isPos(rem)) {
      if (eff.son > 0) {
        const uTotal = eff.son * 2 + eff.daughter;
        pushEntry('son', eff.son, mul(rem, F(eff.son * 2, uTotal)), 'تعصيب', eff.daughter > 0 ? 'الباقي للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً بالنفس');
        if (eff.daughter > 0) {
          pushEntry('daughter', eff.daughter, mul(rem, F(eff.daughter, uTotal)), 'تعصيب بالغير', 'مع الابن (للذكر مثل حظ الأنثيين)');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (eff.sons_son > 0) {
        const uTotal = eff.sons_son * 2 + eff.sons_daughter;
        pushEntry('sons_son', eff.sons_son, mul(rem, F(eff.sons_son * 2, uTotal)), 'تعصيب', eff.sons_daughter > 0 ? 'الباقي للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً بالنفس');
        if (eff.sons_daughter > 0) {
          pushEntry('sons_daughter', eff.sons_daughter, mul(rem, F(eff.sons_daughter, uTotal)), 'تعصيب بالغير', 'مع ابن الابن (للذكر مثل حظ الأنثيين)');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (eff.father > 0) {
        const existing = entries.find((e) => e.key === 'father');
        if (existing) {
          existing.share = add(existing.share, rem);
          existing.basis = 'السدس فرضاً + الباقي تعصيباً';
          existing.type = 'فرض + تعصيب';
        } else {
          pushEntry('father', 1, rem, 'تعصيب', 'الباقي تعصيباً بالنفس لعدم وجود الفرع الوارث');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (eff.grandfather > 0) {
        const existing = entries.find((e) => e.key === 'grandfather');
        if (existing) {
          existing.share = add(existing.share, rem);
          existing.basis = 'السدس فرضاً + الباقي تعصيباً';
          existing.type = 'فرض + تعصيب';
        } else {
          pushEntry('grandfather', 1, rem, 'تعصيب', 'الباقي تعصيباً بالنفس');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (eff.full_brother > 0) {
        const uTotal = eff.full_brother * 2 + eff.full_sister;
        pushEntry('full_brother', eff.full_brother, mul(rem, F(eff.full_brother * 2, uTotal)), 'تعصيب', eff.full_sister > 0 ? 'الباقي للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً بالنفس');
        if (eff.full_sister > 0) {
          pushEntry('full_sister', eff.full_sister, mul(rem, F(eff.full_sister, uTotal)), 'تعصيب بالغير', 'مع الأخ الشقيق (للذكر مثل حظ الأنثيين)');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (fullSisterAsabaWithDaughters) {
        pushEntry('full_sister', eff.full_sister, rem, 'تعصيب مع الغير', 'الباقي تعصيباً مع الفرع الوارث الأنثى');
        rem = ZERO;
        asabaAssigned = true;
      } else if (eff.paternal_brother > 0) {
        const uTotal = eff.paternal_brother * 2 + eff.paternal_sister;
        pushEntry('paternal_brother', eff.paternal_brother, mul(rem, F(eff.paternal_brother * 2, uTotal)), 'تعصيب', eff.paternal_sister > 0 ? 'الباقي للذكر مثل حظ الأنثيين' : 'الباقي تعصيباً بالنفس');
        if (eff.paternal_sister > 0) {
          pushEntry('paternal_sister', eff.paternal_sister, mul(rem, F(eff.paternal_sister, uTotal)), 'تعصيب بالغير', 'مع الأخ لأب (للذكر مثل حظ الأنثيين)');
        }
        rem = ZERO;
        asabaAssigned = true;
      } else if (paternalSisterAsabaWithDaughters) {
        pushEntry('paternal_sister', eff.paternal_sister, rem, 'تعصيب مع الغير', 'الباقي تعصيباً مع الفرع الوارث الأنثى');
        rem = ZERO;
        asabaAssigned = true;
      } else if (activeCollateralKey) {
        pushEntry(activeCollateralKey, eff[activeCollateralKey], rem, 'تعصيب', 'الباقي تعصيباً بالنفس (أقرب عاصب)');
        rem = ZERO;
        asabaAssigned = true;
      }
    } else if (!hasMaleDesc && eff.father === 0 && eff.grandfather === 0 && cmp(rem, ZERO) <= 0) {
      // Check if an asaba exists who receives nothing due to exhaustion (استغراق الفروض)
      if (eff.full_brother > 0) addBlocked('full_brother', eff.full_brother, 'لم يبقَ شيء من التركة بعد أصحاب الفروض');
      if (eff.paternal_brother > 0) addBlocked('paternal_brother', eff.paternal_brother, 'لم يبقَ شيء من التركة بعد أصحاب الفروض');
      if (fullSisterAsabaWithDaughters) addBlocked('full_sister', eff.full_sister, 'لم يبقَ شيء من التركة بعد أصحاب الفروض');
      if (paternalSisterAsabaWithDaughters) addBlocked('paternal_sister', eff.paternal_sister, 'لم يبقَ شيء من التركة بعد أصحاب الفروض');
      if (activeCollateralKey) addBlocked(activeCollateralKey, eff[activeCollateralKey], 'لم يبقَ شيء من التركة بعد أصحاب الفروض');
    }

    // ==================== 5. Handle Awl (العول) & Radd (الرد) ====================
    const sumFixed = entries.reduce((acc, e) => add(acc, e.share), ZERO);
    let baseDenom = entries.reduce((d, e) => lcm(d, e.share.d), 1n);
    let finalDenom = baseDenom;

    if (cmp(sumFixed, ONE) > 0) {
      // Awl (العول)
      caseType = 'عول';
      const totalBaseShares = entries.reduce((s, e) => s + (e.share.n * (baseDenom / e.share.d)), 0n);
      finalDenom = totalBaseShares;
      entries.forEach((e) => {
        e.share = div(e.share, sumFixed);
        e.basis += ' (عالت المسألة)';
      });
      notes.push('حدث «عول» في المسألة لأن مجموع الفروض تجاوز الواحد الصحيح، فارتفع أصل المسألة من ' + baseDenom.toString() + ' إلى ' + finalDenom.toString() + ' ونقصت أنصبة الجميع بالتناسب.');
    } else if (cmp(sumFixed, ONE) < 0 && !asabaAssigned) {
      // Radd (الرد) — excludes spouse
      const nonSpouseEntries = entries.filter((e) => e.key !== 'husband' && e.key !== 'wife');
      if (nonSpouseEntries.length > 0) {
        caseType = 'رد';
        const currentSpouseShare = entries
          .filter((e) => e.key === 'husband' || e.key === 'wife')
          .reduce((a, e) => add(a, e.share), ZERO);
        const nonSpouseSum = nonSpouseEntries.reduce((a, e) => add(a, e.share), ZERO);
        const pool = sub(ONE, currentSpouseShare);
        nonSpouseEntries.forEach((e) => {
          e.share = mul(pool, div(e.share, nonSpouseSum));
          e.type = 'فرض + رد';
          e.basis += ' + الرد بنسبة فرضه';
        });
        notes.push('حدث «رد» في المسألة لوجود فائض بعد أصحاب الفروض وعدم وجود عاصب؛ فردّ الفائض على أصحاب الفروض عدا الزوجين بنسبة فروضهم.');
      }
    }

    return finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, sonsDaughterBlockedByDaughters, baseDenom, null);
  }

  function finalizeResult(entries, blocked, warnings, notes, estateAmount, currency, caseType, doctrine, _flag, overrideBase, overrideFinal) {
    // Recompute clean denominators from final fractions
    let computedDenom = entries.reduce((d, e) => lcm(d, e.share.d), 1n);
    if (overrideFinal) computedDenom = overrideFinal;
    const baseDenom = overrideBase || computedDenom;
    const finalDenom = overrideFinal || computedDenom;

    // Also compute shares count against finalDenom (integer if divisible)
    const shares = entries.map((e) => {
      const ratio = toNum(e.share);
      const pct = ratio * 100;
      const totalAmt = estateAmount * ratio;
      const perPersonAmt = e.count > 0 ? totalAmt / e.count : 0;
      const perPersonFrac = div(e.share, F(e.count, 1));
      const sahamRaw = Number(e.share.n) * (Number(finalDenom) / Number(e.share.d));
      const meta = HEIR_META[e.key] || { label: e.key, plural: e.key };
      return {
        key: e.key,
        name: e.count > 1 ? meta.plural : meta.label,
        count: e.count,
        type: e.type,
        basis: e.basis,
        fraction: fmtFrac(e.share),
        perPersonFraction: fmtFrac(perPersonFrac),
        numerator: e.share.n.toString(),
        denominator: e.share.d.toString(),
        saham: Number.isInteger(sahamRaw) ? sahamRaw : Number(sahamRaw.toFixed(2)),
        percentage: pct,
        ratio,
        totalAmount: totalAmt,
        perPersonAmount: perPersonAmt,
        totalTafqeet: Tafqeet ? Tafqeet.tafqeet(totalAmt, currency) : '',
        perPersonTafqeet: Tafqeet ? Tafqeet.tafqeet(perPersonAmt, currency) : ''
      };
    });

    const totalHeirsCount = shares.reduce((s, r) => s + r.count, 0);
    const totalRatio = entries.reduce((a, e) => add(a, e.share), ZERO);

    return {
      valid: true,
      doctrine,
      caseType,
      baseDenom: baseDenom.toString(),
      finalDenom: finalDenom.toString(),
      totalFraction: fmtFrac(totalRatio),
      totalRatio: toNum(totalRatio),
      estateAmount,
      currency,
      totalHeirsCount,
      shares,
      blocked,
      warnings,
      notes
    };
  }

  return {
    HEIR_META,
    calculate,
    normalizeHeirs
  };
});
