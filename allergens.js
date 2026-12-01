/*
 * Levy Bites – זיהוי אלרגנים לפי רשימות מילים (בלי AI).
 *
 * כללים (מה-PRD):
 *  - שלושה מצבים לכל אלרגן: contains (מכיל) / unclear (לא ברור) / none (לא נמצא).
 *  - ברירת מחדל שמרנית: כל ספק => "לא ברור".
 *  - מתכון בלי רשימת רכיבים, או שהרכיבים שלו טרם אושרו => לכל היותר "לא ברור".
 *  - הסימון מחושב תמיד מהרכיבים, כך ששינוי ברכיבים מחשב אותו מחדש.
 *
 * כדי לעדכן את הרשימות – עורכים רק את ALLERGEN_CONFIG.
 */
(function () {
  const ALLERGEN_CONFIG = {
    milk: {
      label: 'חלב',
      // ביטויים שמטופלים לפני הבדיקה הכללית: [ביטוי, מצב]. הביטוי מוסר מהטקסט אחרי הטיפול.
      overrides: [
        ['חלבונים', 'none'], ['חלבוני', 'none'], ['חלבון', 'none'],
        ['חלבה', 'unclear'],
        ['חלב קוקוס', 'unclear'], ['קרם קוקוס', 'unclear'], ['חלב שקדים', 'unclear'],
        ['חלב סויה', 'unclear'], ['חלב שיבולת', 'unclear'], ['חלב אורז', 'unclear'],
        ['חמאת בוטנים', 'unclear'], ['חמאת שקדים', 'unclear'], ['חמאת קקאו', 'unclear'],
        ['שמנת צמחית', 'unclear'], ['גבינה טבעונית', 'unclear'],
        ['שעועית לבנה', 'none'],
      ],
      contains: [
        'חלב', 'חמאה', 'חמאת', 'גבינ', 'שמנת', 'יוגורט', 'לבנה', 'קוטג', 'קזאין', 'לקטוז',
        'בשמל', 'גלידה', 'מסקרפונה', 'ריקוטה', 'מוצרלה', 'פרמזן', 'בולגרית', 'פטה',
        'קשקבל', 'צפתית', 'גהי', 'מעדן',
      ],
      unclear: [
        'מרגרינה', 'שוקולד', 'לחם', 'לחמני', 'חלה', 'חלות', 'פיתה', 'פיתות', 'בייגל',
        'בצק', 'תבלין', 'תערובת', 'בהרט', 'חוואייג', 'ראס אל חנות', 'רוטב', 'אבקת מרק',
        'זעתר', 'דוקה', 'חומוס', 'עוגי', 'ביסקוויט', 'פתי בר', 'קרם', 'ציפוי', 'פנקו',
        'פירורי', 'קרקר', 'פודינג', 'מיונז', 'בורקס', 'קורנפלקס', 'גרנולה', 'סוכריות',
      ],
    },
    sesame: {
      label: 'שומשום',
      overrides: [],
      contains: ['שומשום', 'סומסום', 'טחינה', 'תחינה', 'חלבה'],
      unclear: [
        'לחם', 'לחמני', 'חלה', 'חלות', 'פיתה', 'פיתות', 'בייגל', 'בצק', 'תבלין', 'תערובת',
        'בהרט', 'חוואייג', 'ראס אל חנות', 'רוטב', 'אבקת מרק', 'זעתר', 'דוקה', 'חומוס',
        'עוגי', 'ביסקוויט', 'קרקר', 'פנקו', 'פירורי', 'בורקס', 'גרנולה', 'שוקולד', 'מרגרינה',
      ],
    },
  };

  const RANK = { none: 0, unclear: 1, contains: 2 };
  const worst = (a, b) => (RANK[a] >= RANK[b] ? a : b);

  function normalize(s) {
    return String(s || '')
      .replace(/[֑-ׇ]/g, '') // ניקוד
      .replace(/[׳'`]/g, "'")
      .replace(/[״"]/g, '"')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /** בדיקת רכיב בודד מול אלרגן אחד. מחזיר {state, word} */
  function checkIngredient(text, key) {
    const cfg = ALLERGEN_CONFIG[key];
    let t = ' ' + normalize(text) + ' ';
    let state = 'none';
    let word = null;
    for (const [phrase, st] of cfg.overrides) {
      if (t.includes(phrase)) {
        if (RANK[st] > RANK[state]) { state = st; word = phrase; }
        t = t.split(phrase).join(' ');
      }
    }
    for (const w of cfg.contains) {
      if (t.includes(w)) return { state: 'contains', word: w };
    }
    for (const w of cfg.unclear) {
      if (t.includes(w) && RANK.unclear > RANK[state]) { state = 'unclear'; word = w; }
    }
    return { state, word };
  }

  /**
   * מחשב סטטוס לכל אלרגן במתכון.
   * recipe: { ingredients: [{qty, name}], ingredientsConfirmed: bool }
   * מחזיר: { milk: {state, hits:[{name, word, state}], note}, sesame: {...} }
   */
  function detect(recipe) {
    const ings = (recipe.ingredients || []).filter((i) => normalize(i.name));
    const out = {};
    for (const key of Object.keys(ALLERGEN_CONFIG)) {
      let state = 'none';
      const hits = [];
      let note = '';
      for (const ing of ings) {
        const r = checkIngredient(ing.name, key);
        if (r.state !== 'none') hits.push({ name: ing.name, word: r.word, state: r.state });
        state = worst(state, r.state);
      }
      if (!ings.length) {
        state = worst(state, 'unclear');
        note = 'אין רשימת רכיבים';
      } else if (recipe.ingredientsConfirmed === false && state === 'none') {
        state = 'unclear';
        note = 'הרכיבים עוד לא אושרו';
      }
      out[key] = { state, hits, note };
    }
    return out;
  }

  /** המצב הכי חמור מבין האלרגנים שמעניינים את המשפחה */
  function safetyFor(recipe, keys) {
    const d = detect(recipe);
    return keys.reduce((acc, k) => worst(acc, d[k].state), 'none');
  }

  const TEXT = {
    contains: (l) => `מכיל ${l}`,
    unclear: (l) => `${l}: לא ברור, לבדוק תווית`,
    none: (l) => `לא נמצא ${l} ברכיבים`,
  };
  const SHORT = {
    contains: (l) => `מכיל ${l}`,
    unclear: (l) => `${l}? לא ברור`,
    none: (l) => `בלי ${l}`,
  };
  const ICON = { contains: '⛔', unclear: '⚠️', none: '✅' };

  window.Allergens = {
    CONFIG: ALLERGEN_CONFIG,
    KEYS: Object.keys(ALLERGEN_CONFIG),
    label: (k) => ALLERGEN_CONFIG[k].label,
    detect,
    checkIngredient,
    safetyFor,
    worst,
    TEXT,
    SHORT,
    ICON,
  };
})();
