/*
 * Levy Bites – ציונים: ציון משפחתי, הצלחה בבישול ורמת אמינות.
 */
(function () {
  const LAST_N = 3; // הציון המשפחתי מחושב מ-3 הפעמים האחרונות שהמנה בושלה

  function doneMealsWith(recipeId) {
    return Store.state.meals
      .filter((m) => m.status === 'done' && m.dishes.some((d) => d.recipeId === recipeId))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  /** ממוצע הדירוגים (1–3) מהבישולים האחרונים. null אם אין דירוגים ("חדש"). */
  function familyScore(recipeId) {
    const ids = new Set(doneMealsWith(recipeId).slice(0, LAST_N).map((m) => m.id));
    const rs = Store.state.ratings.filter((r) => r.recipeId === recipeId && ids.has(r.mealId) && r.value);
    if (!rs.length) return null;
    const avg = rs.reduce((s, r) => s + r.value, 0) / rs.length;
    return { avg, count: rs.length };
  }

  /** כמה פעמים המבשלת דיווחה שהמנה הצליחה / נכשלה */
  function cookStats(recipeId) {
    let ok = 0, fail = 0;
    const reasons = [];
    for (const m of doneMealsWith(recipeId)) {
      for (const d of m.dishes) {
        if (d.recipeId !== recipeId || d.ok == null) continue;
        if (d.ok) ok++; else { fail++; if (d.failReason) reasons.push(d.failReason); }
      }
    }
    return { ok, fail, total: ok + fail, reasons };
  }

  /** רמת אמינות (הערכה) עם סיבות קצרות */
  function reliability(recipe) {
    let pts = 0;
    const reasons = [];
    const ings = recipe.ingredients || [];
    const steps = recipe.steps || [];
    const withQty = ings.filter((i) => (i.qty || '').trim()).length;

    if (ings.length && withQty === ings.length) { pts++; reasons.push('כמויות מלאות'); }
    else reasons.push(ings.length ? 'חסרות כמויות' : 'אין רכיבים');

    const cues = steps.filter((s) => (s.cue || '').trim()).length;
    if (steps.length >= 3 && cues >= Math.ceil(steps.length / 3)) { pts++; reasons.push('הוראות ברורות עם סימנים'); }
    else if (steps.length < 3) reasons.push('מעט שלבים');

    const st = cookStats(recipe.id);
    if (st.ok >= 2) { pts += 2; reasons.push(`הצליח אצלך ${st.ok} פעמים`); }
    else if (st.ok === 1) { pts += 1; reasons.push('הצליח אצלך פעם אחת'); }
    else if (recipe.proven) { pts += 1; reasons.push('מתכון מוכח'); }
    if (st.fail) { pts -= st.fail; reasons.push(st.fail === 1 ? 'נכשל פעם אחת' : `נכשל ${st.fail} פעמים`); }

    const fs = familyScore(recipe.id);
    if (fs && fs.avg >= 2.5) { pts++; reasons.push('אהוב על המשפחה'); }

    const level = pts >= 3 ? 'high' : pts >= 1 ? 'medium' : 'low';
    return { level, reasons };
  }

  window.Scores = { familyScore, cookStats, reliability, LAST_N };
})();
