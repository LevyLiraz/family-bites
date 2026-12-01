/*
 * Levy Bites – פירוק טקסט מתכון שהודבק לרכיבים ושלבים (בלי AI).
 * התוצאה היא טיוטה בלבד: המנהלת בודקת ומשלימה לפני אישור.
 */
(function () {
  const ING_HEAD = /^(מצרכים|המצרכים|רכיבים|הרכיבים|מרכיבים|חומרים|מה צריך)\s*[:：]?\s*$/;
  const STEP_HEAD = /^(אופן ההכנה|אופן הכנה|הוראות הכנה|הוראות|ההכנה|הכנה|שלבי הכנה)\s*[:：]?\s*$/;
  const UNITS = 'כוסות|כוס|כפות|כף|כפיות|כפית|גרם|גר׳|גר\'|ג׳|ג\'|ק״ג|ק"ג|קילו|קג|מ״ל|מ"ל|מל|ליטר|יחידות|יח׳|שיני|שן|חבילות|חבילה|פחיות|פחית|ראשי|ראש|צרורות|צרור|נתחים|פרוסות';
  const NUM = '(?:\\d+(?:[.,/]\\d+)?|[½¼¾⅓⅔]|חצי|רבע|אחת|אחד|שתיים|שניים|שתי|שני|שלוש|שלושה|ארבע|ארבעה|חמש|חמישה)';
  const QTY_RE = new RegExp(`^(${NUM}(?:\\s*[-–]\\s*${NUM})?(?:\\s+${NUM})?\\s*(?:${UNITS})?|קורט|קמצוץ|לפי הטעם)\\s+(.+)$`);

  function clean(line) {
    return line.replace(/^\s*(?:[-•*·▪●◦]\s*|\d+[.)]\s+|[א-ת][.)]\s+)/, '').trim();
  }

  function parseIngredient(line) {
    const m = clean(line).match(QTY_RE);
    if (m) return { qty: m[1].trim(), name: m[2].trim() };
    return { qty: '', name: clean(line) };
  }

  function parseStep(line) {
    const text = clean(line);
    const m = text.match(/(\d+)\s*(?:[-–]\s*\d+\s*)?דקות/);
    return { text, timer: m ? parseInt(m[1], 10) : 0, cue: '' };
  }

  function parse(raw) {
    const lines = String(raw || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let section = null;
    const ingredients = [];
    const steps = [];
    let sawHeaders = false;

    for (const line of lines) {
      if (ING_HEAD.test(line)) { section = 'ing'; sawHeaders = true; continue; }
      if (STEP_HEAD.test(line)) { section = 'step'; sawHeaders = true; continue; }
      if (/[:：]\s*$/.test(line) && line.length < 30) continue; // כותרת משנה כמו "למילוי:"
      if (section === 'ing') ingredients.push(parseIngredient(line));
      else if (section === 'step') steps.push(parseStep(line));
    }

    if (!sawHeaders) {
      // בלי כותרות: שורה שמתחילה בכמות = רכיב, שורה ארוכה = שלב
      for (const line of lines) {
        const c = clean(line);
        if (QTY_RE.test(c) && c.length < 60) ingredients.push(parseIngredient(line));
        else if (c.length >= 25) steps.push(parseStep(line));
      }
    }
    return { ingredients, steps };
  }

  /** מה חסר בטיוטה – מסומן במודע, לא משלימים מהדמיון */
  function missingInfo(recipe) {
    const out = [];
    const ings = recipe.ingredients || [];
    const noQty = ings.filter((i) => !(i.qty || '').trim()).length;
    if (!ings.length) out.push('אין רשימת רכיבים');
    else if (noQty) out.push(`${noQty} רכיבים בלי כמות`);
    if (!(recipe.steps || []).length) out.push('אין שלבי הכנה');
    if (!recipe.time) out.push('חסר זמן הכנה');
    return out;
  }

  window.RecipeParser = { parse, missingInfo };
})();
